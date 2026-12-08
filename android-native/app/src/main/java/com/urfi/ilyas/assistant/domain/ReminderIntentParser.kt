package com.urfi.ilyas.assistant.domain

import java.util.Calendar

data class ParsedReminderCommand(
    val isReminderIntent: Boolean,
    val title: String = "Reminder",
    val triggerAtMillis: Long? = null,
    val category: String = "Reminder",
    val missingTime: Boolean = false
)

object ReminderIntentParser {
    private val intentRegex = Regex(
        "\\b(alarm|remind\\s+me|reminder|yaad\\s+dila|yaad\\s+dilana|alert\\s+me|wake\\s+me)\\b",
        RegexOption.IGNORE_CASE
    )

    private val relativeRegex = Regex(
        "\\b(?:in|after|baad)?\\s*(\\d{1,3})\\s*(minute|minutes|min|mins|hour|hours|hr|hrs|ghanta|ghante)\\b",
        RegexOption.IGNORE_CASE
    )

    private val clockTimeRegex = Regex(
        "\\b(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.|baje|subah|shaam|raat)?\\b",
        RegexOption.IGNORE_CASE
    )

    private val tomorrowRegex = Regex("\\b(tomorrow|kal)\\b", RegexOption.IGNORE_CASE)

    fun parse(input: String, nowMillis: Long = System.currentTimeMillis()): ParsedReminderCommand {
        val text = input.trim()
        if (text.isEmpty() || !intentRegex.containsMatchIn(text)) {
            return ParsedReminderCommand(isReminderIntent = false)
        }

        val category = if (text.contains("alarm", ignoreCase = true) || text.contains("wake", ignoreCase = true)) {
            "Alarm"
        } else {
            "Reminder"
        }

        // 1. Check relative offset ("in 10 minutes", "2 hours", "15 min baad")
        relativeRegex.find(text)?.let { match ->
            val value = match.groupValues[1].toIntOrNull()
            val unit = match.groupValues[2].lowercase()
            if (value != null && value > 0) {
                val offsetMillis = if (unit.startsWith("h") || unit.startsWith("g")) {
                    value * 60 * 60_000L
                } else {
                    value * 60_000L
                }
                val title = extractLabel(text, category)
                return ParsedReminderCommand(
                    isReminderIntent = true,
                    title = title,
                    triggerAtMillis = nowMillis + offsetMillis,
                    category = category
                )
            }
        }

        // 2. Check clock time ("7:30 AM", "8 pm", "9 baje")
        val timeMatches = clockTimeRegex.findAll(text).toList()
        val bestMatch = timeMatches.firstOrNull { m ->
            val hasColon = m.groupValues[2].isNotEmpty()
            val hasSuffix = m.groupValues[3].isNotEmpty()
            hasColon || hasSuffix
        }

        if (bestMatch != null) {
            val hourInt = bestMatch.groupValues[1].toIntOrNull() ?: return ParsedReminderCommand(
                isReminderIntent = true,
                category = category,
                missingTime = true
            )
            var hour = hourInt
            val minute = bestMatch.groupValues[2].toIntOrNull() ?: 0
            val suffix = bestMatch.groupValues[3].lowercase()
            val lowerText = text.lowercase()

            if (hour in 0..23 && minute in 0..59) {
                val hasPmHint = suffix.startsWith("p") || suffix == "shaam" || suffix == "raat" ||
                    ((suffix.isEmpty() || suffix == "baje") && Regex("\\b(shaam|raat|evening|night|tonight)\\b").containsMatchIn(lowerText))
                val hasAmHint = suffix.startsWith("a") || suffix == "subah" ||
                    ((suffix.isEmpty() || suffix == "baje") && Regex("\\b(subah|morning)\\b").containsMatchIn(lowerText))
                when {
                    hasPmHint -> {
                        if (hour in 1..11) hour += 12
                    }
                    hasAmHint -> {
                        if (hour == 12) hour = 0
                    }
                }

                val cal = Calendar.getInstance().apply {
                    timeInMillis = nowMillis
                    set(Calendar.HOUR_OF_DAY, hour)
                    set(Calendar.MINUTE, minute)
                    set(Calendar.SECOND, 0)
                    set(Calendar.MILLISECOND, 0)
                }

                if (tomorrowRegex.containsMatchIn(text)) {
                    cal.add(Calendar.DAY_OF_YEAR, 1)
                } else if (cal.timeInMillis <= nowMillis) {
                    cal.add(Calendar.DAY_OF_YEAR, 1)
                }

                return ParsedReminderCommand(
                    isReminderIntent = true,
                    title = extractLabel(text, category),
                    triggerAtMillis = cal.timeInMillis,
                    category = category
                )
            }
        }

        return ParsedReminderCommand(
            isReminderIntent = true,
            category = category,
            missingTime = true
        )
    }

    private fun extractLabel(raw: String, fallback: String): String {
        val toRegex = Regex("\\b(?:to|for|ke liye|kay liye)\\s+(.+)$", RegexOption.IGNORE_CASE)
        val candidate = toRegex.find(raw)?.groupValues?.getOrNull(1)
            ?.replace(relativeRegex, "")
            ?.replace(clockTimeRegex, "")
            ?.replace(tomorrowRegex, "")
            ?.replace(Regex("\\b(set|alarm|reminder|remind|me|please|kar do|laga do)\\b", RegexOption.IGNORE_CASE), "")
            ?.trim()
            .orEmpty()
        return if (candidate.length >= 2) candidate.replaceFirstChar { it.uppercase() } else fallback
    }
}
