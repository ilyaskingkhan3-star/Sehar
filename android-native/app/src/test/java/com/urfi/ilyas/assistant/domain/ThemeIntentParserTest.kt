package com.urfi.ilyas.assistant.domain

import com.urfi.ilyas.assistant.data.model.UrfiThemeId
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ThemeIntentParserTest {

    @Test
    fun `parses voice switch to Sunset Gold in English`() {
        val result = ThemeIntentParser.parse("Urfi, switch to Sunset Gold theme")
        assertTrue(result.isThemeIntent)
        assertEquals(UrfiThemeId.SUNSET_GOLD, result.themeId)
        assertFalse(result.missingTheme)
    }

    @Test
    fun `parses Roman Urdu theme switch commands`() {
        val dark = ThemeIntentParser.parse("Dark mode laga do")
        assertTrue(dark.isThemeIntent)
        assertEquals(UrfiThemeId.DARK, dark.themeId)

        val violet = ThemeIntentParser.parse("Urfi cyber violet theme kar dein")
        assertTrue(violet.isThemeIntent)
        assertEquals(UrfiThemeId.CYBER_VIOLET, violet.themeId)

        val gold = ThemeIntentParser.parse("Sunehri theme badal do")
        assertTrue(gold.isThemeIntent)
        assertEquals(UrfiThemeId.SUNSET_GOLD, gold.themeId)
    }

    @Test
    fun `resolves all nine theme identities`() {
        assertEquals(UrfiThemeId.ILYAS_CYBER, ThemeIntentParser.resolveThemeId("ilyas-cyber"))
        assertEquals(UrfiThemeId.DYNAMIC_MOOD, ThemeIntentParser.resolveThemeId("dynamic mood"))
        assertEquals(UrfiThemeId.NEURAL_AURORA, ThemeIntentParser.resolveThemeId("neural aurora"))
        assertEquals(UrfiThemeId.URFI_FUTURISTIC, ThemeIntentParser.resolveThemeId("urfi futuristic"))
        assertEquals(UrfiThemeId.DARK, ThemeIntentParser.resolveThemeId("dark mode"))
        assertEquals(UrfiThemeId.LIGHT, ThemeIntentParser.resolveThemeId("light theme"))
        assertEquals(UrfiThemeId.SUNSET_GOLD, ThemeIntentParser.resolveThemeId("sunset gold"))
        assertEquals(UrfiThemeId.CYBER_VIOLET, ThemeIntentParser.resolveThemeId("cyber violet"))
        assertEquals(UrfiThemeId.TIME_OF_DAY, ThemeIntentParser.resolveThemeId("time of day"))
    }

    @Test
    fun `ignores informational questions without switch intent`() {
        val question = ThemeIntentParser.parse("Why is the sky dark at night?")
        assertFalse(question.isThemeIntent)
        assertNull(question.themeId)
    }

    @Test
    fun `flags missing theme when command omits theme name`() {
        val generic = ThemeIntentParser.parse("Change the app theme")
        assertTrue(generic.isThemeIntent)
        assertNull(generic.themeId)
        assertTrue(generic.missingTheme)
    }
}
