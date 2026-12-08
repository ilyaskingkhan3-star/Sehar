package com.urfi.ilyas.assistant.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.urfi.ilyas.assistant.data.local.UrfiDatabase
import com.urfi.ilyas.assistant.data.local.entity.ConversationEntity
import com.urfi.ilyas.assistant.data.local.entity.MemoryEntity
import com.urfi.ilyas.assistant.data.local.entity.MessageEntity
import com.urfi.ilyas.assistant.data.local.entity.ReminderEntity
import com.urfi.ilyas.assistant.data.model.AssistantLanguage
import com.urfi.ilyas.assistant.data.model.OrbState
import com.urfi.ilyas.assistant.data.model.UrfiMood
import com.urfi.ilyas.assistant.data.model.UrfiThemeId
import com.urfi.ilyas.assistant.data.preferences.UserPreferences
import com.urfi.ilyas.assistant.data.preferences.UserPreferencesRepository
import com.urfi.ilyas.assistant.domain.MemoryExtractor
import com.urfi.ilyas.assistant.domain.ReminderIntentParser
import com.urfi.ilyas.assistant.domain.ThemeIntentParser
import com.urfi.ilyas.assistant.network.ChatStreamEvent
import com.urfi.ilyas.assistant.network.GeminiBackendClient
import com.urfi.ilyas.assistant.network.LiveVoiceEvent
import com.urfi.ilyas.assistant.network.LiveVoiceSocketHandle
import com.urfi.ilyas.assistant.reminders.ReminderAlertBus
import com.urfi.ilyas.assistant.reminders.ReminderScheduler
import com.urfi.ilyas.assistant.reminders.RingingReminderEvent
import com.urfi.ilyas.assistant.voice.VoiceController
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

data class AssistantUiState(
    val preferences: UserPreferences = UserPreferences(),
    val activeConversationId: Long = 0L,
    val conversations: List<ConversationEntity> = emptyList(),
    val messages: List<MessageEntity> = emptyList(),
    val memories: List<MemoryEntity> = emptyList(),
    val reminders: List<ReminderEntity> = emptyList(),
    val isGenerating: Boolean = false,
    val isLiveConnected: Boolean = false,
    val isLiveConnecting: Boolean = false,
    val isDictating: Boolean = false,
    val isSpeaking: Boolean = false,
    val audioLevel: Float = 0f,
    val streamingOutput: String = "",
    val liveInputTranscript: String = "",
    val mood: UrfiMood = UrfiMood.FOCUSED,
    val toastMessage: String? = null,
    val errorMessage: String? = null,
    val serverReachable: Boolean? = null,
    val ringingReminder: RingingReminderEvent? = null
) {
    val orbState: OrbState
        get() = when {
            isSpeaking -> OrbState.SPEAKING
            isLiveConnected || isDictating -> OrbState.LISTENING
            isGenerating || isLiveConnecting -> OrbState.THINKING
            else -> OrbState.IDLE
        }
}

private data class DataSlice(
    val preferences: UserPreferences,
    val activeConversationId: Long,
    val conversations: List<ConversationEntity>,
    val messages: List<MessageEntity>,
    val memories: List<MemoryEntity>
)

private data class VoiceSlice(
    val isGenerating: Boolean,
    val isLiveConnected: Boolean,
    val isLiveConnecting: Boolean,
    val isDictating: Boolean,
    val isSpeaking: Boolean
)

private data class TranscriptSlice(
    val audioLevel: Float,
    val streamingOutput: String,
    val liveInputTranscript: String,
    val mood: UrfiMood
)

private data class AlertSlice(
    val reminders: List<ReminderEntity>,
    val toastMessage: String?,
    val errorMessage: String?,
    val serverReachable: Boolean?,
    val ringingReminder: RingingReminderEvent?
)

class AssistantViewModel(application: Application) : AndroidViewModel(application) {
    private val appContext = application.applicationContext
    private val db = UrfiDatabase.getInstance(appContext)
    private val conversationDao = db.conversationDao()
    private val memoryDao = db.memoryDao()
    private val reminderDao = db.reminderDao()
    private val prefsRepo = UserPreferencesRepository(appContext)
    private val backendClient = GeminiBackendClient()
    private val voiceController = VoiceController(appContext, backendClient, viewModelScope)

