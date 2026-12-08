# URFI ILYAS — Native Android (Kotlin + Jetpack Compose)

Native Android implementation of **URFI ILYAS**, your Personal AI Voice Assistant supporting **Roman Urdu** and **English**, a natural female voice, futuristic Neural Orb hub, 9 voice-activated themes, personal memory, conversation history, and device alarms/reminders.

## Key Features
- **Futuristic Neural Orb Hub (`NeuralCoreOrb`)**: Audio-reactive pulse rings synced to voice playback and mic amplitude.
- **Natural Female Voice**:
  - Primary: Gemini server female voices (`Aoede`, `Kore`, `Leda`, `Zephyr`) via `/api/tts` and bidirectional PCM `/api/live` WebSocket streaming.
  - Automatic Fallback: On-device Android female `TextToSpeech` (`ur-PK` / `en-US`) and `SpeechRecognizer` dictation.
- **Voice-Activated Theme Switcher (`ThemeIntentParser`)**:
  - Switch across all 9 themes by voice or text (e.g., `"Urfi, switch to Sunset Gold theme"`, `"Dark mode laga do"`).
- **Local Persistence (Room + DataStore)**:
  - Conversations & message history (`ConversationEntity`, `MessageEntity`).
  - Personal Memory (`MemoryEntity`) automatically injected into URFI system prompts.
  - Reminders & Alarms (`ReminderEntity`) backed by `AlarmManager`, Notification Channels, Snooze/Dismiss actions, and `BOOT_COMPLETED` rescheduling.
- **Secure Backend Integration**:
  - Connects to the deployed Node/Express Gemini proxy (`DEFAULT_SERVER_URL` in `app/build.gradle.kts`, configurable over HTTPS in Settings). Zero Gemini API keys are stored in the Android client.

## Build & Run (Android Studio / Gradle)
Requirements:
- **JDK 17**
- **Android SDK Platform 35** (`minSdk = 26`, `targetSdk = 35`)

```bash
cd android-native
./gradlew testDebugUnitTest
./gradlew assembleDebug
```

Or open the `android-native/` folder directly in **Android Studio**, allow Gradle Sync to finish, and run on an Android phone or emulator.
