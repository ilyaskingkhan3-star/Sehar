package com.urfi.ilyas.assistant.reminders

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.urfi.ilyas.assistant.data.local.UrfiDatabase
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class BootRescheduleReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val upcoming = UrfiDatabase.getInstance(context)
                    .reminderDao()
                    .getUpcomingEnabledReminders()
                val now = System.currentTimeMillis()
                upcoming.filter { it.triggerAtMillis > now }.forEach { reminder ->
                    ReminderScheduler.schedule(context, reminder)
                }
            } finally {
                pendingResult.finish()
            }
        }
    }
}
