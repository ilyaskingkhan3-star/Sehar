package com.urfi.ilyas.assistant.domain

import com.urfi.ilyas.assistant.data.model.UrfiThemeId

data class ParsedThemeCommand(
    val isThemeIntent: Boolean,
    val themeId: UrfiThemeId? = null,
    val missingTheme: Boolean = false
)

object ThemeIntentParser {
    private val aliasRules: List<Pair<UrfiThemeId, List<Regex>>> = listOf(
        UrfiThemeId.SUNSET_GOLD to listOf(
            Regex("\\bsunset\\s*gold\\b", RegexOption.IGNORE_CASE),
            Regex("\\bgold(?:en)?\\s*(?:theme|mode)?\\b", RegexOption.IGNORE_CASE),
            Regex("\\bamber\\b", RegexOption.IGNORE_CASE),
            Regex("\\bsolar\\s*(?:core|radiance)?\\b", RegexOption.IGNORE_CASE),
            Regex("\\bsunset\\b", RegexOption.IGNORE_CASE),
            Regex("\\bsunehri\\b", RegexOption.IGNORE_CASE)
        ),
        UrfiThemeId.CYBER_VIOLET to listOf(
            Regex("\\bcyber\\s*violet\\b", RegexOption.IGNORE_CASE),
            Regex("\\bviolet\\b", RegexOption.IGNORE_CASE),
            Regex("\\bpurple\\b", RegexOption.IGNORE_CASE),
            Regex("\\bamethyst\\b", RegexOption.IGNORE_CASE),
            Regex("\\bsynthwave\\b", RegexOption.IGNORE_CASE),
            Regex("\\bpsionic\\b", RegexOption.IGNORE_CASE),
            Regex("\\bjamni\\b", RegexOption.IGNORE_CASE)
        ),
        UrfiThemeId.NEURAL_AURORA to listOf(
            Regex("\\bneural\\s*aurora\\b", RegexOption.IGNORE_CASE),
            Regex("\\baurora\\b", RegexOption.IGNORE_CASE)
        ),
        UrfiThemeId.ILYAS_CYBER to listOf(
            Regex("\\bilyas\\s*(?:ai\\s*)?cyber(?:\\s*-?\\s*tech)?\\b", RegexOption.IGNORE_CASE),
            Regex("\\bcyber\\s*-?\\s*tech\\b", RegexOption.IGNORE_CASE),
            Regex("\\bsignature\\s*ai\\b", RegexOption.IGNORE_CASE),
            Regex("\\bdefault\\s*(?:theme|mode)\\b", RegexOption.IGNORE_CASE),
            Regex("\\boriginal\\s*(?:theme|mode)\\b", RegexOption.IGNORE_CASE)
        ),
        UrfiThemeId.URFI_FUTURISTIC to listOf(
            Regex("\\burfi\\s*futuristic\\b", RegexOption.IGNORE_CASE),
            Regex("\\bfuturistic\\b", RegexOption.IGNORE_CASE),
            Regex("\\bneon\\s*cyan\\b", RegexOption.IGNORE_CASE),
            Regex("\\bcyan\\s*(?:theme|mode|neon)?\\b", RegexOption.IGNORE_CASE)
        ),
        UrfiThemeId.DYNAMIC_MOOD to listOf(
            Regex("\\bdynamic\\s*mood\\b", RegexOption.IGNORE_CASE),
            Regex("\\bmood\\s*(?:adaptive|theme|mode)\\b", RegexOption.IGNORE_CASE),
            Regex("\\badaptive\\s*(?:theme|mode|live)\\b", RegexOption.IGNORE_CASE),
            Regex("\\bemotion\\s*(?:theme|mode)\\b", RegexOption.IGNORE_CASE)
        ),
        UrfiThemeId.TIME_OF_DAY to listOf(
            Regex("\\btime\\s*-?\\s*of\\s*-?\\s*day\\b", RegexOption.IGNORE_CASE),
            Regex("\\bcircadian\\b", RegexOption.IGNORE_CASE),
            Regex("\\bauto(?:matic)?\\s*(?:theme|mode)\\b", RegexOption.IGNORE_CASE)
        ),
        UrfiThemeId.LIGHT to listOf(
            Regex("\\blight\\s*(?:theme|mode)\\b", RegexOption.IGNORE_CASE),
            Regex("\\bday(?:light)?\\s*(?:theme|mode)\\b", RegexOption.IGNORE_CASE),
            Regex("\\bbright\\s*(?:theme|mode)\\b", RegexOption.IGNORE_CASE),
            Regex("\\bwhite\\s*(?:theme|mode)\\b", RegexOption.IGNORE_CASE),
            Regex("\\bto\\s+light\\b", RegexOption.IGNORE_CASE),
            Regex("\\broshan\\b", RegexOption.IGNORE_CASE)
        ),
        UrfiThemeId.DARK to listOf(
            Regex("\\bdark\\s*(?:theme|mode)\\b", RegexOption.IGNORE_CASE),
            Regex("\\bnight\\s*(?:theme|mode)\\b", RegexOption.IGNORE_CASE),
            Regex("\\bblack\\s*(?:theme|mode)\\b", RegexOption.IGNORE_CASE),
            Regex("\\bstealth\\s*(?:theme|mode)?\\b", RegexOption.IGNORE_CASE),
            Regex("\\bto\\s+dark\\b", RegexOption.IGNORE_CASE),
            Regex("\\bandhera\\b", RegexOption.IGNORE_CASE)
        )
    )

    private val themeNounRegex =
        Regex("\\b(theme|mode|appearance|palette|color\\s*scheme|rang|look)\\b", RegexOption.IGNORE_CASE)

    private val actionVerbRegex = Regex(
        "\\b(switch|change|set|apply|enable|activate|use|turn\\s+on|make\\s+it|go|kar\\s*do|kardo|kar\\s*dein|kardein|laga\\s*do|lagao|lagayein|badal\\s*do|badlo|badlein|rakh\\s*do|rakho|chala\\s*do)\\b",
        RegexOption.IGNORE_CASE
    )

    private val questionLeadRegex = Regex(
        "^(what|which|tell me|explain|why|how|kya|kaun\\s*sa|kaun\\s*si)\\b",
        RegexOption.IGNORE_CASE
    )

    fun resolveThemeId(input: String): UrfiThemeId? {
        val trimmed = input.trim()
        if (trimmed.isEmpty()) return null
        UrfiThemeId.entries.firstOrNull { it.id.equals(trimmed, ignoreCase = true) }?.let { return it }
        for ((themeId, patterns) in aliasRules) {
            if (patterns.any { it.containsMatchIn(trimmed) }) {
                return themeId
            }
        }
        return null
    }

    fun parse(input: String): ParsedThemeCommand {
        val text = input.trim()
        if (text.isEmpty()) return ParsedThemeCommand(isThemeIntent = false)

        val hasThemeNoun = themeNounRegex.containsMatchIn(text)
        val hasActionVerb = actionVerbRegex.containsMatchIn(text)

        if (questionLeadRegex.containsMatchIn(text) && !hasActionVerb) {
            return ParsedThemeCommand(isThemeIntent = false)
        }

        val matched = resolveThemeId(text)
        if (matched != null && (hasThemeNoun || hasActionVerb)) {
            return ParsedThemeCommand(isThemeIntent = true, themeId = matched)
        }

        if (hasThemeNoun && hasActionVerb) {
            return ParsedThemeCommand(isThemeIntent = true, missingTheme = true)
        }

        return ParsedThemeCommand(isThemeIntent = false)
    }
}