    private val _activeConversationId = MutableStateFlow(0L)
    private val _isGenerating = MutableStateFlow(false)
    private val _isLiveConnected = MutableStateFlow(false)
    private val _isLiveConnecting = MutableStateFlow(false)
    private val _streamingOutput = MutableStateFlow("")
    private val _liveInputTranscript = MutableStateFlow("")
    private val _mood = MutableStateFlow(UrfiMood.FOCUSED)
    private val _toastMessage = MutableStateFlow<String?>(null)
    private val _errorMessage = MutableStateFlow<String?>(null)
    private val _serverReachable = MutableStateFlow<Boolean?>(null)
    private val _ringingReminder = MutableStateFlow<RingingReminderEvent?>(null)

    private var activeStreamJob: Job? = null
    private var liveSocket: LiveVoiceSocketHandle? = null
    private var liveInputBuffer = StringBuilder()
    private var liveOutputBuffer = StringBuilder()

    @OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
    private val messagesFlow = _activeConversationId.flatMapLatest { id ->
        if (id > 0L) conversationDao.observeMessages(id) else flowOf(emptyList())
    }

    private val dataSliceFlow = combine(
        prefsRepo.preferencesFlow,
        _activeConversationId,
        conversationDao.observeConversations(),
        messagesFlow,
        memoryDao.observeMemories()
    ) { prefs, activeId, conversations, messages, memories ->
        DataSlice(prefs, activeId, conversations, messages, memories)
    }

    private val voiceSliceFlow = combine(
        _isGenerating,
        _isLiveConnected,
        _isLiveConnecting,
        voiceController.isDictating,
        voiceController.isSpeaking
    ) { generating, liveConn, liveConnecting, dictating, speaking ->
        VoiceSlice(generating, liveConn, liveConnecting, dictating, speaking)
    }

    private val transcriptSliceFlow = combine(
        voiceController.audioLevel,
        _streamingOutput,
        _liveInputTranscript,
        _mood
    ) { level, output, inputTx, mood ->
        TranscriptSlice(level, output, inputTx, mood)
    }

    private val alertSliceFlow = combine(
        reminderDao.observeReminders(),
        _toastMessage,
        _errorMessage,
        _serverReachable,
        _ringingReminder
    ) { reminders, toast, error, reachable, ringing ->
        AlertSlice(reminders, toast, error, reachable, ringing)
    }

