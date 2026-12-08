package com.urfi.ilyas.assistant.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import com.urfi.ilyas.assistant.data.local.dao.ConversationDao
import com.urfi.ilyas.assistant.data.local.dao.MemoryDao
import com.urfi.ilyas.assistant.data.local.dao.ReminderDao
import com.urfi.ilyas.assistant.data.local.entity.ConversationEntity
import com.urfi.ilyas.assistant.data.local.entity.MemoryEntity
import com.urfi.ilyas.assistant.data.local.entity.MessageEntity
import com.urfi.ilyas.assistant.data.local.entity.ReminderEntity

@Database(
    entities = [
        ConversationEntity::class,
        MessageEntity::class,
        MemoryEntity::class,
        ReminderEntity::class
    ],
    version = 1,
    exportSchema = true
)
abstract class UrfiDatabase : RoomDatabase() {
    abstract fun conversationDao(): ConversationDao
    abstract fun memoryDao(): MemoryDao
    abstract fun reminderDao(): ReminderDao

    companion object {
        @Volatile
        private var INSTANCE: UrfiDatabase? = null

        fun getInstance(context: Context): UrfiDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    UrfiDatabase::class.java,
                    "urfi_ilyas_assistant.db"
                ).build().also { INSTANCE = it }
            }
        }
    }
}
