package com.urfi.ilyas.assistant.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Calendar

class ReminderIntentParserTest {

    @Test
    fun `parses relative minute reminder and label`() {
        val fixedNow = 1_700_000_000_000L
        val parsed = ReminderIntentParser.parse("Remind me in 15 minutes to drink water", fixedNow)
        assertTrue(parsed.isReminderIntent)
        assertEquals("Reminder", parsed.category)
        assertEquals(fixedNow + 15 * 60_000L, parsed.triggerAtMillis)
        assertTrue(parsed.title.contains("Drink water", ignoreCase = true))
        assertFalse(parsed.missingTime)
    }

    @Test
    fun `parses English alarm clock time`() {
        val cal = Calendar.getInstance().apply {
            set(2026, Calendar.JUNE, 10, 6, 0, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val parsed = ReminderIntentParser.parse("Set an alarm for 7:30 AM", cal.timeInMillis)
        assertTrue(parsed.isReminderIntent)
        assertEquals("Alarm", parsed.category)
        assertNotNull(parsed.triggerAtMillis)

        val resultCal = Calendar.getInstance().apply { timeInMillis = parsed.triggerAtMillis!! }
        assertEquals(7, resultCal.get(Calendar.HOUR_OF_DAY))
        assertEquals(30, resultCal.get(Calendar.MINUTE))
        assertEquals(Calendar.JUNE, resultCal.get(Calendar.MONTH))
        assertEquals(10, resultCal.get(Calendar.DAY_OF_MONTH))
    }

    @Test
    fun `parses Roman Urdu tomorrow morning alarm`() {
        val cal = Calendar.getInstance().apply {
            set(2026, Calendar.JUNE, 10, 14, 0, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val parsed = ReminderIntentParser.parse("Kal subah 6 baje alarm laga do", cal.timeInMillis)
        assertTrue(parsed.isReminderIntent)
        assertEquals("Alarm", parsed.category)
        assertNotNull(parsed.triggerAtMillis)

        val resultCal = Calendar.getInstance().apply { timeInMillis = parsed.triggerAtMillis!! }
        assertEquals(11, resultCal.get(Calendar.DAY_OF_MONTH))
        assertEquals(6, resultCal.get(Calendar.HOUR_OF_DAY))
        assertEquals(0, resultCal.get(Calendar.MINUTE))
    }

    @Test
    fun `parses Roman Urdu evening alarm with raat cue`() {
        val cal = Calendar.getInstance().apply {
            set(2026, Calendar.JUNE, 10, 12, 0, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val parsed = ReminderIntentParser.parse("Raat 9 baje alarm laga do", cal.timeInMillis)
        assertTrue(parsed.isReminderIntent)
        assertNotNull(parsed.triggerAtMillis)

        val resultCal = Calendar.getInstance().apply { timeInMillis = parsed.triggerAtMillis!! }
        assertEquals(21, resultCal.get(Calendar.HOUR_OF_DAY))
    }

    @Test
    fun `flags missing time when user omits time`() {
        val parsed = ReminderIntentParser.parse("Urfi set an alarm please")
        assertTrue(parsed.isReminderIntent)
        assertNull(parsed.triggerAtMillis)
        assertTrue(parsed.missingTime)
    }

    @Test
    fun `ignores non-reminder conversation`() {
        val parsed = ReminderIntentParser.parse("Aaj mausam kaisa hai?")
        assertFalse(parsed.isReminderIntent)
    }
}
