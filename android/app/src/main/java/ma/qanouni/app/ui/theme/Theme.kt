package ma.qanouni.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.sp
import ma.qanouni.app.model.FontScale
import ma.qanouni.app.model.ThemeMode

val NavyPrimary = Color(0xFF0B1E3D)
val NavySecondary = Color(0xFF16325C)
val GoldAccent = Color(0xFFC8A24A)
val GoldLight = Color(0xFFE9D8A6)
val IvorySurface = Color(0xFFF6F4EF)
val IvoryCard = Color(0xFFFFFFFF)
val SlateMutedLight = Color(0xFF5A6577)
val BorderWarm = Color(0xFFE4DFD5)

val DarkBg = Color(0xFF08101E)
val DarkSurface = Color(0xFF0E1A2F)
val DarkCard = Color(0xFF152542)
val DarkTextPrimary = Color(0xFFF3F4F6)
val DarkTextMuted = Color(0xFF9FB0C9)
val DarkBorder = Color(0xFF23385C)

val StatusGreen = Color(0xFF15803D)
val StatusGreenDark = Color(0xFF4ADE80)
val StatusAmber = Color(0xFFB45309)
val StatusAmberDark = Color(0xFFFBBF24)
val StatusRed = Color(0xFFB91C1C)
val StatusRedDark = Color(0xFFF87171)

private val LightColors = lightColorScheme(
    primary = NavyPrimary,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFE2E8F2),
    onPrimaryContainer = NavyPrimary,
    secondary = GoldAccent,
    onSecondary = NavyPrimary,
    secondaryContainer = Color(0xFFF7EED6),
    onSecondaryContainer = Color(0xFF4B380B),
    background = IvorySurface,
    onBackground = Color(0xFF0F172A),
    surface = IvoryCard,
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFEDE9DF),
    onSurfaceVariant = SlateMutedLight,
    outline = BorderWarm,
    error = StatusRed,
    onError = Color.White
)

private val DarkColors = darkColorScheme(
    primary = GoldAccent,
    onPrimary = Color(0xFF091428),
    primaryContainer = Color(0xFF1A2F52),
    onPrimaryContainer = Color(0xFFEAF0FA),
    secondary = GoldLight,
    onSecondary = Color(0xFF1A1405),
    secondaryContainer = Color(0xFF332911),
    onSecondaryContainer = GoldLight,
    background = DarkBg,
    onBackground = DarkTextPrimary,
    surface = DarkSurface,
    onSurface = DarkTextPrimary,
    surfaceVariant = DarkCard,
    onSurfaceVariant = DarkTextMuted,
    outline = DarkBorder,
    error = StatusRedDark,
    onError = Color(0xFF280505)
)

private fun scaledTypography(scale: Float): Typography = Typography(
    headlineLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = (24f * scale).sp,
        lineHeight = (34f * scale).sp
    ),
    headlineMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = (20f * scale).sp,
        lineHeight = (30f * scale).sp
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = (18f * scale).sp,
        lineHeight = (26f * scale).sp
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = (16f * scale).sp,
        lineHeight = (24f * scale).sp
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = (16f * scale).sp,
        lineHeight = (28f * scale).sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = (14f * scale).sp,
        lineHeight = (23f * scale).sp
    ),
    bodySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = (12.5f * scale).sp,
        lineHeight = (19f * scale).sp
    ),
    labelLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = (14f * scale).sp,
        lineHeight = (20f * scale).sp
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = (12f * scale).sp,
        lineHeight = (16f * scale).sp
    )
)

@Composable
fun QanouniTheme(
    themeMode: ThemeMode,
    fontScale: FontScale,
    content: @Composable () -> Unit
) {
    val isDark = when (themeMode) {
        ThemeMode.SYSTEM -> isSystemInDarkTheme()
        ThemeMode.DARK -> true
        ThemeMode.LIGHT -> false
    }

    val colorScheme = if (isDark) DarkColors else LightColors

    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = scaledTypography(fontScale.multiplier),
            content = content
        )
    }
}
