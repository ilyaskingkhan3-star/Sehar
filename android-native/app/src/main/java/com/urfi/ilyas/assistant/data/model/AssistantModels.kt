package com.urfi.ilyas.assistant.data.model

enum class UrfiThemeId(
    val id: String,
    val displayName: String,
    val subtitle: String,
    val badge: String
) {
    ILYAS_CYBER("ilyas-cyber", "ILYAS AI Cyber-Tech", "Deep Navy & Electric Cyan", "Signature AI"),
    DYNAMIC_MOOD("dynamic-mood", "Dynamic Mood Theme", "Emotion-Adaptive Neural Palette", "Adaptive Live"),
    NEURAL_AURORA("neural-aurora", "Neural Aurora", "Futuristic AI", "Neural Aurora"),
    URFI_FUTURISTIC("urfi-futuristic", "URFI Futuristic", "Cybernetic Neon Pulse", "Signature"),
    DARK("dark", "Dark Mode", "Minimal Deep Slate", "Stealth"),
    LIGHT("light", "Light Mode", "Crisp High-Contrast Daylight", "Clean Day"),
    SUNSET_GOLD("sunset-gold", "Sunset Gold", "Solar Radiance & Warm Energy", "Solar Core"),
    CYBER_VIOLET("cyber-violet", "Cyber Violet", "Deep Psionic & Synthwave Matrix", "Psionic Matrix"),
    TIME_OF_DAY("time-of-day", "Time-of-Day (Auto)", "Circadian Neural Adaptation", "Circadian");

    companion object {
        fun fromId(id: String?): UrfiThemeId =
            entries.firstOrNull { it.id.equals(id, ignoreCase = true) } ?: ILYAS_CYBER
    }
}

enum class UrfiMood(val label: String, val romanLabel: String) {
    CHEERFUL("Cheerful", "Khush-Gawaar"),
    HAPPY("Happy", "Khush"),
    CONCERNED("Concerned", "Fikarmand"),
    ANALYTICAL("Analytical", "Tajziyati"),
    EMPATHETIC("Empathetic", "Hamdardana"),
    CREATIVE("Creative", "Takhleeqi"),
    FOCUSED("Focused", "Pur-Azm"),
    SERENE("Serene", "Pursukoon"),
    NEUTRAL("Balanced", "Mutawazan")
}

enum class AssistantLanguage(val code: String, val label: String) {
    ROMAN_URDU("roman-ur", "Roman Urdu"),
    ENGLISH("en", "English");

    companion object {
        fun fromCode(code: String?): AssistantLanguage =
            entries.firstOrNull { it.code.equals(code, ignoreCase = true) } ?: ROMAN_URDU
    }
}

data class FemaleVoiceOption(
    val id: String,
    val title: String,
    val tone: String,
    val description: String
)

object UrfiFemaleVoices {
    val available: List<FemaleVoiceOption> = listOf(
        FemaleVoiceOption("Aoede", "Aoede", "Warm & Conversational", "Natural female voice ideal for Roman Urdu and English"),
        FemaleVoiceOption("Kore", "Kore", "Clear & Polite", "Crisp natural female voice for clear daily assistance"),
        FemaleVoiceOption("Leda", "Leda", "Calm & Melodic", "Soft, soothing female voice for relaxed conversations"),
        FemaleVoiceOption("Zephyr", "Zephyr", "Bright & Energetic", "Expressive, upbeat female voice for active tasks")
    )
}

enum class OrbState {
    IDLE,
    LISTENING,
    THINKING,
    SPEAKING
}
