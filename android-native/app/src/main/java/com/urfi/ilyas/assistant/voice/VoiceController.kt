package com.urfi.ilyas.assistant.voice

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import com.urfi.ilyas.assistant.data.model.AssistantLanguage
import com.urfi.ilyas.assistant.network.GeminiBackendClient
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.Locale
import kotlin.math.sqrt

class VoiceController(
    private val context: Context,
    private val backendClient: GeminiBackendClient,
    private val scope: CoroutineScope
) {
    private val _isSpeaking = MutableStateFlow(false)
    val isSpeaking: StateFlow<Boolean> = _isSpeaking.asStateFlow()

    private val _isDictating = MutableStateFlow(false)
    val isDictating: StateFlow<Boolean> = _isDictating.asStateFlow()

    private val _audioLevel = MutableStateFlow(0f)
    val audioLevel: StateFlow<Float> = _audioLevel.asStateFlow()

    private var androidTts: TextToSpeech? = null
    private var androidTtsReady = false
    private var currentAudioTrack: AudioTrack? = null
    private var liveOutputTrack: AudioTrack? = null
    private var speechRecognizer: SpeechRecognizer? = null
    private var ttsJob: Job? = null
    private var micRecordJob: Job? = null
    private var livePlaybackJob: Job? = null
    private var liveAudioChannel: Channel<ByteArray>? = null
    private var offlinePulseJob: Job? = null

    init {
        initAndroidTts()
    }

    private fun pushSmoothAudioLevel(rawLevel: Float) {
        val target = rawLevel.coerceIn(0f, 1f)
        val prev = _audioLevel.value
        // Fast attack for crisp vocal peaks, gentle decay so springs stay fluid between words
        val factor = if (target > prev) 0.62f else 0.28f
        val next = prev + (target - prev) * factor
        _audioLevel.value = if (next < 0.01f && target == 0f) 0f else next
    }

    private fun startOfflineTtsPulse() {
        offlinePulseJob?.cancel()
        offlinePulseJob = scope.launch {
            var phase = 0.0
            while (isActive && _isSpeaking.value) {
                val wave = 0.42 + 0.26 * kotlin.math.sin(phase) + 0.12 * kotlin.math.sin(phase * 2.3)
                pushSmoothAudioLevel(wave.toFloat())
                phase += 0.45
                delay(45)
            }
        }
    }

    private fun stopOfflineTtsPulse() {
        offlinePulseJob?.cancel()
        offlinePulseJob = null
    }

    private fun initAndroidTts() {
        androidTts = TextToSpeech(context.applicationContext) { status ->
            if (status == TextToSpeech.SUCCESS) {
                androidTtsReady = true
                selectPreferredFemaleVoice(AssistantLanguage.ROMAN_URDU)
            }
        }
        androidTts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {
                _isSpeaking.value = true
                startOfflineTtsPulse()
            }

            override fun onDone(utteranceId: String?) {
                stopOfflineTtsPulse()
                _isSpeaking.value = false
                _audioLevel.value = 0f
            }

            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                stopOfflineTtsPulse()
                _isSpeaking.value = false
                _audioLevel.value = 0f
            }
        })
    }

    private fun selectPreferredFemaleVoice(language: AssistantLanguage) {
        val tts = androidTts ?: return
        val targetLocale = if (language == AssistantLanguage.ROMAN_URDU) {
            Locale("ur", "PK")
        } else {
            Locale.US
        }
        tts.language = targetLocale
        runCatching {
            val voices = tts.voices ?: return
            val femaleCandidate = voices.firstOrNull { voice ->
                val name = voice.name.lowercase()
                val langMatch = if (language == AssistantLanguage.ROMAN_URDU) {
                    voice.locale.language in listOf("ur", "hi", "en")
                } else {
                    voice.locale.language == "en"
                }
                langMatch && (
                    name.contains("female") ||
                        name.contains("-f-") ||
                        name.contains("sfg") ||
                        name.contains("iol") ||
                        name.contains("urd") ||
                        name.contains("india")
                    )
            }
            if (femaleCandidate != null) {
                tts.voice = femaleCandidate
            }
        }
    }

    fun speak(
        text: String,
        serverBaseUrl: String,
        voiceName: String,
        language: AssistantLanguage,
        pitch: Float,
        rate: Float
    ) {
        val cleaned = cleanTextForSpeech(text)
        if (cleaned.isBlank()) return

        stopSpeaking()
        ttsJob = scope.launch {
            _isSpeaking.value = true
            val wavBytes = backendClient.synthesizeTtsWav(
                baseUrl = serverBaseUrl,
                text = cleaned,
                voiceName = voiceName
            )

            if (wavBytes != null && wavBytes.size > 44) {
                val played = playWavBytes(wavBytes)
                if (played) {
                    _isSpeaking.value = false
                    _audioLevel.value = 0f
                    return@launch
                }
            }

            // Offline or fallback Android female TextToSpeech
            withContext(Dispatchers.Main) {
                if (androidTtsReady) {
                    selectPreferredFemaleVoice(language)
                    androidTts?.setPitch(pitch.coerceIn(0.8f, 1.3f))
                    androidTts?.setSpeechRate(rate.coerceIn(0.7f, 1.3f))
                    androidTts?.speak(
                        cleaned,
                        TextToSpeech.QUEUE_FLUSH,
                        null,
                        "urfi_tts_${System.currentTimeMillis()}"
                    )
                } else {
                    _isSpeaking.value = false
                    _audioLevel.value = 0f
                }
            }
        }
    }

    private suspend fun playWavBytes(wav: ByteArray): Boolean = withContext(Dispatchers.IO) {
        return@withContext try {
            val header = ByteBuffer.wrap(wav, 0, 44).order(ByteOrder.LITTLE_ENDIAN)
            val channels = header.getShort(22).toInt().coerceIn(1, 2)
            val sampleRate = header.getInt(24).coerceIn(8000, 48000)
            val channelMask = if (channels == 2) AudioFormat.CHANNEL_OUT_STEREO else AudioFormat.CHANNEL_OUT_MONO

            val pcmOffset = 44
            val pcmLength = wav.size - pcmOffset
            if (pcmLength <= 0) return@withContext false

            val minBuf = AudioTrack.getMinBufferSize(
                sampleRate,
                channelMask,
                AudioFormat.ENCODING_PCM_16BIT
            )

            val track = AudioTrack.Builder()
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANT)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
                .setAudioFormat(
                    AudioFormat.Builder()
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setSampleRate(sampleRate)
                        .setChannelMask(channelMask)
                        .build()
                )
                .setBufferSizeInBytes(maxOf(minBuf, 4096))
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build()

            currentAudioTrack = track
            track.play()

            var offset = pcmOffset
            val chunkSize = 2048
            while (offset < wav.size && isActive) {
                val toWrite = minOf(chunkSize, wav.size - offset)
                val written = track.write(wav, offset, toWrite)
                if (written <= 0) break
                pushSmoothAudioLevel(computePcmAmplitude(wav, offset, toWrite))
                offset += written
            }

            // Allow remaining buffer to finish naturally
            val durationMs = ((pcmLength / (sampleRate * channels * 2.0)) * 1000).toLong().coerceAtMost(400L)
            delay(durationMs)
            track.stop()
            track.release()
            if (currentAudioTrack === track) currentAudioTrack = null
            true
        } catch (_: Exception) {
            false
        }
    }

    fun playLivePcmChunk(pcmBytes: ByteArray) {
        if (livePlaybackJob?.isActive != true) {
            val channel = Channel<ByteArray>(Channel.UNLIMITED)
            liveAudioChannel = channel
            livePlaybackJob = scope.launch(Dispatchers.IO) {
                try {
                    val minBuf = AudioTrack.getMinBufferSize(
                        24000,
                        AudioFormat.CHANNEL_OUT_MONO,
                        AudioFormat.ENCODING_PCM_16BIT
                    )
                    val track = AudioTrack.Builder()
                        .setAudioAttributes(
                            AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                                .build()
                        )
                        .setAudioFormat(
                            AudioFormat.Builder()
                                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                                .setSampleRate(24000)
                                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                                .build()
                        )
                        .setBufferSizeInBytes(maxOf(minBuf * 2, 8192))
                        .setTransferMode(AudioTrack.MODE_STREAM)
                        .build()
                    liveOutputTrack = track
                    track.play()

                    for (chunk in channel) {
                        if (!isActive) break
                        _isSpeaking.value = true
                        pushSmoothAudioLevel(computePcmAmplitude(chunk, 0, chunk.size))
                        track.write(chunk, 0, chunk.size)
                    }
                } catch (_: Exception) {
                } finally {
                    runCatching {
                        liveOutputTrack?.stop()
                        liveOutputTrack?.release()
                    }
                    liveOutputTrack = null
                    _isSpeaking.value = false
                    _audioLevel.value = 0f
                }
            }
        }
        liveAudioChannel?.trySend(pcmBytes)
    }

    fun stopLivePlayback() {
        liveAudioChannel?.close()
        liveAudioChannel = null
        livePlaybackJob?.cancel()
        livePlaybackJob = null
        runCatching {
            liveOutputTrack?.stop()
            liveOutputTrack?.release()
        }
        liveOutputTrack = null
        _isSpeaking.value = false
        _audioLevel.value = 0f
    }

    fun stopSpeaking() {
        stopOfflineTtsPulse()
        ttsJob?.cancel()
        ttsJob = null
        runCatching {
            currentAudioTrack?.stop()
            currentAudioTrack?.release()
        }
        currentAudioTrack = null
        runCatching { androidTts?.stop() }
        stopLivePlayback()
    }

    fun startSpeechDictation(
        language: AssistantLanguage,
        onResult: (String) -> Unit,
        onError: (String) -> Unit
    ) {
        if (!SpeechRecognizer.isRecognitionAvailable(context)) {
            onError("Speech recognition service is not available on this device.")
            return
        }
        stopSpeechDictation()

        val recognizer = SpeechRecognizer.createSpeechRecognizer(context)
        speechRecognizer = recognizer
        recognizer.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                _isDictating.value = true
            }

            override fun onBeginningOfSpeech() {
                _isDictating.value = true
            }

            override fun onRmsChanged(rmsdB: Float) {
                pushSmoothAudioLevel((rmsdB + 2f) / 12f)
            }

            override fun onBufferReceived(buffer: ByteArray?) {}

            override fun onEndOfSpeech() {
                _isDictating.value = false
                _audioLevel.value = 0f
            }

            override fun onError(error: Int) {
                _isDictating.value = false
                _audioLevel.value = 0f
                val msg = when (error) {
                    SpeechRecognizer.ERROR_NO_MATCH -> "Kuch sunai nahi diya, dobara bolein."
                    SpeechRecognizer.ERROR_AUDIO -> "Microphone audio error."
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Microphone permission required."
                    else -> "Voice recognition unavailable."
                }
                onError(msg)
            }

            override fun onResults(results: Bundle?) {
                _isDictating.value = false
                _audioLevel.value = 0f
                val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val top = matches?.firstOrNull()?.trim().orEmpty()
                if (top.isNotEmpty()) {
                    onResult(top)
                }
            }

            override fun onPartialResults(partialResults: Bundle?) {}
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(
                RecognizerIntent.EXTRA_LANGUAGE,
                if (language == AssistantLanguage.ROMAN_URDU) "en-PK" else "en-US"
            )
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        }
        recognizer.startListening(intent)
    }

    fun stopSpeechDictation() {
        _isDictating.value = false
        _audioLevel.value = 0f
        runCatching {
            speechRecognizer?.stopListening()
            speechRecognizer?.destroy()
        }
        speechRecognizer = null
    }

    @SuppressLint("MissingPermission")
    fun startLiveMicCapture(onPcmChunk: (ByteArray) -> Unit) {
        stopLiveMicCapture()
        micRecordJob = scope.launch(Dispatchers.IO) {
            val sampleRate = 16000
            val minBuf = AudioRecord.getMinBufferSize(
                sampleRate,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            )
            val bufferSize = maxOf(minBuf * 2, 4096)
            val recorder = AudioRecord(
                MediaRecorder.AudioSource.VOICE_COMMUNICATION,
                sampleRate,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
                bufferSize
            )
            if (recorder.state != AudioRecord.STATE_INITIALIZED) {
                recorder.release()
                return@launch
            }
            recorder.startRecording()
            val buffer = ByteArray(2048)
            try {
                while (isActive) {
                    val read = recorder.read(buffer, 0, buffer.size)
                    if (read > 0) {
                        val copy = buffer.copyOf(read)
                        pushSmoothAudioLevel(computePcmAmplitude(copy, 0, read))
                        onPcmChunk(copy)
                    }
                }
            } finally {
                runCatching {
                    recorder.stop()
                    recorder.release()
                }
                _audioLevel.value = 0f
            }
        }
    }

    fun stopLiveMicCapture() {
        micRecordJob?.cancel()
        micRecordJob = null
        _audioLevel.value = 0f
    }

    fun release() {
        stopSpeaking()
        stopSpeechDictation()
        stopLiveMicCapture()
        runCatching { androidTts?.shutdown() }
        androidTts = null
    }

    private fun computePcmAmplitude(bytes: ByteArray, offset: Int, length: Int): Float {
        var sumSq = 0.0
        var count = 0
        var i = offset
        while (i + 1 < offset + length) {
            val sample = ((bytes[i + 1].toInt() shl 8) or (bytes[i].toInt() and 0xFF)).toShort()
            val norm = sample / 32768.0
            sumSq += norm * norm
            count++
            i += 2
        }
        if (count == 0) return 0f
        val rms = sqrt(sumSq / count)
        return (rms * 4.5).toFloat().coerceIn(0f, 1f)
    }

    private fun cleanTextForSpeech(text: String): String {
        return text
            .replace(Regex("[#*_~`>\\[\\]()]"), " ")
            .replace(Regex("https?://\\S+"), "")
            .replace(Regex("\\s+"), " ")
            .trim()
    }
}
