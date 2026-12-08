package com.urfi.ilyas.assistant.ui.theme

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.urfi.ilyas.assistant.data.model.UrfiMood
import com.urfi.ilyas.assistant.data.model.UrfiThemeId
import java.util.Calendar

@Immutable
data class UrfiPalette(
    val background: Color,
    val surface: Color,
    val glassSurface: Color,
    val primary: Color,
    val secondary: Color,
    val accent: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val border: Color,
    val isLight: Boolean = false
)

val LocalUrfiPalette = staticCompositionLocalOf {
    resolveUrfiPalette(UrfiThemeId.ILYAS_CYBER, UrfiMood.FOCUSED)
}

fun resolveUrfiPalette(themeId: UrfiThemeId, mood: UrfiMood): UrfiPalette {
    val effectiveTheme = if (themeId == UrfiThemeId.TIME_OF_DAY) {
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        if (hour >= 17 || hour < 6) UrfiThemeId.SUNSET_GOLD else UrfiThemeId.NEURAL_AURORA
    } else {
        themeId
    }

    return when (effectiveTheme) {
        UrfiThemeId.ILYAS_CYBER -> UrfiPalette(
            background = Color(0xFF050816),
            surface = Color(0xFF0B1020),
            glassSurface = Color(0xCC0D1429),
            primary = Color(0xFF00BFFF),
            secondary = Color(0xFF00E5FF),
            accent = Color(0xFF7C4DFF),
            textPrimary = Color(0xFFF1F5F9),
            textSecondary = Color(0xFF94A3B8),
            border = Color(0x4D00BFFF)
        )
        UrfiThemeId.NEURAL_AURORA -> UrfiPalette(
            background = Color(0xFF050811),
            surface = Color(0xFF0A1022),
            glassSurface = Color(0xCC0B132B),
            primary = Color(0xFF00F0FF),
            secondary = Color(0xFFA855F7),
            accent = Color(0xFFC084FC),
            textPrimary = Color(0xFFF8FAFC),
            textSecondary = Color(0xFF94A3B8),
            border = Color(0x4D00F0FF)
        )
        UrfiThemeId.URFI_FUTURISTIC -> UrfiPalette(
            background = Color(0xFF020617),
            surface = Color(0xFF091428),
            glassSurface = Color(0xCC0A1830),
            primary = Color(0xFF22D3EE),
            secondary = Color(0xFF06B6D4),
            accent = Color(0xFF0891B2),
            textPrimary = Color(0xFFECFEFF),
            textSecondary = Color(0xFF94A3B8),
            border = Color(0x5522D3EE)
        )
        UrfiThemeId.DARK -> UrfiPalette(
            background = Color(0xFF090D16),
            surface = Color(0xFF111827),
            glassSurface = Color(0xCC131C2E),
            primary = Color(0xFF38BDF8),
            secondary = Color(0xFF64748B),
            accent = Color(0xFF475569),
            textPrimary = Color(0xFFF1F5F9),
            textSecondary = Color(0xFF94A3B8),
            border = Color(0x3D38BDF8)
        )
        UrfiThemeId.LIGHT -> UrfiPalette(
            background = Color(0xFFF1F5F9),
            surface = Color(0xFFFFFFFF),
            glassSurface = Color(0xE6FFFFFF),
            primary = Color(0xFF0284C7),
            secondary = Color(0xFF0369A1),
            accent = Color(0xFF0EA5E9),
            textPrimary = Color(0xFF0F172A),
            textSecondary = Color(0xFF475569),
            border = Color(0x330284C7),
            isLight = true
        )
        UrfiThemeId.SUNSET_GOLD -> UrfiPalette(
            background = Color(0xFF140C04),
            surface = Color(0xFF221407),
            glassSurface = Color(0xCC261708),
            primary = Color(0xFFFBBF24),
            secondary = Color(0xFFF59E0B),
            accent = Color(0xFFD97706),
            textPrimary = Color(0xFFFFFBEB),
            textSecondary = Color(0xFFFDE68A),
            border = Color(0x55FBBF24)
        )
        UrfiThemeId.CYBER_VIOLET -> UrfiPalette(
            background = Color(0xFF0F061C),
            surface = Color(0xFF190C2E),
            glassSurface = Color(0xCC1D0F36),
            primary = Color(0xFFC084FC),
            secondary = Color(0xFFA855F7),
            accent = Color(0xFF9333EA),
            textPrimary = Color(0xFFFAF5FF),
            textSecondary = Color(0xFFD8B4FE),
            border = Color(0x55C084FC)
        )
        UrfiThemeId.DYNAMIC_MOOD -> resolveMoodPalette(mood)
        UrfiThemeId.TIME_OF_DAY -> resolveUrfiPalette(UrfiThemeId.NEURAL_AURORA, mood)
    }
}

