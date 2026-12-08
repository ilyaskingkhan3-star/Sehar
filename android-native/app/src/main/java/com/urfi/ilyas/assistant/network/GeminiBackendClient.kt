package com.urfi.ilyas.assistant.network

import android.util.Base64
import com.urfi.ilyas.assistant.data.local.entity.MessageEntity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import okhttp3.sse.EventSources
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

sealed class ChatStreamEvent {
    data class PartialText(val fullText: String) : ChatStreamEvent()
    data class Completed(val finalText: String, val sourcesJson: String?) : ChatStreamEvent()
    data class Failed(val message: String) : ChatStreamEvent()
}

sealed class LiveVoiceEvent {
    data object Connected : LiveVoiceEvent()
    data class AudioOutput(val pcmBytes: ByteArray) : LiveVoiceEvent()
    data class InputTranscript(val textChunk: String) : LiveVoiceEvent()
    data class OutputTranscript(val textChunk: String) : LiveVoiceEvent()
    data object TurnComplete : LiveVoiceEvent()
    data object Interrupted : LiveVoiceEvent()
    data class ToolCallTheme(val callId: String, val themeId: String) : LiveVoiceEvent()
    data class ToolCallAlarm(
        val callId: String,
        val time: String?,
        val relativeMinutes: Int?,
        val label: String?
    ) : LiveVoiceEvent()
    data class Error(val message: String) : LiveVoiceEvent()
    data object Closed : LiveVoiceEvent()
}

