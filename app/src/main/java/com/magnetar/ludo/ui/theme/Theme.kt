package com.magnetar.ludo.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val ObsidianBg = Color(0xFF0B0F17)
val StudioSurface = Color(0xFF121927)
val StudioElevated = Color(0xFF182132)
val BoardIvory = Color(0xFFF4F1EA)
val SolarAmber = Color(0xFFF59E0B)

private val MagnetarColorScheme = darkColorScheme(
    primary = SolarAmber,
    onPrimary = Color(0xFF0F172A),
    background = ObsidianBg,
    onBackground = Color(0xFFF1F5F9),
    surface = StudioSurface,
    onSurface = Color(0xFFF1F5F9),
    surfaceVariant = StudioElevated,
    onSurfaceVariant = Color(0xFF94A3B8)
)

@Composable
fun MagnetarLudoTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = MagnetarColorScheme,
        content = content
    )
}
