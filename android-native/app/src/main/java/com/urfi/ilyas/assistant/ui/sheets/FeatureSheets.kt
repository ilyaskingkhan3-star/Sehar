package com.urfi.ilyas.assistant.ui.sheets

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Alarm
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Psychology
import androidx.compose.material.icons.filled.RecordVoiceOver
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.urfi.ilyas.assistant.data.local.entity.ConversationEntity
import com.urfi.ilyas.assistant.data.local.entity.MemoryEntity
import com.urfi.ilyas.assistant.data.local.entity.ReminderEntity
import com.urfi.ilyas.assistant.data.model.AssistantLanguage
import com.urfi.ilyas.assistant.data.model.UrfiFemaleVoices
import com.urfi.ilyas.assistant.data.model.UrfiMood
import com.urfi.ilyas.assistant.data.model.UrfiThemeId
import com.urfi.ilyas.assistant.data.preferences.UserPreferences
import com.urfi.ilyas.assistant.ui.theme.LocalUrfiPalette
import com.urfi.ilyas.assistant.ui.theme.resolveUrfiPalette
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ThemePickerSheet(
    currentTheme: UrfiThemeId,
    onSelectTheme: (UrfiThemeId) -> Unit,
    onDismiss: () -> Unit
) {
    val palette = LocalUrfiPalette.current
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = palette.surface,
        contentColor = palette.textPrimary
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp)
        ) {
            Text(
                text = "Visual Personality & Themes",
                style = MaterialTheme.typography.titleMedium,
                color = palette.primary
            )
            Text(
                text = "Say: \"Urfi, switch to Sunset Gold theme\" or tap below",
                style = MaterialTheme.typography.labelSmall,
                color = palette.textSecondary,
                modifier = Modifier.padding(top = 4.dp, bottom = 12.dp)
            )
            LazyColumn(
                modifier = Modifier.heightIn(max = 460.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                items(UrfiThemeId.entries) { theme ->
                    val preview = resolveUrfiPalette(theme, UrfiMood.FOCUSED)
                    val selected = theme == currentTheme
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = if (selected) palette.primary.copy(alpha = 0.14f) else palette.background.copy(alpha = 0.65f),
                        border = BorderStroke(
                            width = if (selected) 1.5.dp else 1.dp,
                            color = if (selected) palette.primary else palette.border
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                onSelectTheme(theme)
                                onDismiss()
                            }
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(28.dp)
                                    .clip(CircleShape)
                                    .background(preview.primary)
                                    .border(2.dp, preview.accent, CircleShape)
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = theme.displayName,
                                    fontWeight = FontWeight.SemiBold,
                                    color = palette.textPrimary
                                )
                                Text(
                                    text = "${theme.subtitle} · ${theme.badge}",
                                    fontSize = 12.sp,
                                    color = palette.textSecondary
                                )
                            }
                            if (selected) {
                                Icon(
                                    imageVector = Icons.Default.Check,
                                    contentDescription = "Selected",
                                    tint = palette.primary
                                )
                            }
                        }
                    }
                }
            }
            Spacer(modifier = Modifier.height(20.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HistorySheet(
    conversations: List<ConversationEntity>,
    activeConversationId: Long,
    onSelectConversation: (Long) -> Unit,
    onNewConversation: () -> Unit,
    onDeleteConversation: (Long) -> Unit,
    onClearAll: () -> Unit,
    onDismiss: () -> Unit
) {
    val palette = LocalUrfiPalette.current
    var search by remember { mutableStateOf("") }
    var confirmClear by remember { mutableStateOf(false) }

    val filtered = remember(conversations, search) {
        if (search.isBlank()) conversations
        else conversations.filter { it.title.contains(search, ignoreCase = true) }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = palette.surface,
        contentColor = palette.textPrimary
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Conversation History",
                    style = MaterialTheme.typography.titleMedium,
                    color = palette.primary
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = {
                        onNewConversation()
                        onDismiss()
                    }) {
                        Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("New")
                    }
                    if (conversations.isNotEmpty()) {
                        TextButton(onClick = { confirmClear = true }) {
                            Text("Clear", color = MaterialTheme.colorScheme.error)
                        }
                    }
                }
            }

            OutlinedTextField(
                value = search,
                onValueChange = { search = it },
                placeholder = { Text("Search conversations...") },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                singleLine = true,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 10.dp)
            )

            if (filtered.isEmpty()) {
                Text(
                    text = "No conversations found yet.",
                    color = palette.textSecondary,
                    modifier = Modifier.padding(vertical = 24.dp)
                )
            } else {
                LazyColumn(
                    modifier = Modifier.heightIn(max = 400.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(filtered, key = { it.id }) { conv ->
                        val isActive = conv.id == activeConversationId
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = if (isActive) palette.primary.copy(alpha = 0.14f) else palette.background.copy(alpha = 0.6f),
                            border = BorderStroke(1.dp, if (isActive) palette.primary else palette.border),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    onSelectConversation(conv.id)
                                    onDismiss()
                                }
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = conv.title,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        fontWeight = FontWeight.Medium,
                                        color = palette.textPrimary
                                    )
                                    Text(
                                        text = SimpleDateFormat("MMM d, h:mm a", Locale.getDefault()).format(Date(conv.updatedAt)),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = palette.textSecondary
                                    )
                                }
                                IconButton(onClick = { onDeleteConversation(conv.id) }) {
                                    Icon(
                                        Icons.Default.Delete,
                                        contentDescription = "Delete conversation",
                                        tint = palette.textSecondary
                                    )
                                }
                            }
                        }
                    }
                }
            }
            Spacer(modifier = Modifier.height(20.dp))
        }
    }

    if (confirmClear) {
        AlertDialog(
            onDismissRequest = { confirmClear = false },
            title = { Text("Clear all history?") },
            text = { Text("This deletes all saved chat sessions from your device.") },
            confirmButton = {
                Button(onClick = {
                    confirmClear = false
                    onClearAll()
                }) { Text("Clear All") }
            },
            dismissButton = {
                TextButton(onClick = { confirmClear = false }) { Text("Cancel") }
            }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MemorySheet(
    memories: List<MemoryEntity>,
    onAddMemory: (category: String, fact: String) -> Unit,
    onDeleteMemory: (Long) -> Unit,
    onClearAll: () -> Unit,
    onDismiss: () -> Unit
) {
    val palette = LocalUrfiPalette.current
    var newFact by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf("Personal") }
    var confirmClear by remember { mutableStateOf(false) }
    val categories = listOf("Personal", "Preference", "Routine", "Work")

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = palette.surface,
        contentColor = palette.textPrimary
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Psychology, contentDescription = null, tint = palette.primary)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Personal Memory",
                        style = MaterialTheme.typography.titleMedium,
                        color = palette.primary
                    )
                }
                if (memories.isNotEmpty()) {
                    TextButton(onClick = { confirmClear = true }) {
                        Text("Clear All", color = MaterialTheme.colorScheme.error)
                    }
                }
            }
            Text(
                text = "Urfi remembers these facts across chats, or say \"Remember that...\"",
                style = MaterialTheme.typography.labelSmall,
                color = palette.textSecondary,
                modifier = Modifier.padding(top = 4.dp, bottom = 10.dp)
            )

            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.padding(bottom = 8.dp)
            ) {
                categories.forEach { cat ->
                    FilterChip(
                        selected = selectedCategory == cat,
                        onClick = { selectedCategory = cat },
                        label = { Text(cat, fontSize = 11.sp) }
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = newFact,
                    onValueChange = { newFact = it },
                    placeholder = { Text("Add something Urfi should remember...") },
                    singleLine = true,
                    modifier = Modifier.weight(1f)
                )
                Button(
                    onClick = {
                        if (newFact.isNotBlank()) {
                            onAddMemory(selectedCategory, newFact)
                            newFact = ""
                        }
                    },
                    enabled = newFact.isNotBlank(),
                    colors = ButtonDefaults.buttonColors(containerColor = palette.primary)
                ) {
                    Text("Save")
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            if (memories.isEmpty()) {
                Text(
                    text = "No personal memories saved yet.",
                    color = palette.textSecondary,
                    modifier = Modifier.padding(vertical = 20.dp)
                )
            } else {
                LazyColumn(
                    modifier = Modifier.heightIn(max = 360.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(memories, key = { it.id }) { mem ->
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = palette.background.copy(alpha = 0.6f),
                            border = BorderStroke(1.dp, palette.border),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = mem.category,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = palette.primary
                                    )
                                    Text(
                                        text = mem.fact,
                                        color = palette.textPrimary,
                                        fontSize = 14.sp
                                    )
                                }
                                IconButton(onClick = { onDeleteMemory(mem.id) }) {
                                    Icon(
                                        Icons.Default.Delete,
                                        contentDescription = "Delete memory",
                                        tint = palette.textSecondary
                                    )
                                }
                            }
                        }
                    }
                }
            }
            Spacer(modifier = Modifier.height(20.dp))
        }
    }

    if (confirmClear) {
        AlertDialog(
            onDismissRequest = { confirmClear = false },
            title = { Text("Clear all memories?") },
            text = { Text("Urfi will forget all stored personal facts and preferences.") },
            confirmButton = {
                Button(onClick = {
                    confirmClear = false
                    onClearAll()
                }) { Text("Clear All") }
            },
            dismissButton = {
                TextButton(onClick = { confirmClear = false }) { Text("Cancel") }
            }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RemindersSheet(
    reminders: List<ReminderEntity>,
    onAddReminder: (title: String, triggerAtMillis: Long, category: String) -> Unit,
    onToggleReminder: (ReminderEntity) -> Unit,
    onDeleteReminder: (Long) -> Unit,
    onDismiss: () -> Unit
) {
    val palette = LocalUrfiPalette.current
    var title by remember { mutableStateOf("") }
    var minutesDelay by remember { mutableIntStateOf(15) }
    val presetMinutes = listOf(5, 15, 30, 60)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = palette.surface,
        contentColor = palette.textPrimary
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.Alarm, contentDescription = null, tint = palette.primary)
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = "Reminders & Alarms",
                    style = MaterialTheme.typography.titleMedium,
                    color = palette.primary
                )
            }
            Text(
                text = "Say \"Set an alarm for 7:30 AM\" or \"Remind me in 15 minutes\"",
                style = MaterialTheme.typography.labelSmall,
                color = palette.textSecondary,
                modifier = Modifier.padding(top = 4.dp, bottom = 10.dp)
            )

            OutlinedTextField(
                value = title,
                onValueChange = { title = it },
                placeholder = { Text("Reminder title (e.g. Take medicine)") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(8.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                presetMinutes.forEach { mins ->
                    FilterChip(
                        selected = minutesDelay == mins,
                        onClick = { minutesDelay = mins },
                        label = { Text("+${mins}m", fontSize = 11.sp) }
                    )
                }
                Spacer(modifier = Modifier.weight(1f))
                Button(
                    onClick = {
                        onAddReminder(
                            title.ifBlank { "Reminder" },
                            System.currentTimeMillis() + minutesDelay * 60_000L,
                            "Reminder"
                        )
                        title = ""
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = palette.primary)
                ) {
                    Text("Add")
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            if (reminders.isEmpty()) {
                Text(
                    text = "No scheduled reminders yet.",
                    color = palette.textSecondary,
                    modifier = Modifier.padding(vertical = 20.dp)
                )
            } else {
                LazyColumn(
                    modifier = Modifier.heightIn(max = 360.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(reminders, key = { it.id }) { item ->
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = palette.background.copy(alpha = 0.6f),
                            border = BorderStroke(1.dp, palette.border),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = item.title,
                                        fontWeight = FontWeight.Medium,
                                        color = palette.textPrimary
                                    )
                                    Text(
                                        text = "${item.category} · ${SimpleDateFormat("MMM d, h:mm a", Locale.getDefault()).format(Date(item.triggerAtMillis))}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (item.isTriggered) palette.textSecondary else palette.primary
                                    )
                                }
                                Switch(
                                    checked = item.isEnabled && !item.isTriggered,
                                    onCheckedChange = { onToggleReminder(item) }
                                )
                                IconButton(onClick = { onDeleteReminder(item.id) }) {
                                    Icon(
                                        Icons.Default.Delete,
                                        contentDescription = "Delete reminder",
                                        tint = palette.textSecondary
                                    )
                                }
                            }
                        }
                    }
                }
            }
            Spacer(modifier = Modifier.height(20.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsSheet(
    preferences: UserPreferences,
    serverReachable: Boolean?,
    onSetUserName: (String) -> Unit,
    onSetLanguage: (AssistantLanguage) -> Unit,
    onSetVoiceName: (String) -> Unit,
    onSetAutoSpeak: (Boolean) -> Unit,
    onSetVoicePitch: (Float) -> Unit,
    onSetSpeechRate: (Float) -> Unit,
    onSetThinkingMode: (Boolean) -> Unit,
    onSetUseWebSearch: (Boolean) -> Unit,
    onSetServerUrl: (String) -> Unit,
    onTestServer: () -> Unit,
    onDismiss: () -> Unit
) {
    val palette = LocalUrfiPalette.current
    var nameInput by remember(preferences.userName) { mutableStateOf(preferences.userName) }
    var serverInput by remember(preferences.serverBaseUrl) { mutableStateOf(preferences.serverBaseUrl) }
    var pitchVal by remember(preferences.voicePitch) { mutableFloatStateOf(preferences.voicePitch) }
    var rateVal by remember(preferences.speechRate) { mutableFloatStateOf(preferences.speechRate) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = palette.surface,
        contentColor = palette.textPrimary
    ) {
        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 560.dp)
                .padding(horizontal = 20.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Text(
                    text = "URFI ILYAS Settings",
                    style = MaterialTheme.typography.titleMedium,
                    color = palette.primary
                )
            }

            item {
                OutlinedTextField(
                    value = nameInput,
                    onValueChange = {
                        nameInput = it
                        onSetUserName(it)
                    },
                    label = { Text("Your Name / Nickname") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }

            item {
                Text("Primary Language", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                Spacer(modifier = Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AssistantLanguage.entries.forEach { lang ->
                        FilterChip(
                            selected = preferences.language == lang,
                            onClick = { onSetLanguage(lang) },
                            label = { Text(lang.label) }
                        )
                    }
                }
            }

            item {
                HorizontalDivider(color = palette.border)
                Spacer(modifier = Modifier.height(6.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.RecordVoiceOver, contentDescription = null, tint = palette.primary)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Natural Female Voice", fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                }
                Spacer(modifier = Modifier.height(6.dp))
                UrfiFemaleVoices.available.forEach { voice ->
                    val selected = preferences.voiceName == voice.id
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = if (selected) palette.primary.copy(alpha = 0.14f) else palette.background.copy(alpha = 0.5f),
                        border = BorderStroke(1.dp, if (selected) palette.primary else palette.border),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 3.dp)
                            .clickable { onSetVoiceName(voice.id) }
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("${voice.title} · ${voice.tone}", fontWeight = FontWeight.Medium, fontSize = 13.sp)
                                Text(voice.description, fontSize = 11.sp, color = palette.textSecondary)
                            }
                            if (selected) {
                                Icon(Icons.Default.Check, contentDescription = null, tint = palette.primary)
                            }
                        }
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Auto-Speak Replies (Female Voice)", fontSize = 14.sp)
                    Switch(checked = preferences.autoSpeak, onCheckedChange = onSetAutoSpeak)
                }
                Text("Offline Pitch (${String.format(Locale.US, "%.2f", pitchVal)}x)", fontSize = 12.sp, color = palette.textSecondary)
                Slider(
                    value = pitchVal,
                    onValueChange = { pitchVal = it },
                    onValueChangeFinished = { onSetVoicePitch(pitchVal) },
                    valueRange = 0.75f..1.3f
                )
                Text("Offline Speed (${String.format(Locale.US, "%.2f", rateVal)}x)", fontSize = 12.sp, color = palette.textSecondary)
                Slider(
                    value = rateVal,
                    onValueChange = { rateVal = it },
                    onValueChangeFinished = { onSetSpeechRate(rateVal) },
                    valueRange = 0.75f..1.3f
                )
            }

            item {
                HorizontalDivider(color = palette.border)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Deep Thinking Mode", fontSize = 14.sp)
                    Switch(checked = preferences.isThinkingMode, onCheckedChange = onSetThinkingMode)
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Web Search Grounding", fontSize = 14.sp)
                    Switch(checked = preferences.useWebSearch, onCheckedChange = onSetUseWebSearch)
                }
            }

            item {
                HorizontalDivider(color = palette.border)
                Spacer(modifier = Modifier.height(6.dp))
                Text("Backend Server URL (HTTPS)", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                OutlinedTextField(
                    value = serverInput,
                    onValueChange = { serverInput = it },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 6.dp)
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = when (serverReachable) {
                            true -> "Server Connected"
                            false -> "Offline / Check URL"
                            null -> "Checking..."
                        },
                        style = MaterialTheme.typography.labelSmall,
                        color = if (serverReachable == true) palette.primary else palette.textSecondary
                    )
                    Button(
                        onClick = {
                            onSetServerUrl(serverInput)
                            onTestServer()
                        }
                    ) {
                        Text("Save & Test")
                    }
                }
                Spacer(modifier = Modifier.height(18.dp))
            }
        }
    }
}