class GeminiBackendClient {
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    private val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(90, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .pingInterval(20, TimeUnit.SECONDS)
        .build()

    suspend fun checkServerHealth(baseUrl: String): Result<Boolean> = withContext(Dispatchers.IO) {
        runCatching {
            val request = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/gemini/status")
                .get()
                .build()
            httpClient.newCall(request).execute().use { resp ->
                if (!resp.isSuccessful) error("Server status HTTP ${resp.code}")
                val body = resp.body?.string().orEmpty()
                val json = JSONObject(body)
                json.optBoolean("configured", false)
            }
        }
    }

    fun streamChat(
        baseUrl: String,
        userPrompt: String,
        history: List<MessageEntity>,
        systemInstruction: String,
        isThinkingMode: Boolean,
        useWebSearch: Boolean
    ): Flow<ChatStreamEvent> = callbackFlow {
        val contentsArray = JSONArray().apply {
            history.takeLast(8).forEach { msg ->
                if (msg.text.isNotBlank()) {
                    put(
                        JSONObject().apply {
                            put("role", if (msg.role == "user") "user" else "model")
                            put(
                                "parts",
                                JSONArray().put(JSONObject().put("text", msg.text))
                            )
                        }
                    )
                }
            }
            put(
                JSONObject().apply {
                    put("role", "user")
                    put("parts", JSONArray().put(JSONObject().put("text", userPrompt)))
                }
            )
        }

        val payload = JSONObject().apply {
            put("contents", contentsArray)
            put("systemInstruction", systemInstruction)
            put("isThinkingMode", isThinkingMode)
            put("useSearch", useWebSearch)
        }.toString()

        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/gemini/generate-stream")
            .post(payload.toRequestBody(jsonMediaType))
            .header("Accept", "text/event-stream")
            .build()

        val accumulated = StringBuilder()
        var completedEmitted = false
        var latestSourcesJson: String? = null

        val factory = EventSources.createFactory(httpClient)
        val eventSource = factory.newEventSource(
            request,
            object : EventSourceListener() {
                override fun onEvent(
                    eventSource: EventSource,
                    id: String?,
                    type: String?,
                    data: String
                ) {
                    if (data.isBlank()) return
                    try {
                        val json = JSONObject(data)
                        when {
                            json.has("chunk") -> {
                                accumulated.append(json.optString("chunk"))
                                trySend(ChatStreamEvent.PartialText(accumulated.toString()))
                            }
                            json.optBoolean("done", false) -> {
                                val finalText = json.optString("text").ifBlank { accumulated.toString() }
                                val sourcesArr = json.optJSONArray("sources")
                                latestSourcesJson = sourcesArr?.toString()
                                completedEmitted = true
                                trySend(ChatStreamEvent.Completed(finalText, latestSourcesJson))
                                close()
                            }
                            json.has("error") -> {
                                completedEmitted = true
                                trySend(ChatStreamEvent.Failed(json.optString("error", "Generation failed")))
                                close()
                            }
                        }
                    } catch (_: Exception) {
                        // Ignore malformed SSE ping payload
                    }
                }

                override fun onClosed(eventSource: EventSource) {
                    if (!completedEmitted) {
                        if (accumulated.isNotEmpty()) {
                            trySend(ChatStreamEvent.Completed(accumulated.toString(), latestSourcesJson))
                        } else {
                            trySend(ChatStreamEvent.Failed("Connection closed before response arrived."))
                        }
                    }
                    close()
                }

                override fun onFailure(eventSource: EventSource, t: Throwable?, response: Response?) {
                    if (!completedEmitted) {
                        if (accumulated.isNotEmpty()) {
                            trySend(ChatStreamEvent.Completed(accumulated.toString(), latestSourcesJson))
                            close()
                            return
                        }
                        // Fallback to unary /api/gemini/generate endpoint
                        val fallbackText = executeUnaryFallback(baseUrl, payload)
                        if (fallbackText != null) {
                            trySend(ChatStreamEvent.Completed(fallbackText.first, fallbackText.second))
                        } else {
                            val msg = t?.localizedMessage ?: "Network error (${response?.code ?: 500})"
                            trySend(ChatStreamEvent.Failed(msg))
                        }
                    }
                    close()
                }
            }
        )

        awaitClose {
            eventSource.cancel()
        }
    }

    private fun executeUnaryFallback(baseUrl: String, payloadJson: String): Pair<String, String?>? {
        return try {
            val request = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/gemini/generate")
                .post(payloadJson.toRequestBody(jsonMediaType))
                .build()
            httpClient.newCall(request).execute().use { resp ->
                if (!resp.isSuccessful) return null
                val json = JSONObject(resp.body?.string().orEmpty())
                val text = json.optString("text")
                if (text.isBlank()) return null
                val sources = json.optJSONArray("sources")?.toString()
                text to sources
            }
        } catch (_: Exception) {
            null
        }
    }

    suspend fun synthesizeTtsWav(
        baseUrl: String,
        text: String,
        voiceName: String,
        style: String = "A natural, warm, polite female Pakistani Urdu and English personal assistant tone"
    ): ByteArray? = withContext(Dispatchers.IO) {
        try {
            val bodyJson = JSONObject().apply {
                put("text", text.take(1200))
                put("voice", voiceName)
                put("style", style)
            }.toString()

            val request = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/tts")
                .post(bodyJson.toRequestBody(jsonMediaType))
                .build()

            httpClient.newCall(request).execute().use { resp ->
                if (!resp.isSuccessful) return@withContext null
                val json = JSONObject(resp.body?.string().orEmpty())
                val base64Audio = json.optString("audioBase64")
                if (base64Audio.isBlank()) return@withContext null
                Base64.decode(base64Audio, Base64.DEFAULT)
            }
        } catch (_: Exception) {
            null
        }
    }

    fun connectLiveVoice(
        baseUrl: String,
        voiceName: String,
        systemInstruction: String,
        useSearch: Boolean,
        listener: (LiveVoiceEvent) -> Unit
    ): LiveVoiceSocketHandle {
        val wsUrl = baseUrl.trimEnd('/')
            .replaceFirst("https://", "wss://")
            .replaceFirst("http://", "ws://") + "/api/live"

        val request = Request.Builder().url(wsUrl).build()
        val socket = httpClient.newWebSocket(
            request,
            object : WebSocketListener() {
                override fun onOpen(webSocket: WebSocket, response: Response) {
                    val setupPayload = JSONObject().apply {
                        put("type", "setup")
                        put("voice", voiceName)
                        put("systemInstruction", systemInstruction)
                        put("useSearch", useSearch)
                        put("useMaps", false)
                        put("enableAlarmTool", true)
                        put("enableThemeTool", true)
                    }.toString()
                    webSocket.send(setupPayload)
                }

                override fun onMessage(webSocket: WebSocket, text: String) {
                    try {
                        val json = JSONObject(text)
                        when (json.optString("type")) {
                            "open" -> listener(LiveVoiceEvent.Connected)
                            "error" -> listener(LiveVoiceEvent.Error(json.optString("error", "Live voice error")))
                            "close" -> listener(LiveVoiceEvent.Closed)
                            "live_message" -> {
                                val msg = json.optJSONObject("message") ?: return
                                val serverContent = msg.optJSONObject("serverContent")
                                if (serverContent != null) {
                                    if (serverContent.optBoolean("interrupted", false)) {
                                        listener(LiveVoiceEvent.Interrupted)
                                    }
                                    serverContent.optJSONObject("modelTurn")
                                        ?.optJSONArray("parts")
                                        ?.let { parts ->
                                            for (i in 0 until parts.length()) {
                                                val part = parts.optJSONObject(i)
                                                val b64 = part?.optJSONObject("inlineData")?.optString("data").orEmpty()
                                                if (b64.isNotBlank()) {
                                                    val pcm = Base64.decode(b64, Base64.DEFAULT)
                                                    listener(LiveVoiceEvent.AudioOutput(pcm))
                                                }
                                            }
                                        }
                                    serverContent.optJSONObject("inputTranscription")
                                        ?.optString("text")
                                        ?.takeIf { it.isNotEmpty() }
                                        ?.let { listener(LiveVoiceEvent.InputTranscript(it)) }
                                    serverContent.optJSONObject("outputTranscription")
                                        ?.optString("text")
                                        ?.takeIf { it.isNotEmpty() }
                                        ?.let { listener(LiveVoiceEvent.OutputTranscript(it)) }
                                    if (serverContent.optBoolean("turnComplete", false)) {
                                        listener(LiveVoiceEvent.TurnComplete)
                                    }
                                }
                                msg.optJSONObject("toolCall")
                                    ?.optJSONArray("functionCalls")
                                    ?.let { calls ->
                                        for (i in 0 until calls.length()) {
                                            val call = calls.optJSONObject(i) ?: continue
                                            val name = call.optString("name")
                                            val callId = call.optString("id")
                                            val args = call.optJSONObject("args") ?: JSONObject()
                                            when (name) {
                                                "setTheme" -> listener(
                                                    LiveVoiceEvent.ToolCallTheme(
                                                        callId = callId,
                                                        themeId = args.optString("themeId")
                                                    )
                                                )
                                                "setAlarm" -> listener(
                                                    LiveVoiceEvent.ToolCallAlarm(
                                                        callId = callId,
                                                        time = args.optString("time").takeIf { it.isNotBlank() },
                                                        relativeMinutes = if (args.has("relativeMinutes")) args.optInt("relativeMinutes") else null,
                                                        label = args.optString("label").takeIf { it.isNotBlank() }
                                                    )
                                                )
                                            }
                                        }
                                    }
                            }
                        }
                    } catch (_: Exception) {
                        // Ignore malformed frames
                    }
                }

                override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                    listener(LiveVoiceEvent.Error(t.localizedMessage ?: "Live connection failed"))
                }

                override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                    listener(LiveVoiceEvent.Closed)
                }
            }
        )
        return LiveVoiceSocketHandle(socket)
    }
}

class LiveVoiceSocketHandle(private val socket: WebSocket) {
    fun sendPcmAudio(pcmBytes: ByteArray) {
        val b64 = Base64.encodeToString(pcmBytes, Base64.NO_WRAP)
        val payload = JSONObject().apply {
            put("type", "audio")
            put(
                "audio",
                JSONObject().apply {
                    put("data", b64)
                    put("mimeType", "audio/pcm;rate=16000")
                }
            )
        }.toString()
        socket.send(payload)
    }

    fun sendToolResponse(callId: String, name: String, resultText: String) {
        val payload = JSONObject().apply {
            put("type", "tool_response")
            put(
                "functionResponses",
                JSONArray().put(
                    JSONObject().apply {
                        put("id", callId)
                        put("name", name)
                        put("response", JSONObject().put("result", resultText))
                    }
                )
            )
        }.toString()
        socket.send(payload)
    }

    fun close() {
        socket.close(1000, "User ended voice session")
    }
}
