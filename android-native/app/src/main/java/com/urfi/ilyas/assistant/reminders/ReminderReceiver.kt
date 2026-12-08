package com.urfi.ilyas.assistant.reminders

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import com.urfi.ilyas.assistant.MainActivity
import com.urfi.ilyas.assistant.R
import com.urfi.ilyas.assistant.data.local.UrfiDatabase
import com.urfi.ilyas.assistant.data.local.entity.ReminderEntity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val reminderId = intent.getLongExtra(ReminderScheduler.EXTRA_REMINDER_ID, -1L)
        val title = intent.getStringExtra(ReminderScheduler.EXTRA_REMINDER_TITLE) ?: "URFI Reminder"
        val triggerAt = intent.getLongExtra(ReminderScheduler.EXTRA_TRIGGER_AT, System.currentTimeMillis())

        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        when (intent.action) {
            ReminderScheduler.ACTION_DISMISS -> {
                if (reminderId > 0) {
                    notificationManager.cancel(reminderId.toInt())
                    val pendingResult = goAsync()
                    CoroutineScope(Dispatchers.IO).launch {
                        try {
                            UrfiDatabase.getInstance(context).reminderDao().markTriggered(reminderId)
                        } finally {
                            pendingResult.finish()
                        }
                    }
                }
                return
            }

            ReminderScheduler.ACTION_SNOOZE -> {
                if (reminderId > 0) {
                    notificationManager.cancel(reminderId.toInt())
                    val snoozedTime = System.currentTimeMillis() + 5 * 60_000L
                    val pendingResult = goAsync()
                    CoroutineScope(Dispatchers.IO).launch {
                        try {
                            val dao = UrfiDatabase.getInstance(context).reminderDao()
                            val snoozedId = dao.insertReminder(
                                ReminderEntity(
                                    title = "$title (Snooze)",
                                    triggerAtMillis = snoozedTime,
                                    isEnabled = true,
                                    isTriggered = false,
                                    category = "Alarm"
                                )
                            )
                            val saved = dao.getReminderById(snoozedId)
                            if (saved != null) {
                                ReminderScheduler.schedule(context, saved)
                            }
                        } finally {
                            pendingResult.finish()
                        }
                    }
                }
                return
            }
        }

        ReminderScheduler.ensureNotificationChannel(context)

        val openAppIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val contentPendingIntent = PendingIntent.getActivity(
            context,
            reminderId.toInt(),
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val snoozeIntent = Intent(context, ReminderReceiver::class.java).apply {
            action = ReminderScheduler.ACTION_SNOOZE
            putExtra(ReminderScheduler.EXTRA_REMINDER_ID, reminderId)
            putExtra(ReminderScheduler.EXTRA_REMINDER_TITLE, title)
        }
        val snoozePendingIntent = PendingIntent.getBroadcast(
            context,
            (reminderId + 100_000L).toInt(),
            snoozeIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val dismissIntent = Intent(context, ReminderReceiver::class.java).apply {
            action = ReminderScheduler.ACTION_DISMISS
            putExtra(ReminderScheduler.EXTRA_REMINDER_ID, reminderId)
        }
        val dismissPendingIntent = PendingIntent.getBroadcast(
            context,
            (reminderId + 200_000L).toInt(),
            dismissIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(context, ReminderScheduler.CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle("URFI ILYAS Alert")
            .setContentText(title)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setAutoCancel(true)
            .setContentIntent(contentPendingIntent)
            .addAction(0, "Snooze 5m", snoozePendingIntent)
            .addAction(0, "Dismiss", dismissPendingIntent)
            .build()

        notificationManager.notify(reminderId.toInt().coerceAtLeast(1), notification)

        ReminderAlertBus.emit(
            RingingReminderEvent(
                id = reminderId,
                title = title,
                triggerAtMillis = triggerAt
            )
        )

        if (reminderId > 0) {
            val pendingResult = goAsync()
            CoroutineScope(Dispatchers.IO).launch {
                try {
                    UrfiDatabase.getInstance(context).reminderDao().markTriggered(reminderId)
                } finally {
                    pendingResult.finish()
                }
            }
        }
    }
}
