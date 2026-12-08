package com.urfi.ilyas.assistant

import android.app.Application
import com.urfi.ilyas.assistant.reminders.ReminderScheduler

class UrfiIlyasApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        ReminderScheduler.ensureNotificationChannel(this)
    }
}
