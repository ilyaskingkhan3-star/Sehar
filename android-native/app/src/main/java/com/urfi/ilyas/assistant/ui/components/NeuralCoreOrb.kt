package com.urfi.ilyas.assistant.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.urfi.ilyas.assistant.data.model.OrbState
import com.urfi.ilyas.assistant.data.model.UrfiMood
import com.urfi.ilyas.assistant.ui.theme.LocalUrfiPalette
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

private data class MoodOrbColors(
    val primary: Color,
    val secondary: Color,
    val accent: Color
)

private fun moodOrbColors(mood: UrfiMood, fallbackPrimary: Color, fallbackSecondary: Color, fallbackAccent: Color): MoodOrbColors {
    return when (mood) {
        UrfiMood.CHEERFUL, UrfiMood.HAPPY -> MoodOrbColors(
            primary = Color(0xFF10B981),
            secondary = Color(0xFF34D399),
            accent = Color(0xFF059669)
        )
        UrfiMood.CONCERNED -> MoodOrbColors(
            primary = Color(0xFFF43F5E),
            secondary = Color(0xFFFB923C),
            accent = Color(0xFFBE123C)
        )
        UrfiMood.EMPATHETIC -> MoodOrbColors(
            primary = Color(0xFFF59E0B),
            secondary = Color(0xFFFB7185),
            accent = Color(0xFFD97706)
        )
        UrfiMood.CREATIVE -> MoodOrbColors(
            primary = Color(0xFFF59E0B),
            secondary = Color(0xFFEC4899),
            accent = Color(0xFFA855F7)
        )
        UrfiMood.ANALYTICAL -> MoodOrbColors(
            primary = Color(0xFF06B6D4),
            secondary = Color(0xFF2DD4BF),
            accent = Color(0xFF0284C7)
        )
        UrfiMood.SERENE -> MoodOrbColors(
            primary = Color(0xFF14B8A6),
            secondary = Color(0xFF5EEAD4),
            accent = Color(0xFF0F766E)
        )
        UrfiMood.FOCUSED -> MoodOrbColors(
            primary = fallbackPrimary,
            secondary = fallbackSecondary,
            accent = fallbackAccent
        )
        UrfiMood.NEUTRAL -> MoodOrbColors(
            primary = Color(0xFF0EA5E9),
            secondary = Color(0xFF22D3EE),
            accent = Color(0xFF6366F1)
        )
    }
}

