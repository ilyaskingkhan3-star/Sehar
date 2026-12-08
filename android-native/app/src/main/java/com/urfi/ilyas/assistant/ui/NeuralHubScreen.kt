package com.urfi.ilyas.assistant.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Alarm
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.Psychology
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.urfi.ilyas.assistant.data.model.OrbState
import com.urfi.ilyas.assistant.ui.components.NeuralCoreOrb
import com.urfi.ilyas.assistant.ui.sheets.HistorySheet
import com.urfi.ilyas.assistant.ui.sheets.MemorySheet
import com.urfi.ilyas.assistant.ui.sheets.RemindersSheet
import com.urfi.ilyas.assistant.ui.sheets.SettingsSheet
import com.urfi.ilyas.assistant.ui.sheets.ThemePickerSheet
import com.urfi.ilyas.assistant.ui.theme.LocalUrfiPalette

@Composable
fun NeuralHubScreen(
    state: AssistantUiState,
    viewModel: AssistantViewModel,
    onRequestMicPermissionThen: (() -> Unit) -> Unit
) {
    val palette = LocalUrfiPalette.current
    var textInput by remember { mutableStateOf("") }
    var showThemes by remember { mutableStateOf(false) }
    var showHistory by remember { mutableStateOf(false) }
    var showMemory by remember { mutableStateOf(false) }
    var showReminders by remember { mutableStateOf(false) }
    var showSettings by remember { mutableStateOf(false) }

    val listState = rememberLazyListState()
    val upcomingCount = state.reminders.count { it.isEnabled && !it.isTriggered }

    LaunchedEffect(state.messages.size, state.streamingOutput) {
        val total = state.messages.size + if (state.streamingOutput.isNotEmpty()) 1 else 0
        if (total > 0) {
            listState.animateScrollToItem(total - 1)
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        palette.background,
                        palette.surface.copy(alpha = 0.72f),
                        palette.background
                    )
                )
            )
            .statusBarsPadding()
            .navigationBarsPadding()
            .imePadding()
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Compact Header Bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = "URFI",
                            style = MaterialTheme.typography.headlineSmall,
                            color = palette.textPrimary
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = state.preferences.userName,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.primary
                        )
                    }
                    Text(
                        text = "${state.preferences.themeId.displayName} · ${state.mood.romanLabel}",
                        style = MaterialTheme.typography.labelSmall,
                        color = palette.textSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(
                        onClick = { showThemes = true },
                        modifier = Modifier.size(44.dp)
                    ) {
                        Icon(Icons.Default.Palette, contentDescription = "Themes", tint = palette.primary)
                    }
                    IconButton(
                        onClick = { showReminders = true },
                        modifier = Modifier.size(44.dp)
                    ) {
                        BadgedBox(
                            badge = {
                                if (upcomingCount > 0) {
                                    Badge(containerColor = palette.primary) {
                                        Text("$upcomingCount", fontSize = 10.sp)
                                    }
                                }
                            }
                        ) {
                            Icon(Icons.Default.Alarm, contentDescription = "Reminders", tint = palette.textPrimary)
                        }
                    }
                    IconButton(
                        onClick = { showMemory = true },
                        modifier = Modifier.size(44.dp)
                    ) {
                        Icon(Icons.Default.Psychology, contentDescription = "Personal Memory", tint = palette.textPrimary)
                    }
                    IconButton(
                        onClick = { showHistory = true },
                        modifier = Modifier.size(44.dp)
                    ) {
                        Icon(Icons.Default.History, contentDescription = "Conversation History", tint = palette.textPrimary)
                    }
                    IconButton(
                        onClick = { showSettings = true },
                        modifier = Modifier.size(44.dp)
                    ) {
                        Icon(Icons.Default.Settings, contentDescription = "Settings", tint = palette.textPrimary)
                    }
                }
            }

            // Center Futuristic Neural Orb Hub
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 4.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                NeuralCoreOrb(
                    orbState = state.orbState,
                    audioLevel = state.audioLevel,
                    mood = state.mood,
                    onTap = {
                        onRequestMicPermissionThen { viewModel.toggleLiveVoice() }
                    },
                    size = 168.dp
                )
                Text(
                    text = when (state.orbState) {
                        OrbState.LISTENING -> if (state.isLiveConnected) "Listening live..." else "Listening for Urfi..."
                        OrbState.THINKING -> "Urfi is thinking..."
                        OrbState.SPEAKING -> "Speaking (${state.preferences.voiceName})..."
                        OrbState.IDLE -> "Tap orb to talk or type below"
                    },
                    style = MaterialTheme.typography.labelSmall,
                    color = palette.primary
                )

                if (state.liveInputTranscript.isNotBlank()) {
                    Text(
                        text = "\"${state.liveInputTranscript}\"",
                        color = palette.textSecondary,
                        fontSize = 12.sp,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(horizontal = 24.dp, vertical = 4.dp)
                    )
                }
            }

            // Conversation Feed
            LazyColumn(
                state = listState,
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (state.messages.isEmpty() && state.streamingOutput.isBlank()) {
                    item {
                        Surface(
                            shape = RoundedCornerShape(18.dp),
                            color = palette.glassSurface,
                            border = BorderStroke(1.dp, palette.border),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Text(
                                    text = "Assalam-o-Alaikum ${state.preferences.userName}!",
                                    fontWeight = FontWeight.SemiBold,
                                    color = palette.primary
                                )
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = "Main URFI ILYAS hoon. Aap Roman Urdu ya English mein baat kar sakte hain—chahein sawal poochein, reminder lagayein, memory save karein, ya voice se theme badlein.",
                                    color = palette.textSecondary,
                                    fontSize = 13.sp,
                                    lineHeight = 19.sp
                                )
                            }
                        }
                    }
                }

                items(state.messages, key = { it.id }) { msg ->
                    val isUser = msg.role == "user"
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = if (isUser) Arrangement.End else Arrangement.Start
                    ) {
                        Surface(
                            shape = RoundedCornerShape(
                                topStart = 18.dp,
                                topEnd = 18.dp,
                                bottomStart = if (isUser) 18.dp else 4.dp,
                                bottomEnd = if (isUser) 4.dp else 18.dp
                            ),
                            color = if (isUser) palette.primary.copy(alpha = 0.16f) else palette.glassSurface,
                            border = BorderStroke(1.dp, palette.border),
                            modifier = Modifier.widthIn(max = 310.dp)
                        ) {
                            Column(modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)) {
                                Text(
                                    text = msg.text,
                                    color = palette.textPrimary,
                                    fontSize = 14.sp,
                                    lineHeight = 20.sp
                                )
                                if (!isUser) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(top = 4.dp),
                                        horizontalArrangement = Arrangement.End
                                    ) {
                                        IconButton(
                                            onClick = { viewModel.replayAssistantVoice(msg.text) },
                                            modifier = Modifier.size(32.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Default.VolumeUp,
                                                contentDescription = "Speak reply",
                                                tint = palette.primary,
                                                modifier = Modifier.size(16.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                if (state.streamingOutput.isNotBlank()) {
                    item {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Start) {
                            Surface(
                                shape = RoundedCornerShape(18.dp),
                                color = palette.glassSurface,
                                border = BorderStroke(1.dp, palette.primary),
                                modifier = Modifier.widthIn(max = 310.dp)
                            ) {
                                Text(
                                    text = state.streamingOutput,
                                    color = palette.textPrimary,
                                    fontSize = 14.sp,
                                    lineHeight = 20.sp,
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                                )
                            }
                        }
                    }
                }
            }

            // Error Recovery Banner
            AnimatedVisibility(visible = state.errorMessage != null, enter = fadeIn(), exit = fadeOut()) {
                state.errorMessage?.let { err ->
                    Surface(
                        color = MaterialTheme.colorScheme.errorContainer,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 4.dp)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = err,
                                color = MaterialTheme.colorScheme.onErrorContainer,
                                fontSize = 12.sp,
                                modifier = Modifier.weight(1f)
                            )
                            IconButton(onClick = { viewModel.clearError() }, modifier = Modifier.size(32.dp)) {
                                Icon(Icons.Default.Close, contentDescription = "Dismiss")
                            }
                        }
                    }
                }
            }

            // Bottom Thumb-Zone Command Bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(palette.surface.copy(alpha = 0.85f))
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = textInput,
                    onValueChange = { textInput = it },
                    placeholder = {
                        Text(
                            text = "Listen for Urfi...",
                            color = palette.textSecondary,
                            fontSize = 14.sp
                        )
                    },
                    singleLine = true,
                    shape = RoundedCornerShape(28.dp),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                    keyboardActions = KeyboardActions(
                        onSend = {
                            if (textInput.isNotBlank()) {
                                viewModel.submitUserText(textInput)
                                textInput = ""
                            }
                        }
                    ),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = palette.primary,
                        unfocusedBorderColor = palette.border,
                        focusedTextColor = palette.textPrimary,
                        unfocusedTextColor = palette.textPrimary,
                        focusedContainerColor = palette.background.copy(alpha = 0.7f),
                        unfocusedContainerColor = palette.background.copy(alpha = 0.7f)
                    ),
                    trailingIcon = {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(
                                onClick = {
                                    onRequestMicPermissionThen { viewModel.startQuickVoiceDictation() }
                                },
                                modifier = Modifier.size(44.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Mic,
                                    contentDescription = "Listen for Urfi",
                                    tint = if (state.isDictating) MaterialTheme.colorScheme.error else palette.primary
                                )
                            }
                            if (textInput.isNotBlank()) {
                                IconButton(
                                    onClick = {
                                        viewModel.submitUserText(textInput)
                                        textInput = ""
                                    },
                                    enabled = !state.isGenerating,
                                    modifier = Modifier.size(44.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Filled.Send,
                                        contentDescription = "Send",
                                        tint = palette.primary
                                    )
                                }
                            }
                        }
                    },
                    modifier = Modifier.weight(1f)
                )

                // Primary Live Voice Session Button
                Surface(
                    shape = CircleShape,
                    color = if (state.isLiveConnected) MaterialTheme.colorScheme.error else palette.primary,
                    shadowElevation = 6.dp,
                    modifier = Modifier
                        .size(54.dp)
                        .clip(CircleShape)
                ) {
                    IconButton(
                        onClick = {
                            if (state.isSpeaking && !state.isLiveConnected) {
                                viewModel.stopSpeaking()
                            } else {
                                onRequestMicPermissionThen { viewModel.toggleLiveVoice() }
                            }
                        },
                        modifier = Modifier.fillMaxSize()
                    ) {
                        Icon(
                            imageVector = if (state.isLiveConnected || state.isSpeaking) Icons.Default.Stop else Icons.Default.Mic,
                            contentDescription = "Live Voice Assistant",
                            tint = if (state.isLiveConnected) palette.textPrimary else palette.background
                        )
                    }
                }
            }
        }

        // Floating Confirmation Toast
        AnimatedVisibility(
            visible = state.toastMessage != null,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.TopCenter)
                .padding(top = 68.dp)
        ) {
            state.toastMessage?.let { toast ->
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = palette.surface.copy(alpha = 0.96f),
                    border = BorderStroke(1.dp, palette.primary),
                    shadowElevation = 8.dp
                ) {
                    Text(
                        text = toast,
                        color = palette.textPrimary,
                        style = MaterialTheme.typography.labelSmall,
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp)
                    )
                }
            }
        }
    }

    if (showThemes) {
        ThemePickerSheet(
            currentTheme = state.preferences.themeId,
            onSelectTheme = { viewModel.selectTheme(it, showToast = true) },
            onDismiss = { showThemes = false }
        )
    }

    if (showHistory) {
        HistorySheet(
            conversations = state.conversations,
            activeConversationId = state.activeConversationId,
            onSelectConversation = { viewModel.switchConversation(it) },
            onNewConversation = { viewModel.createNewConversation() },
            onDeleteConversation = { viewModel.deleteConversation(it) },
            onClearAll = { viewModel.clearAllHistory() },
            onDismiss = { showHistory = false }
        )
    }

    if (showMemory) {
        MemorySheet(
            memories = state.memories,
            onAddMemory = { cat, fact -> viewModel.addMemory(cat, fact) },
            onDeleteMemory = { viewModel.deleteMemory(it) },
            onClearAll = { viewModel.clearAllMemories() },
            onDismiss = { showMemory = false }
        )
    }

    if (showReminders) {
        RemindersSheet(
            reminders = state.reminders,
            onAddReminder = { title, ts, cat -> viewModel.addManualReminder(title, ts, cat) },
            onToggleReminder = { viewModel.toggleReminder(it) },
            onDeleteReminder = { viewModel.deleteReminder(it) },
            onDismiss = { showReminders = false }
        )
    }

    if (showSettings) {
        SettingsSheet(
            preferences = state.preferences,
            serverReachable = state.serverReachable,
            onSetUserName = { viewModel.setUserName(it) },
            onSetLanguage = { viewModel.setLanguage(it) },
            onSetVoiceName = { viewModel.setVoiceName(it) },
            onSetAutoSpeak = { viewModel.setAutoSpeak(it) },
            onSetVoicePitch = { viewModel.setVoicePitch(it) },
            onSetSpeechRate = { viewModel.setSpeechRate(it) },
            onSetThinkingMode = { viewModel.setThinkingMode(it) },
            onSetUseWebSearch = { viewModel.setUseWebSearch(it) },
            onSetServerUrl = { viewModel.setServerBaseUrl(it) },
            onTestServer = { viewModel.testBackendConnection() },
            onDismiss = { showSettings = false }
        )
    }

    state.ringingReminder?.let { alert ->
        AlertDialog(
            onDismissRequest = { viewModel.dismissRingingReminder() },
            icon = {
                Icon(
                    imageVector = Icons.Default.NotificationsActive,
                    contentDescription = null,
                    tint = palette.primary
                )
            },
            title = { Text("URFI Reminder Alert") },
            text = { Text(alert.title) },
            confirmButton = {
                Button(
                    onClick = { viewModel.dismissRingingReminder() },
                    colors = ButtonDefaults.buttonColors(containerColor = palette.primary)
                ) {
                    Text("Dismiss")
                }
            },
            dismissButton = {
                OutlinedButton(onClick = { viewModel.snoozeRingingReminder() }) {
                    Text("Snooze 5 min")
                }
            }
        )
    }
}