private fun resolveMoodPalette(mood: UrfiMood): UrfiPalette {
    return when (mood) {
        UrfiMood.CHEERFUL, UrfiMood.HAPPY -> UrfiPalette(
            background = Color(0xFF02120B),
            surface = Color(0xFF052014),
            glassSurface = Color(0xCC062618),
            primary = Color(0xFF10B981),
            secondary = Color(0xFF059669),
            accent = Color(0xFF34D399),
            textPrimary = Color(0xFFECFDF5),
            textSecondary = Color(0xFF6EE7B7),
            border = Color(0x5510B981)
        )
        UrfiMood.CONCERNED -> UrfiPalette(
            background = Color(0xFF130408),
            surface = Color(0xFF230810),
            glassSurface = Color(0xCC280A13),
            primary = Color(0xFFF43F5E),
            secondary = Color(0xFFE11D48),
            accent = Color(0xFFFB7185),
            textPrimary = Color(0xFFFFF1F2),
            textSecondary = Color(0xFFFDA4AF),
            border = Color(0x55F43F5E)
        )
        UrfiMood.EMPATHETIC -> UrfiPalette(
            background = Color(0xFF0F0518),
            surface = Color(0xFF1A0A2A),
            glassSurface = Color(0xCC1F0D33),
            primary = Color(0xFFA855F7),
            secondary = Color(0xFF9333EA),
            accent = Color(0xFFC084FC),
            textPrimary = Color(0xFFFAF5FF),
            textSecondary = Color(0xFFD8B4FE),
            border = Color(0x55A855F7)
        )
        UrfiMood.CREATIVE -> UrfiPalette(
            background = Color(0xFF140C04),
            surface = Color(0xFF211406),
            glassSurface = Color(0xCC281808),
            primary = Color(0xFFF59E0B),
            secondary = Color(0xFFD97706),
            accent = Color(0xFFFBBF24),
            textPrimary = Color(0xFFFFFBEB),
            textSecondary = Color(0xFFFDE68A),
            border = Color(0x55F59E0B)
        )
        UrfiMood.SERENE -> UrfiPalette(
            background = Color(0xFF021310),
            surface = Color(0xFF05211C),
            glassSurface = Color(0xCC062721),
            primary = Color(0xFF14B8A6),
            secondary = Color(0xFF0F766E),
            accent = Color(0xFF2DD4BF),
            textPrimary = Color(0xFFF0FDFA),
            textSecondary = Color(0xFF5EEAD4),
            border = Color(0x5514B8A6)
        )
        UrfiMood.ANALYTICAL, UrfiMood.FOCUSED, UrfiMood.NEUTRAL -> UrfiPalette(
            background = Color(0xFF040918),
            surface = Color(0xFF09142D),
            glassSurface = Color(0xCC0B1836),
            primary = Color(0xFF3B82F6),
            secondary = Color(0xFF06B6D4),
            accent = Color(0xFF60A5FA),
            textPrimary = Color(0xFFEFF6FF),
            textSecondary = Color(0xFF93C5FD),
            border = Color(0x553B82F6)
        )
    }
}

private val UrfiTypography = Typography(
    headlineSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 20.sp,
        letterSpacing = 2.sp
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 15.sp,
        lineHeight = 22.sp
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Medium,
        fontSize = 11.sp,
        fontFeatureSettings = "tnum"
    )
)

@Composable
fun UrfiIlyasTheme(
    themeId: UrfiThemeId,
    mood: UrfiMood,
    content: @Composable () -> Unit
) {
    val target = resolveUrfiPalette(themeId, mood)
    val animSpec = tween<Color>(durationMillis = 450)

    val bg by animateColorAsState(target.background, animSpec, label = "bg")
    val surface by animateColorAsState(target.surface, animSpec, label = "surface")
    val glass by animateColorAsState(target.glassSurface, animSpec, label = "glass")
    val primary by animateColorAsState(target.primary, animSpec, label = "primary")
    val secondary by animateColorAsState(target.secondary, animSpec, label = "secondary")
    val accent by animateColorAsState(target.accent, animSpec, label = "accent")
    val textPrimary by animateColorAsState(target.textPrimary, animSpec, label = "textPrimary")
    val textSecondary by animateColorAsState(target.textSecondary, animSpec, label = "textSecondary")
    val border by animateColorAsState(target.border, animSpec, label = "border")

    val animatedPalette = target.copy(
        background = bg,
        surface = surface,
        glassSurface = glass,
        primary = primary,
        secondary = secondary,
        accent = accent,
        textPrimary = textPrimary,
        textSecondary = textSecondary,
        border = border
    )

    val materialScheme = if (target.isLight) {
        lightColorScheme(
            primary = primary,
            secondary = secondary,
            tertiary = accent,
            background = bg,
            surface = surface,
            onPrimary = Color.White,
            onBackground = textPrimary,
            onSurface = textPrimary
        )
    } else {
        darkColorScheme(
            primary = primary,
            secondary = secondary,
            tertiary = accent,
            background = bg,
            surface = surface,
            onPrimary = Color(0xFF050816),
            onBackground = textPrimary,
            onSurface = textPrimary
        )
    }

    CompositionLocalProvider(LocalUrfiPalette provides animatedPalette) {
        MaterialTheme(
            colorScheme = materialScheme,
            typography = UrfiTypography,
            content = content
        )
    }
}
