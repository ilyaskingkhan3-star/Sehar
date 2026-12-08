package com.urfi.ilyas.assistant.domain

import com.urfi.ilyas.assistant.data.local.entity.MemoryEntity
import com.urfi.ilyas.assistant.data.model.AssistantLanguage
import com.urfi.ilyas.assistant.data.model.UrfiMood

data class ParsedMemoryCommand(
    val isMemoryIntent: Boolean,
    val fact: String = "",
    val category: String = "Personal"
)

object MemoryExtractor {
    private val rememberPrefixRegex = Regex(
        "^(?:urfi[,\\s]*)?(?:please\\s+)?(?:remember\\s+that|save\\s+(?:to|in)\\s+memory[:\\s]*|keep\\s+in\\s+mind\\s+that|note\\s+that|yaad\\s+rakh(?:na|o|ein)(?:\\s+ke|\\s+kay)?|meri\\s+memory\\s+mein\\s+save\\s+kar(?:o|do|dein))\\s+(.+)$",
        RegexOption.IGNORE_CASE
    )

    fun parseExplicitMemory(input: String): ParsedMemoryCommand {
        val text = input.trim()
        val match = rememberPrefixRegex.find(text) ?: return ParsedMemoryCommand(isMemoryIntent = false)
        val extracted = match.groupValues[1].trim()
        if (extracted.length < 3) return ParsedMemoryCommand(isMemoryIntent = false)

        val category = when {
            Regex("\\b(like|love|prefer|favorite|pasand|chai|coffee|food|music)\\b", RegexOption.IGNORE_CASE)
                .containsMatchIn(extracted) -> "Preference"
            Regex("\\b(work|office|job|project|meeting|boss|client|kaam)\\b", RegexOption.IGNORE_CASE)
                .containsMatchIn(extracted) -> "Work"
            Regex("\\b(morning|night|daily|every day|roz|routine|gym|sleep)\\b", RegexOption.IGNORE_CASE)
                .containsMatchIn(extracted) -> "Routine"
            else -> "Personal"
        }

        return ParsedMemoryCommand(
            isMemoryIntent = true,
            fact = extracted.replaceFirstChar { it.uppercase() },
            category = category
        )
    }