    val uiState: StateFlow<AssistantUiState> = combine(
        dataSliceFlow,
        voiceSliceFlow,
        transcriptSliceFlow,
        alertSliceFlow
    ) { data, voice, tx, alert ->
        AssistantUiState(
            preferences = data.preferences,
            activeConversationId = data.activeConversationId,
            conversations = data.conversations,
            messages = data.messages,
            memories = data.memories,
            reminders = alert.reminders,
            isGenerating = voice.isGenerating,
            isLiveConnected = voice.isLiveConnected,
            isLiveConnecting = voice.isLiveConnecting,
            isDictating = voice.isDictating,
            isSpeaking = voice.isSpeaking,
            audioLevel = tx.audioLevel,
            streamingOutput = tx.streamingOutput,
            liveInputTranscript = tx.liveInputTranscript,
            mood = tx.mood,
            toastMessage = alert.toastMessage,
            errorMessage = alert.errorMessage,
            serverReachable = alert.serverReachable,
            ringingReminder = alert.ringingReminder
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = AssistantUiState()
    )

    init {
        ReminderScheduler.ensureNotificationChannel(appContext)
        initializeConversation()
        observeReminderAlerts()
        testBackendConnection()
    }

    private fun initializeConversation() {
        viewModelScope.launch {
            val prefs = prefsRepo.preferencesFlow.first()
            val latest = conversationDao.getLatestConversation()
            val targetId = when {
                prefs.activeConversationId > 0L && latest != null -> prefs.activeConversationId
                latest != null -> latest.id
                else -> {
                    val created = conversationDao.insertConversation(
                        ConversationEntity(title = "URFI Personal Assistant")
                    )
                    created
                }
            }
            _activeConversationId.value = targetId
            prefsRepo.setActiveConversationId(targetId)
        }
    }

    private fun observeReminderAlerts() {
        viewModelScope.launch {
            ReminderAlertBus.events.collectLatest { event ->
                _ringingReminder.value = event
            }
        }
    }

    fun testBackendConnection() {
        viewModelScope.launch {
            val url = prefsRepo.preferencesFlow.first().serverBaseUrl
            val result = backendClient.checkServerHealth(url)
            _serverReachable.value = result.getOrDefault(false)
        }
    }

    fun submitUserText(rawInput: String) {
        val text = rawInput.trim()
        if (text.isEmpty() || _isGenerating.value) return
        _errorMessage.value = null
        _mood.value = MemoryExtractor.detectMood(text = "", userInput = text, currentMood = _mood.value)

        viewModelScope.launch {
            val prefs = prefsRepo.preferencesFlow.first()
            val convId = ensureActiveConversationId()
            val isEnglishRequest = Regex(
                "\\b(speak in english|reply in english|in english|english please)\\b",
                RegexOption.IGNORE_CASE
            ).containsMatchIn(text) || prefs.language == AssistantLanguage.ENGLISH

            // 1. Check natural-language Theme Switching intent
            val themeCmd = ThemeIntentParser.parse(text)
            if (themeCmd.isThemeIntent) {
                if (themeCmd.themeId != null) {
                    selectTheme(themeCmd.themeId, showToast = true)
                    val reply = if (isEnglishRequest) {
                        "Done! I've switched your theme to ${themeCmd.themeId.displayName}."
                    } else {
                        "Ji bilkul! Maine app ka theme \"${themeCmd.themeId.displayName}\" par switch kar diya hai."
                    }
                    saveTurn(convId, text, reply)
                    speakIfEnabled(reply, prefs)
                    return@launch
                } else if (themeCmd.missingTheme) {
                    val names = UrfiThemeId.entries.joinToString(", ") { it.displayName }
                    val reply = if (isEnglishRequest) {
                        "Which theme would you like? Available themes: $names."
                    } else {
                        "Aap kaunsa theme lagana chahte hain? Maujooda themes: $names."
                    }
                    saveTurn(convId, text, reply)
                    speakIfEnabled(reply, prefs)
                    return@launch
                }
            }

            // 2. Check Reminder / Alarm intent
            val reminderCmd = ReminderIntentParser.parse(text)
            if (reminderCmd.isReminderIntent) {
                if (reminderCmd.triggerAtMillis != null) {
                    val id = reminderDao.insertReminder(
                        ReminderEntity(
                            title = reminderCmd.title,
                            triggerAtMillis = reminderCmd.triggerAtMillis,
                            isEnabled = true,
                            isTriggered = false,
                            category = reminderCmd.category
                        )
                    )
                    val saved = reminderDao.getReminderById(id)
                    if (saved != null) {
                        ReminderScheduler.schedule(appContext, saved)
                    }
                    val formattedTime = formatMillis(reminderCmd.triggerAtMillis)
                    showToast("${reminderCmd.category} set: $formattedTime")
                    val reply = if (isEnglishRequest) {
                        "Got it! I scheduled \"${reminderCmd.title}\" for $formattedTime."
                    } else {
                        "Ji bilkul! Maine \"${reminderCmd.title}\" $formattedTime ke liye set kar diya hai."
                    }
                    saveTurn(convId, text, reply)
                    speakIfEnabled(reply, prefs)
                    return@launch
                } else if (reminderCmd.missingTime) {
                    val reply = if (isEnglishRequest) {
                        "Please share the time, for example \"Remind me in 10 minutes\" or \"Set an alarm for 7:30 AM\"."
                    } else {
                        "Barah-e-karam waqt batayein, jaise \"10 minutes mein yaad dilana\" ya \"Set an alarm for 7:30 AM\"."
                    }
                    saveTurn(convId, text, reply)
                    speakIfEnabled(reply, prefs)
                    return@launch
                }
            }

            // 3. Check Personal Memory intent
            val memoryCmd = MemoryExtractor.parseExplicitMemory(text)
            if (memoryCmd.isMemoryIntent) {
                memoryDao.insertMemory(
                    MemoryEntity(
                        category = memoryCmd.category,
                        fact = memoryCmd.fact
                    )
                )
                showToast("Memory saved: ${memoryCmd.fact}")
                val reply = if (isEnglishRequest) {
                    "Saved to your personal memory: \"${memoryCmd.fact}\"."
                } else {
                    "Maine aap ki personal memory mein mehfooz kar liya hai: \"${memoryCmd.fact}\"."
                }
                saveTurn(convId, text, reply)
                speakIfEnabled(reply, prefs)
                return@launch
            }

            // 4. Stream AI response from secure server backend
            conversationDao.insertMessage(
                MessageEntity(
                    conversationId = convId,
                    role = "user",
                    text = text
                )
            )
            updateConversationTitleIfFirst(convId, text)

            val history = conversationDao.getRecentMessages(convId, 10).reversed()
            val memories = memoryDao.getAllMemories()
            val systemInstruction = MemoryExtractor.buildSystemInstruction(
                userName = prefs.userName,
                language = if (isEnglishRequest) AssistantLanguage.ENGLISH else prefs.language,
                memories = memories
            )

            _isGenerating.value = true
            _streamingOutput.value = ""

            activeStreamJob?.cancel()
            activeStreamJob = viewModelScope.launch {
                backendClient.streamChat(
                    baseUrl = prefs.serverBaseUrl,
                    userPrompt = text,
                    history = history.dropLast(1),
                    systemInstruction = systemInstruction,
                    isThinkingMode = prefs.isThinkingMode,
                    useWebSearch = prefs.useWebSearch
                ).collect { event ->
                    when (event) {
                        is ChatStreamEvent.PartialText -> {
                            _streamingOutput.value = event.fullText
                            _mood.value = MemoryExtractor.detectMood(
                                text = event.fullText,
                                userInput = text,
                                currentMood = _mood.value
                            )
                        }
                        is ChatStreamEvent.Completed -> {
                            _isGenerating.value = false
                            _streamingOutput.value = ""
                            val detectedMood = MemoryExtractor.detectMood(
                                text = event.finalText,
                                userInput = text,
                                currentMood = _mood.value
                            )
                            _mood.value = detectedMood
                            conversationDao.insertMessage(
                                MessageEntity(
                                    conversationId = convId,
                                    role = "assistant",
                                    text = event.finalText,
                                    sourcesJson = event.sourcesJson,
                                    mood = detectedMood.name
                                )
                            )
                            conversationDao.touchConversation(convId, System.currentTimeMillis())
                            speakIfEnabled(event.finalText, prefs)
                        }
                        is ChatStreamEvent.Failed -> {
                            _isGenerating.value = false
                            _streamingOutput.value = ""
                            _errorMessage.value = event.message
                        }
                    }
                }
            }
        }
    }

    fun startQuickVoiceDictation() {
        if (_isLiveConnected.value) {
            disconnectLiveVoice()
            return
        }
        if (voiceController.isDictating.value) {
            voiceController.stopSpeechDictation()
            return
        }
        viewModelScope.launch {
            val lang = prefsRepo.preferencesFlow.first().language
            voiceController.startSpeechDictation(
                language = lang,
                onResult = { spoken -> submitUserText(spoken) },
                onError = { err -> _errorMessage.value = err }
            )
        }
    }

    fun toggleLiveVoice() {
        if (_isLiveConnected.value || _isLiveConnecting.value) {
            disconnectLiveVoice()
            return
        }

        viewModelScope.launch {
            val prefs = prefsRepo.preferencesFlow.first()
            val memories = memoryDao.getAllMemories()
            val convId = ensureActiveConversationId()
            val systemInstruction = MemoryExtractor.buildSystemInstruction(
                userName = prefs.userName,
                language = prefs.language,
                memories = memories
            ) + "\nUse setTheme when the user asks to switch themes, and setAlarm when asked to schedule an alarm."

            _errorMessage.value = null
            _isLiveConnecting.value = true
            liveInputBuffer.clear()
            liveOutputBuffer.clear()
            _liveInputTranscript.value = ""
            _streamingOutput.value = ""

            liveSocket = backendClient.connectLiveVoice(
                baseUrl = prefs.serverBaseUrl,
                voiceName = prefs.voiceName,
                systemInstruction = systemInstruction,
                useSearch = prefs.useWebSearch
            ) { event ->
                when (event) {
                    is LiveVoiceEvent.Connected -> {
                        _isLiveConnecting.value = false
                        _isLiveConnected.value = true
                        voiceController.startLiveMicCapture { pcm ->
                            liveSocket?.sendPcmAudio(pcm)
                        }
                    }
                    is LiveVoiceEvent.AudioOutput -> {
                        voiceController.playLivePcmChunk(event.pcmBytes)
                    }
                    is LiveVoiceEvent.InputTranscript -> {
                        liveInputBuffer.append(event.textChunk)
                        val partialInput = liveInputBuffer.toString()
                        _liveInputTranscript.value = partialInput
                        _mood.value = MemoryExtractor.detectMood(
                            text = liveOutputBuffer.toString(),
                            userInput = partialInput,
                            currentMood = _mood.value
                        )
                    }
                    is LiveVoiceEvent.OutputTranscript -> {
                        liveOutputBuffer.append(event.textChunk)
                        val partial = liveOutputBuffer.toString()
                        _streamingOutput.value = partial
                        _mood.value = MemoryExtractor.detectMood(
                            text = partial,
                            userInput = liveInputBuffer.toString(),
                            currentMood = _mood.value
                        )
                    }
                    is LiveVoiceEvent.Interrupted -> {
                        voiceController.stopLivePlayback()
                    }
                    is LiveVoiceEvent.ToolCallTheme -> {
                        val resolved = ThemeIntentParser.resolveThemeId(event.themeId)
                        if (resolved != null) {
                            viewModelScope.launch { selectTheme(resolved, showToast = true) }
                            liveSocket?.sendToolResponse(
                                event.callId,
                                "setTheme",
                                "Theme switched to ${resolved.displayName}"
                            )
                        }
                    }
                    is LiveVoiceEvent.ToolCallAlarm -> {
                        viewModelScope.launch {
                            val triggerAt = resolveLiveAlarmMillis(event.time, event.relativeMinutes)
                            if (triggerAt != null) {
                                val title = event.label ?: "Alarm"
                                val id = reminderDao.insertReminder(
                                    ReminderEntity(
                                        title = title,
                                        triggerAtMillis = triggerAt,
                                        category = "Alarm"
                                    )
                                )
                                reminderDao.getReminderById(id)?.let {
                                    ReminderScheduler.schedule(appContext, it)
                                }
                                val formatted = formatMillis(triggerAt)
                                showToast("Alarm scheduled: $formatted")
                                liveSocket?.sendToolResponse(
                                    event.callId,
                                    "setAlarm",
                                    "Alarm scheduled for $formatted"
                                )
                            }
                        }
                    }
                    is LiveVoiceEvent.TurnComplete -> {
                        val userStr = liveInputBuffer.toString().trim()
                        val assistantStr = liveOutputBuffer.toString().trim()
                        liveInputBuffer.clear()
                        liveOutputBuffer.clear()
                        _liveInputTranscript.value = ""
                        _streamingOutput.value = ""

                        if (userStr.isNotEmpty()) {
                            val fallbackTheme = ThemeIntentParser.parse(userStr)
                            if (fallbackTheme.isThemeIntent && fallbackTheme.themeId != null) {
                                viewModelScope.launch { selectTheme(fallbackTheme.themeId, showToast = true) }
                            }
                        }

                        if (userStr.isNotEmpty() || assistantStr.isNotEmpty()) {
                            viewModelScope.launch {
                                if (userStr.isNotEmpty()) {
                                    conversationDao.insertMessage(
                                        MessageEntity(conversationId = convId, role = "user", text = userStr)
                                    )
                                }
                                if (assistantStr.isNotEmpty()) {
                                    val m = MemoryExtractor.detectMood(
                                        text = assistantStr,
                                        userInput = userStr,
                                        currentMood = _mood.value
                                    )
                                    _mood.value = m
                                    conversationDao.insertMessage(
                                        MessageEntity(
                                            conversationId = convId,
                                            role = "assistant",
                                            text = assistantStr,
                                            mood = m.name
                                        )
                                    )
                                }
                                conversationDao.touchConversation(convId, System.currentTimeMillis())
                            }
                        }
                    }
                    is LiveVoiceEvent.Error -> {
                        _errorMessage.value = event.message
                        disconnectLiveVoice()
                    }
                    is LiveVoiceEvent.Closed -> {
                        disconnectLiveVoice()
                    }
                }
            }
        }
    }

    fun disconnectLiveVoice() {
        _isLiveConnecting.value = false
        _isLiveConnected.value = false
        voiceController.stopLiveMicCapture()
        voiceController.stopLivePlayback()
        runCatching { liveSocket?.close() }
        liveSocket = null
        _liveInputTranscript.value = ""
        _streamingOutput.value = ""
    }

    fun replayAssistantVoice(text: String) {
        viewModelScope.launch {
            val prefs = prefsRepo.preferencesFlow.first()
            voiceController.speak(
                text = text,
                serverBaseUrl = prefs.serverBaseUrl,
                voiceName = prefs.voiceName,
                language = prefs.language,
                pitch = prefs.voicePitch,
                rate = prefs.speechRate
            )
        }
    }

    fun stopSpeaking() {
        voiceController.stopSpeaking()
    }

    fun selectTheme(themeId: UrfiThemeId, showToast: Boolean = false) {
        viewModelScope.launch {
            prefsRepo.setTheme(themeId)
            if (showToast) {
                showToast("Theme: ${themeId.displayName}")
            }
        }
    }

    fun createNewConversation() {
        viewModelScope.launch {
            val id = conversationDao.insertConversation(
                ConversationEntity(title = "New Conversation")
            )
            _activeConversationId.value = id
            prefsRepo.setActiveConversationId(id)
        }
    }

    fun switchConversation(conversationId: Long) {
        viewModelScope.launch {
            _activeConversationId.value = conversationId
            prefsRepo.setActiveConversationId(conversationId)
        }
    }

    fun deleteConversation(conversationId: Long) {
        viewModelScope.launch {
            conversationDao.deleteConversation(conversationId)
            if (_activeConversationId.value == conversationId) {
                val next = conversationDao.getLatestConversation()
                if (next != null) {
                    _activeConversationId.value = next.id
                    prefsRepo.setActiveConversationId(next.id)
                } else {
                    createNewConversation()
                }
            }
        }
    }

    fun clearAllHistory() {
        viewModelScope.launch {
            conversationDao.clearAllConversations()
            createNewConversation()
            showToast("Conversation history cleared")
        }
    }

    fun addMemory(category: String, fact: String) {
        val clean = fact.trim()
        if (clean.isEmpty()) return
        viewModelScope.launch {
            memoryDao.insertMemory(MemoryEntity(category = category, fact = clean))
            showToast("Memory saved")
        }
    }

    fun deleteMemory(id: Long) {
        viewModelScope.launch {
            memoryDao.deleteMemoryById(id)
        }
    }

    fun clearAllMemories() {
        viewModelScope.launch {
            memoryDao.clearAllMemories()
            showToast("All memories cleared")
        }
    }

    fun addManualReminder(title: String, triggerAtMillis: Long, category: String = "Reminder") {
        val clean = title.trim().ifBlank { category }
        viewModelScope.launch {
            val id = reminderDao.insertReminder(
                ReminderEntity(
                    title = clean,
                    triggerAtMillis = triggerAtMillis,
                    isEnabled = true,
                    isTriggered = false,
                    category = category
                )
            )
            reminderDao.getReminderById(id)?.let { ReminderScheduler.schedule(appContext, it) }
            showToast("$category set: ${formatMillis(triggerAtMillis)}")
        }
    }

    fun toggleReminder(reminder: ReminderEntity) {
        viewModelScope.launch {
            val nextEnabled = !reminder.isEnabled
            val updated = reminder.copy(
                isEnabled = nextEnabled,
                isTriggered = if (nextEnabled) false else reminder.isTriggered
            )
            reminderDao.updateReminder(updated)
            if (nextEnabled) {
                ReminderScheduler.schedule(appContext, updated)
            } else {
                ReminderScheduler.cancel(appContext, updated.id)
            }
        }
    }

    fun deleteReminder(reminderId: Long) {
        viewModelScope.launch {
            ReminderScheduler.cancel(appContext, reminderId)
            reminderDao.deleteReminderById(reminderId)
        }
    }

    fun dismissRingingReminder() {
        _ringingReminder.value = null
    }

    fun snoozeRingingReminder() {
        val current = _ringingReminder.value ?: return
        _ringingReminder.value = null
        addManualReminder(
            title = "${current.title} (Snooze)",
            triggerAtMillis = System.currentTimeMillis() + 5 * 60_000L,
            category = "Alarm"
        )
    }

    fun setVoiceName(voice: String) {
        viewModelScope.launch { prefsRepo.setVoiceName(voice) }
    }

    fun setLanguage(lang: AssistantLanguage) {
        viewModelScope.launch { prefsRepo.setLanguage(lang) }
    }

    fun setUserName(name: String) {
        viewModelScope.launch { prefsRepo.setUserName(name) }
    }

    fun setAutoSpeak(enabled: Boolean) {
        viewModelScope.launch { prefsRepo.setAutoSpeak(enabled) }
    }

    fun setVoicePitch(pitch: Float) {
        viewModelScope.launch { prefsRepo.setVoicePitch(pitch) }
    }

    fun setSpeechRate(rate: Float) {
        viewModelScope.launch { prefsRepo.setSpeechRate(rate) }
    }

    fun setThinkingMode(enabled: Boolean) {
        viewModelScope.launch { prefsRepo.setThinkingMode(enabled) }
    }

    fun setUseWebSearch(enabled: Boolean) {
        viewModelScope.launch { prefsRepo.setUseWebSearch(enabled) }
    }

    fun setServerBaseUrl(url: String) {
        viewModelScope.launch {
            prefsRepo.setServerBaseUrl(url)
            testBackendConnection()
        }
    }

    fun clearError() {
        _errorMessage.value = null
    }

    private fun showToast(message: String) {
        viewModelScope.launch {
            _toastMessage.value = message
            delay(4200)
            if (_toastMessage.value == message) {
                _toastMessage.value = null
            }
        }
    }

    private fun speakIfEnabled(text: String, prefs: UserPreferences) {
        if (!prefs.autoSpeak) return
        voiceController.speak(
            text = text,
            serverBaseUrl = prefs.serverBaseUrl,
            voiceName = prefs.voiceName,
            language = prefs.language,
            pitch = prefs.voicePitch,
            rate = prefs.speechRate
        )
    }

    private suspend fun ensureActiveConversationId(): Long {
        val current = _activeConversationId.value
        if (current > 0L) return current
        val created = conversationDao.insertConversation(ConversationEntity(title = "URFI Chat"))
        _activeConversationId.value = created
        prefsRepo.setActiveConversationId(created)
        return created
    }

    private suspend fun saveTurn(conversationId: Long, userText: String, assistantText: String) {
        conversationDao.insertMessage(
            MessageEntity(conversationId = conversationId, role = "user", text = userText)
        )
        val detectedMood = MemoryExtractor.detectMood(
            text = assistantText,
            userInput = userText,
            currentMood = _mood.value
        )
        _mood.value = detectedMood
        conversationDao.insertMessage(
            MessageEntity(
                conversationId = conversationId,
                role = "assistant",
                text = assistantText,
                mood = detectedMood.name
            )
        )
        updateConversationTitleIfFirst(conversationId, userText)
    }

    private suspend fun updateConversationTitleIfFirst(conversationId: Long, prompt: String) {
        val count = conversationDao.getRecentMessages(conversationId, 3).size
        if (count <= 2) {
            val title = prompt.take(36).ifBlank { "URFI Chat" }
            conversationDao.updateConversationMeta(conversationId, title, System.currentTimeMillis())
        } else {
            conversationDao.touchConversation(conversationId, System.currentTimeMillis())
        }
    }

    private fun resolveLiveAlarmMillis(time: String?, relativeMinutes: Int?): Long? {
        val now = System.currentTimeMillis()
        if (relativeMinutes != null && relativeMinutes > 0) {
            return now + relativeMinutes * 60_000L
        }
        if (!time.isNullOrBlank()) {
            val parts = time.split(":")
            val hour = parts.getOrNull(0)?.toIntOrNull()
            val minute = parts.getOrNull(1)?.toIntOrNull()
            if (hour != null && minute != null && hour in 0..23 && minute in 0..59) {
                val cal = Calendar.getInstance().apply {
                    timeInMillis = now
                    set(Calendar.HOUR_OF_DAY, hour)
                    set(Calendar.MINUTE, minute)
                    set(Calendar.SECOND, 0)
                    set(Calendar.MILLISECOND, 0)
                    if (timeInMillis <= now) add(Calendar.DAY_OF_YEAR, 1)
                }
                return cal.timeInMillis
            }
        }
        return null
    }

    private fun formatMillis(millis: Long): String =
        SimpleDateFormat("MMM d, h:mm a", Locale.getDefault()).format(Date(millis))

    override fun onCleared() {
        super.onCleared()
        activeStreamJob?.cancel()
        disconnectLiveVoice()
        voiceController.release()
    }
}