@Composable
fun NeuralCoreOrb(
    orbState: OrbState,
    audioLevel: Float,
    onTap: () -> Unit,
    modifier: Modifier = Modifier,
    mood: UrfiMood = UrfiMood.FOCUSED,
    size: Dp = 190.dp
) {
    val palette = LocalUrfiPalette.current
    val targetMoodColors = moodOrbColors(mood, palette.primary, palette.secondary, palette.accent)
    val colorAnimSpec = tween<Color>(durationMillis = 700)
    val moodPrimary by animateColorAsState(targetMoodColors.primary, colorAnimSpec, label = "mood_primary")
    val moodSecondary by animateColorAsState(targetMoodColors.secondary, colorAnimSpec, label = "mood_secondary")
    val moodAccent by animateColorAsState(targetMoodColors.accent, colorAnimSpec, label = "mood_accent")

    val transition = rememberInfiniteTransition(label = "orb_transition")

    val slowRotation by transition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 16000, easing = LinearEasing)
        ),
        label = "slow_rot"
    )

    val fastRotation by transition.animateFloat(
        initialValue = 360f,
        targetValue = 0f,
        animationSpec = infiniteRepeatable(
            animation = tween(
                durationMillis = if (orbState == OrbState.THINKING) 2800 else 9000,
                easing = LinearEasing
            )
        ),
        label = "fast_rot"
    )

    val particlePhase by transition.animateFloat(
        initialValue = 0f,
        targetValue = (2f * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 9000, easing = LinearEasing)
        ),
        label = "particle_phase"
    )

    val breathe by transition.animateFloat(
        initialValue = 0.94f,
        targetValue = 1.06f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "breathe"
    )

    val clampedAudio = audioLevel.coerceIn(0f, 1f)

    // Primary responsive spring for the inner core reacting immediately to speech/mic peaks
    val springCoreAudio by animateFloatAsState(
        targetValue = clampedAudio,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMediumLow,
            visibilityThreshold = 0.001f
        ),
        label = "spring_core_audio"
    )

    // Secondary fluid trailing spring for outer harmonic rings & ambient particle dispersion
    val springWaveAudio by animateFloatAsState(
        targetValue = clampedAudio,
        animationSpec = spring(
            dampingRatio = 0.52f,
            stiffness = Spring.StiffnessLow,
            visibilityThreshold = 0.001f
        ),
        label = "spring_wave_audio"
    )

    // State-driven organic scale spring across IDLE / LISTENING / THINKING / SPEAKING
    val targetStateScale = when (orbState) {
        OrbState.SPEAKING -> 1.10f
        OrbState.LISTENING -> 1.06f
        OrbState.THINKING -> 0.96f
        OrbState.IDLE -> 1.0f
    }
    val springStateScale by animateFloatAsState(
        targetValue = targetStateScale,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioLowBouncy,
            stiffness = Spring.StiffnessMediumLow,
            visibilityThreshold = 0.001f
        ),
        label = "spring_state_scale"
    )

    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val pressScale by animateFloatAsState(
        targetValue = if (isPressed) 0.91f else 1f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMedium,
            visibilityThreshold = 0.001f
        ),
        label = "spring_press_scale"
    )

    Box(
        modifier = modifier
            .size(size)
            .semantics {
                contentDescription = "URFI Neural Voice Core. Mood: ${mood.label}. Tap to speak or stop voice session."
            }
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                role = Role.Button,
                onClick = onTap
            ),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.size(size)) {
            val center = Offset(this.size.width / 2f, this.size.height / 2f)
            val baseRadius = this.size.minDimension * 0.24f
            val levelBoost = when (orbState) {
                OrbState.SPEAKING -> springCoreAudio * 0.36f
                OrbState.LISTENING -> springCoreAudio * 0.28f
                OrbState.THINKING -> 0.08f + springCoreAudio * 0.12f
                OrbState.IDLE -> springCoreAudio * 0.10f
            }
            val dynamicRadius = (baseRadius * (breathe + levelBoost) * springStateScale * pressScale).coerceAtLeast(1f)

            // Mood-adaptive color-shifting background aurora lobes reacting to wave spring
            val auroraSpread = (1f + springWaveAudio * 0.16f).coerceAtLeast(0.5f)
            val driftOffset1 = Offset(
                x = center.x + (baseRadius * 0.42f * auroraSpread * cos(particlePhase.toDouble())).toFloat(),
                y = center.y + (baseRadius * 0.42f * auroraSpread * sin(particlePhase.toDouble())).toFloat()
            )
            val driftOffset2 = Offset(
                x = center.x - (baseRadius * 0.38f * auroraSpread * cos(particlePhase.toDouble() * 0.8)).toFloat(),
                y = center.y - (baseRadius * 0.38f * auroraSpread * sin(particlePhase.toDouble() * 0.8)).toFloat()
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        moodSecondary.copy(alpha = (0.24f + springWaveAudio * 0.18f).coerceIn(0f, 0.85f)),
                        moodAccent.copy(alpha = 0.12f),
                        Color.Transparent
                    ),
                    center = driftOffset1,
                    radius = this.size.minDimension * 0.44f
                ),
                radius = this.size.minDimension * 0.46f,
                center = driftOffset1
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        moodPrimary.copy(alpha = (if (orbState == OrbState.IDLE) 0.22f else 0.42f + springCoreAudio * 0.18f).coerceIn(0f, 0.9f)),
                        moodAccent.copy(alpha = 0.16f),
                        Color.Transparent
                    ),
                    center = driftOffset2,
                    radius = this.size.minDimension * 0.49f
                ),
                radius = this.size.minDimension * 0.49f,
                center = center
            )

            // Subtle drifting background mood particles reacting smoothly via springWaveAudio
            val particleCount = 14
            for (i in 0 until particleCount) {
                val baseAngle = (i * 137.508) * (PI / 180.0)
                val orbitDist = baseRadius * (1.35f + (i % 4) * 0.18f + springWaveAudio * 0.24f) * pressScale
                val drift = sin(particlePhase + i * 0.9f) * baseRadius * 0.08f
                val px = center.x + ((orbitDist + drift) * cos(baseAngle + particlePhase * 0.15)).toFloat()
                val py = center.y + ((orbitDist + drift) * sin(baseAngle + particlePhase * 0.15)).toFloat()
                val pAlpha = (0.28f + 0.40f * ((sin(particlePhase * 2f + i) + 1f) / 2f) + springWaveAudio * 0.2f).coerceIn(0.15f, 0.92f)
                val pColor = when (i % 3) {
                    0 -> moodPrimary
                    1 -> moodSecondary
                    else -> moodAccent
                }
                drawCircle(
                    color = pColor.copy(alpha = pAlpha),
                    radius = (1.6f + (i % 3) * 0.7f + springCoreAudio * 0.9f).coerceAtLeast(0.6f).dp.toPx(),
                    center = Offset(px, py)
                )
            }

            // Dual spring-physics acoustic wave rings while listening or speaking
            if (orbState == OrbState.LISTENING || orbState == OrbState.SPEAKING) {
                val innerWaveRadius = (baseRadius * (1.38f + springCoreAudio * 0.42f) * springStateScale * pressScale).coerceAtLeast(1f)
                drawCircle(
                    color = moodPrimary.copy(alpha = (0.30f + springCoreAudio * 0.45f).coerceIn(0f, 0.9f)),
                    radius = innerWaveRadius,
                    center = center,
                    style = Stroke(width = (1.8f + springCoreAudio * 1.4f).coerceAtLeast(0.5f).dp.toPx())
                )

                val outerWaveRadius = (baseRadius * (1.58f + springWaveAudio * 0.56f) * springStateScale * pressScale).coerceAtLeast(1f)
                drawCircle(
                    color = moodSecondary.copy(alpha = (0.18f + springWaveAudio * 0.34f).coerceIn(0f, 0.75f)),
                    radius = outerWaveRadius,
                    center = center,
                    style = Stroke(width = (1.4f + springWaveAudio * 0.9f).coerceAtLeast(0.5f).dp.toPx())
                )
            }

            // Outer rotating cyber ring (dashed) with subtle spring breathing
            rotate(degrees = slowRotation, pivot = center) {
                drawCircle(
                    color = moodPrimary.copy(alpha = (0.42f + springWaveAudio * 0.28f).coerceIn(0f, 0.85f)),
                    radius = (baseRadius * (1.62f + springWaveAudio * 0.12f) * pressScale).coerceAtLeast(1f),
                    center = center,
                    style = Stroke(
                        width = 1.5.dp.toPx(),
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(18f, 12f), 0f)
                    )
                )
            }

            // Inner counter-rotating accent ring
            rotate(degrees = fastRotation, pivot = center) {
                val innerRingRadius = (baseRadius * (1.30f + springCoreAudio * 0.14f) * pressScale).coerceAtLeast(1f)
                drawCircle(
                    color = moodAccent.copy(alpha = (0.60f + springCoreAudio * 0.25f).coerceIn(0f, 0.95f)),
                    radius = innerRingRadius,
                    center = center,
                    style = Stroke(
                        width = (1.8f + springCoreAudio * 0.8f).coerceAtLeast(0.5f).dp.toPx(),
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(28f, 16f), 0f)
                    )
                )
                // Neural node dots on ring
                for (angleDeg in listOf(0, 120, 240)) {
                    val rad = Math.toRadians(angleDeg.toDouble())
                    val dotOffset = Offset(
                        x = center.x + (innerRingRadius * cos(rad)).toFloat(),
                        y = center.y + (innerRingRadius * sin(rad)).toFloat()
                    )
                    drawCircle(
                        color = moodSecondary,
                        radius = (3.3f + springCoreAudio * 1.4f).coerceAtLeast(1f).dp.toPx(),
                        center = dotOffset
                    )
                }
            }

            // Core sphere with glowing mood-reactive gradient
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.92f),
                        moodSecondary,
                        moodPrimary,
                        moodAccent.copy(alpha = 0.85f)
                    ),
                    center = center,
                    radius = dynamicRadius
                ),
                radius = dynamicRadius,
                center = center
            )
        }
    }
}

