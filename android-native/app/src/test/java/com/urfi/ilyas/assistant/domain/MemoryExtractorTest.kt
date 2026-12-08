package com.urfi.ilyas.assistant.domain

import com.urfi.ilyas.assistant.data.local.entity.MemoryEntity
import com.urfi.ilyas.assistant.data.model.AssistantLanguage
import com.urfi.ilyas.assistant.data.model.UrfiMood
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MemoryExtractorTest {

    @Test
    fun `extracts explicit English preference memory`() {
        val parsed = MemoryExtractor.parseExplicitMemory("Urfi remember that I love green tea in the morning")
        assertTrue(parsed.isMemoryIntent)
        assertEquals("Preference", parsed.category)
        assertEquals("I love green tea in the morning", parsed.fact)
    }

    @Test
    fun `extracts explicit Roman Urdu work memory`() {
        val parsed = MemoryExtractor.parseExplicitMemory("Yaad rakhna ke mera office time 9 AM hai")
        assertTrue(parsed.isMemoryIntent)
        assertEquals("Work", parsed.category)
        assertEquals("Mera office time 9 AM hai", parsed.fact)
    }

    @Test
    fun `ignores regular questions`() {
        val parsed = MemoryExtractor.parseExplicitMemory("What is the weather today?")
        assertFalse(parsed.isMemoryIntent)
    }

    @Test
    fun `detects emotional moods accurately including user input triggers`() {
        assertEquals(UrfiMood.CHEERFUL, MemoryExtractor.detectMood("Mubarak ho! That is awesome news!"))
        assertEquals(UrfiMood.CONCERNED, MemoryExtractor.detectMood("Sorry, there was an error in the schedule."))
        assertEquals(UrfiMood.ANALYTICAL, MemoryExtractor.detectMood("Let us analyze the algorithm step by step."))
        assertEquals(UrfiMood.FOCUSED, MemoryExtractor.detectMood("Sure, opening your notes now."))
        assertEquals(
            UrfiMood.CONCERNED,
            MemoryExtractor.detectMood(
                text = "Okay let's check.",
                userInput = "Aaj bohot pareshan hoon aur tension ho rahi hai",
                currentMood = UrfiMood.CHEERFUL
            )
        )
        assertEquals(
            UrfiMood.SERENE,
            MemoryExtractor.detectMood("Koi masla nahi, sab theek hai", currentMood = UrfiMood.FOCUSED)
        )
    }

    @Test
    fun `builds system instruction with Roman Urdu rule and memories`() {
        val memories = listOf(
            MemoryEntity(id = 1, category = "Preference", fact = "Likes dark navy cyber themes"),
            MemoryEntity(id = 2, category = "Work", fact = "Software engineer")
        )
        val prompt = MemoryExtractor.buildSystemInstruction(
            userName = "Ilyas",
            language = AssistantLanguage.ROMAN_URDU,
            memories = memories
        )
        assertTrue(prompt.contains("URFI ILYAS"))
        assertTrue(prompt.contains("Ilyas"))
        assertTrue(prompt.contains("Roman Urdu"))
        assertTrue(prompt.contains("Likes dark navy cyber themes"))
        assertTrue(prompt.contains("Software engineer"))
    }
}