    fun detectMood(
        text: String,
        userInput: String = "",
        currentMood: UrfiMood? = null
    ): UrfiMood {
        if (text.isBlank() && userInput.isBlank()) {
            return currentMood ?: UrfiMood.FOCUSED
        }

        val scores = mutableMapOf(
            UrfiMood.CHEERFUL to 0.0,
            UrfiMood.CONCERNED to 0.0,
            UrfiMood.EMPATHETIC to 0.0,
            UrfiMood.CREATIVE to 0.0,
            UrfiMood.ANALYTICAL to 0.0,
            UrfiMood.SERENE to 0.0,
            UrfiMood.FOCUSED to 0.0
        )

        fun scoreSegment(segment: String, weight: Double) {
            if (segment.isBlank()) return
            val clauses = segment.split(Regex("[.!?،۔;\\n]+|\\b(?:lekin|magar|par|but|however)\\b", RegexOption.IGNORE_CASE))
                .map { it.trim() }
                .filter { it.isNotEmpty() }
            clauses.forEachIndexed { idx, clause ->
                val lower = clause.lowercase()
                val recencyBoost = if (clauses.size > 1 && idx == clauses.lastIndex) 1.25 else 1.0
                val w = weight * recencyBoost
                val hasNegation = Regex("\\b(nahi|nahe|nhi|mat|no|not|never|don't|can't)\\b", RegexOption.IGNORE_CASE)
                    .containsMatchIn(lower)

                var happyHits = listOf(
                    "haha", "happy", "glad", "awesome", "great", "amazing", "mubarak",
                    "khush", "shabash", "zabardast", "shandar", "kamaal", "maza", "shukriya"
                ).count { lower.contains(it) } * 1.15 * w

                var concernedHits = listOf(
                    "sorry", "careful", "warning", "error", "problem", "fikar", "maaf",
                    "masla", "alert", "pareshan", "tension", "stress", "udaas", "bemaar",
                    "mushkil", "urgent", "broken", "failed", "worried", "sad"
                ).count { lower.contains(it) } * 1.15 * w

                if (hasNegation) {
                    if (happyHits > 0.0 && concernedHits == 0.0) {
                        concernedHits += happyHits * 0.9
                        happyHits = 0.0
                    } else if (concernedHits > 0.0 && happyHits == 0.0) {
                        scores[UrfiMood.SERENE] = (scores[UrfiMood.SERENE] ?: 0.0) + concernedHits * 0.6
                        concernedHits = 0.0
                    }
                }

                scores[UrfiMood.CHEERFUL] = (scores[UrfiMood.CHEERFUL] ?: 0.0) + happyHits
                scores[UrfiMood.CONCERNED] = (scores[UrfiMood.CONCERNED] ?: 0.0) + concernedHits

                val empHits = listOf(
                    "understand", "feel", "here for you", "tension na", "samajh", "dil",
                    "hamdardi", "akela", "lonely", "thak gaya", "tired", "overwhelmed"
                ).count { lower.contains(it) } * 1.1 * w
                scores[UrfiMood.EMPATHETIC] = (scores[UrfiMood.EMPATHETIC] ?: 0.0) + empHits

                val creHits = listOf(
                    "idea", "create", "design", "imagine", "story", "poem", "takhleeq",
                    "shayari", "shair", "kahani", "brainstorm", "paint"
                ).count { lower.contains(it) } * 1.1 * w
                scores[UrfiMood.CREATIVE] = (scores[UrfiMood.CREATIVE] ?: 0.0) + creHits

                val anaHits = listOf(
                    "analyze", "calculate", "step", "architecture", "algorithm", "code",
                    "data", "debug", "tajzia", "hisab", "formula", "compare", "database"
                ).count { lower.contains(it) } * 1.1 * w
                scores[UrfiMood.ANALYTICAL] = (scores[UrfiMood.ANALYTICAL] ?: 0.0) + anaHits

                val serHits = listOf(
                    "calm", "peace", "breathe", "sukoon", "rest", "relax", "aaram", "dua", "neend"
                ).count { lower.contains(it) } * 1.1 * w
                scores[UrfiMood.SERENE] = (scores[UrfiMood.SERENE] ?: 0.0) + serHits
            }
        }

        // Prioritize trigger keywords in userInput for rapid adaptation
        scoreSegment(userInput, 1.45)
        scoreSegment(text, 1.0)

        val best = scores.maxByOrNull { it.value }
        return if (best != null && best.value >= 0.8) {
            best.key
        } else {
            currentMood ?: UrfiMood.FOCUSED
        }
    }

    fun buildSystemInstruction(
        userName: String,
        language: AssistantLanguage,
        memories: List<MemoryEntity>
    ): String {
        val langRule = if (language == AssistantLanguage.ENGLISH) {
            "Respond primarily in clear, warm, polite English unless the user writes in Roman Urdu or asks for Roman Urdu."
        } else {
            "Always reply in simple, friendly, polite Roman Urdu (Urdu words written in English letters) unless the user explicitly asks for full English."
        }

        val memoryBlock = if (memories.isNotEmpty()) {
            val formatted = memories.take(15).joinToString("\n") { "- [${it.category}] ${it.fact}" }
            "\n\nPERSONAL MEMORY ABOUT ${userName.uppercase()}:\n$formatted\nUse these personal facts naturally without sounding robotic."
        } else {
            ""
        }

        return """
            You are URFI ILYAS, a smart, natural, reliable personal AI voice assistant with a warm female persona.
            User's name: $userName. Address them politely and naturally.
            $langRule
            Keep answers helpful, clear, conversational, and concise for voice playback.
            If asked to switch themes, acknowledge the new theme warmly. If asked to set reminders or alarms, confirm clearly.
            $memoryBlock
        """.trimIndent()
    }
}
