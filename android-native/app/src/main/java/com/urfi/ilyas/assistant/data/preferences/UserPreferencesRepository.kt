package com.urfi.ilyas.assistant.data.preferences

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.floatPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.urfi.ilyas.assistant.BuildConfig
import com.urfi.ilyas.assistant.data.model.AssistantLanguage
import com.urfi.ilyas.assistant.data.model.UrfiThemeId
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "urfi_ilyas_prefs")

data class UserPreferences(
    val themeId: UrfiThemeId = UrfiThemeId.ILYAS_CYBER,
    val voiceName: String = "Aoede",
    val language: AssistantLanguage = AssistantLanguage.ROMAN_URDU,
    val userName: String = "Ilyas",
    val autoSpeak: Boolean = true,
    val voicePitch: Float = 1.0f,
    val speechRate: Float = 1.0f,
    val isThinkingMode: Boolean = false,
    val useWebSearch: Boolean = false,
    val serverBaseUrl: String = BuildConfig.DEFAULT_SERVER_URL,
    val activeConversationId: Long = 0L
)

class UserPreferencesRepository(private val context: Context) {
    private object Keys {
        val THEME_ID = stringPreferencesKey("theme_id")
        val VOICE_NAME = stringPreferencesKey("voice_name")
        val LANGUAGE = stringPreferencesKey("language")
        val USER_NAME = stringPreferencesKey("user_name")
        val AUTO_SPEAK = booleanPreferencesKey("auto_speak")
        val VOICE_PITCH = floatPreferencesKey("voice_pitch")
        val SPEECH_RATE = floatPreferencesKey("speech_rate")
        val THINKING_MODE = booleanPreferencesKey("thinking_mode")
        val USE_WEB_SEARCH = booleanPreferencesKey("use_web_search")
        val SERVER_BASE_URL = stringPreferencesKey("server_base_url")
        val ACTIVE_CONVERSATION_ID = longPreferencesKey("active_conversation_id")
    }

    val preferencesFlow: Flow<UserPreferences> = context.dataStore.data.map { prefs ->
        val rawUrl = prefs[Keys.SERVER_BASE_URL]?.trim().orEmpty()
        UserPreferences(
            themeId = UrfiThemeId.fromId(prefs[Keys.THEME_ID]),
            voiceName = prefs[Keys.VOICE_NAME] ?: "Aoede",
            language = AssistantLanguage.fromCode(prefs[Keys.LANGUAGE]),
            userName = prefs[Keys.USER_NAME] ?: "Ilyas",
            autoSpeak = prefs[Keys.AUTO_SPEAK] ?: true,
            voicePitch = (prefs[Keys.VOICE_PITCH] ?: 1.0f).coerceIn(0.6f, 1.4f),
            speechRate = (prefs[Keys.SPEECH_RATE] ?: 1.0f).coerceIn(0.6f, 1.4f),
            isThinkingMode = prefs[Keys.THINKING_MODE] ?: false,
            useWebSearch = prefs[Keys.USE_WEB_SEARCH] ?: false,
            serverBaseUrl = rawUrl.ifBlank { BuildConfig.DEFAULT_SERVER_URL }.trimEnd('/'),
            activeConversationId = prefs[Keys.ACTIVE_CONVERSATION_ID] ?: 0L
        )
    }

    suspend fun setTheme(theme: UrfiThemeId) {
        context.dataStore.edit { it[Keys.THEME_ID] = theme.id }
    }

    suspend fun setVoiceName(voice: String) {
        context.dataStore.edit { it[Keys.VOICE_NAME] = voice }
    }

    suspend fun setLanguage(language: AssistantLanguage) {
        context.dataStore.edit { it[Keys.LANGUAGE] = language.code }
    }

    suspend fun setUserName(name: String) {
        context.dataStore.edit { it[Keys.USER_NAME] = name.trim().ifBlank { "Ilyas" } }
    }

    suspend fun setAutoSpeak(enabled: Boolean) {
        context.dataStore.edit { it[Keys.AUTO_SPEAK] = enabled }
    }

    suspend fun setVoicePitch(pitch: Float) {
        context.dataStore.edit { it[Keys.VOICE_PITCH] = pitch.coerceIn(0.6f, 1.4f) }
    }

    suspend fun setSpeechRate(rate: Float) {
        context.dataStore.edit { it[Keys.SPEECH_RATE] = rate.coerceIn(0.6f, 1.4f) }
    }

    suspend fun setThinkingMode(enabled: Boolean) {
        context.dataStore.edit { it[Keys.THINKING_MODE] = enabled }
    }

    suspend fun setUseWebSearch(enabled: Boolean) {
        context.dataStore.edit { it[Keys.USE_WEB_SEARCH] = enabled }
    }

    suspend fun setServerBaseUrl(url: String) {
        val cleaned = url.trim().trimEnd('/')
        if (cleaned.startsWith("https://")) {
            context.dataStore.edit { it[Keys.SERVER_BASE_URL] = cleaned }
        }
    }

    suspend fun setActiveConversationId(conversationId: Long) {
        context.dataStore.edit { it[Keys.ACTIVE_CONVERSATION_ID] = conversationId }
    }
}
