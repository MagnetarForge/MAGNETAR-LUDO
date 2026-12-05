package com.magnetar.ludo.ui.components

import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.magnetar.ludo.model.DiceRollEntry
import com.magnetar.ludo.model.PlayerColor
import com.magnetar.ludo.model.RollEntryStatus

enum class DiceAnimState {
    WAITING,
    ACTIVE,
    ROLLING,
    RESULT
}

private val PIP_MAP = mapOf(
    1 to listOf(4),
    2 to listOf(0, 8),
    3 to listOf(0, 4, 8),
    4 to listOf(0, 2, 6, 8),
    5 to listOf(0, 2, 4, 6, 8),
    6 to listOf(0, 2, 3, 5, 6, 8)
)

@Composable
fun PlayerDiceStation(
    color: PlayerColor,
    playerName: String,
    value: Int,
    participating: Boolean,
    isActive: Boolean,
    canRoll: Boolean,
    isRolling: Boolean,
    isResultPulse: Boolean = false,
    isMoving: Boolean = false,
    consecutiveSixes: Int,
    turnRolls: List<DiceRollEntry> = emptyList(),
    selectedRollId: String? = null,
    activeMoveValue: Int? = null,
    usableRollIds: Set<String> = emptySet(),
    pendingBonusRoll: Boolean = false,
    activeCount: Int = 0,
    finishedCount: Int,
    onRoll: () -> Unit,
    onSelectRoll: (String) -> Unit = {},
    modifier: Modifier = Modifier
) {
    if (!participating) {
        Box(
            modifier = modifier
                .height(104.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(Color(0xFF111827).copy(alpha = 0.35f))
                .border(1.dp, Color(0xFF1E293B), RoundedCornerShape(16.dp))
                .padding(10.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = "Vacant · ${color.displayName}",
                color = Color(0xFF475569),
                fontSize = 11.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        return
    }

    val diceState = when {
        !isActive -> DiceAnimState.WAITING
        isRolling -> DiceAnimState.ROLLING
        isResultPulse -> DiceAnimState.RESULT
        else -> DiceAnimState.ACTIVE
    }

    val rollTilt by animateFloatAsState(
        targetValue = if (isRolling) 360f else 0f,
        animationSpec = tween(durationMillis = 420, easing = FastOutSlowInEasing),
        label = "diceTilt"
    )

    val resultScale by animateFloatAsState(
        targetValue = if (diceState == DiceAnimState.RESULT) 1.08f else 1f,
        animationSpec = tween(durationMillis = 220, easing = FastOutSlowInEasing),
        label = "diceResultScale"
    )

    val infiniteTransition = rememberInfiniteTransition(label = "neonPulse")
    val pulseFraction by infiniteTransition.animateFloat(
        initialValue = 0.65f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 320, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pulseFraction"
    )

    val haloAlpha by animateFloatAsState(
        targetValue = when (diceState) {
            DiceAnimState.WAITING -> 0.05f
            DiceAnimState.ACTIVE -> 0.32f
            DiceAnimState.ROLLING -> 0.54f * pulseFraction
            DiceAnimState.RESULT -> 0.58f
        },
        animationSpec = tween(durationMillis = 220),
        label = "haloAlpha"
    )

    // Subtle neutral hairline borders keep the card clean without artificial rectangular neon frames
    val borderColor = if (isActive) Color(0xFF334155).copy(alpha = 0.72f) else Color(0xFF1E293B).copy(alpha = 0.55f)
    val cardElevation = if (isActive) 6.dp else 2.dp

    // Fixed card height & padding ensures identical dimensions across waiting, active, rolling, result, and disabled states
    Box(
        modifier = modifier
            .height(104.dp)
            .shadow(
                elevation = cardElevation,
                shape = RoundedCornerShape(16.dp),
                ambientColor = Color.Black,
                spotColor = Color.Black
            )
            .clip(RoundedCornerShape(16.dp))
            .background(
                Brush.horizontalGradient(
                    colors = listOf(
                        if (isActive) Color(0xFF101726) else Color(0xFF0C121E),
                        if (isActive) {
                            color.primaryColor.copy(
                                alpha = when (diceState) {
                                    DiceAnimState.ROLLING, DiceAnimState.RESULT -> 0.11f
                                    else -> 0.075f
                                }
                            )
                        } else {
                            Color(0xFF0C121E)
                        }
                    )
                )
            )
            .border(1.dp, borderColor, RoundedCornerShape(16.dp))
            .clickable(enabled = canRoll, onClick = onRoll)
            .padding(horizontal = 12.dp, vertical = 10.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxSize(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            // Fixed 4 single-line rows so text positions never shift during rolling or result states
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Row(
                    modifier = Modifier.height(18.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(9.dp)
                            .clip(CircleShape)
                            .background(
                                Brush.radialGradient(
                                    if (isActive) listOf(Color.White, color.rimColor)
                                    else listOf(Color(0xFFCBD5E1), color.rimColor.copy(alpha = 0.55f))
                                )
                            )
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = playerName,
                        color = if (isActive) Color.White else Color(0xFFCBD5E1),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        softWrap = false,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    if (isActive) {
                        Box(
                            modifier = Modifier
                                .width(12.dp)
                                .height(3.dp)
                                .clip(CircleShape)
                                .background(
                                    Brush.horizontalGradient(
                                        listOf(color.rimColor, color.rimColor.copy(alpha = 0.25f))
                                    )
                                )
                        )
                    }
                    Text(
                        text = buildString {
                            append(if (isActive) "YOUR TURN" else "WAITING")
                            if (isActive && consecutiveSixes > 0) append(" · ${consecutiveSixes}×6")
                            else if (isActive && pendingBonusRoll) append(" · BONUS")
                        },
                        color = if (isActive) color.lightColor else Color(0xFF64748B),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.ExtraBold,
                        maxLines = 1,
                        softWrap = false,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (isActive && turnRolls.isNotEmpty()) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        turnRolls.forEach { entry ->
                            val isSelected = entry.id == selectedRollId
                            val isUsed = entry.status == RollEntryStatus.USED
                            val isUnavailable = entry.status == RollEntryStatus.UNAVAILABLE
                            val isUsable = usableRollIds.contains(entry.id)
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(4.dp))
                                    .background(
                                        when {
                                            isSelected -> Color.White.copy(alpha = 0.16f)
                                            isUsed || isUnavailable -> Color(0xFF0F172A)
                                            else -> Color(0xFF1E293B)
                                        }
                                    )
                                    .border(
                                        width = 1.dp,
                                        color = when {
                                            isSelected -> Color.White
                                            isUnavailable -> Color(0xFF881337)
                                            else -> Color(0xFF475569)
                                        },
                                        shape = RoundedCornerShape(4.dp)
                                    )
                                    .clickable(enabled = isUsable && !isMoving && !isRolling) {
                                        onSelectRoll(entry.id)
                                    }
                                    .padding(horizontal = 5.dp, vertical = 1.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = entry.value.toString(),
                                    color = when {
                                        isSelected -> Color.White
                                        isUsed -> Color(0xFF64748B)
                                        isUnavailable -> Color(0xFFFB7185)
                                        isUsable -> Color(0xFFE2E8F0)
                                        else -> Color(0xFF64748B)
                                    },
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    textDecoration = if (isUsed || isUnavailable) TextDecoration.LineThrough else TextDecoration.None,
                                    maxLines = 1,
                                    softWrap = false
                                )
                            }
                        }
                    }
                } else {
                    Text(
                        text = "$activeCount Board · $finishedCount Home",
                        color = Color(0xFF94A3B8),
                        fontSize = 10.sp,
                        maxLines = 1,
                        softWrap = false,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Text(
                    text = when {
                        !isActive -> "Last roll: $value"
                        isRolling -> "Rolling..."
                        isMoving -> "Moving..."
                        canRoll && consecutiveSixes > 0 -> "One more roll!"
                        canRoll -> "Tap die to roll"
                        isResultPulse -> "Pick orb (${activeMoveValue ?: value} sq)"
                        else -> "Pick orb (${activeMoveValue ?: value} sq)"
                    },
                    color = if (isActive) Color(0xFFE2E8F0) else Color(0xFF64748B),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    softWrap = false,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Spacer(modifier = Modifier.width(8.dp))

            // Reserved fixed die animation stage (radial ambient light fades organically without clipping)
            Box(
                modifier = Modifier.size(64.dp),
                contentAlignment = Alignment.Center
            ) {
                Canvas(
                    modifier = Modifier
                        .size(48.dp)
                        .graphicsLayer {
                            rotationZ = rollTilt
                            scaleX = resultScale
                            scaleY = resultScale
                            cameraDistance = 12f * density
                        }
                ) {
                    val s = size.minDimension
                    val bodySize = s - 4f
                    val bodyOffset = Offset(2f, 2f)
                    val haloRadius = s * 0.88f

                    // Soft radial light emission dissolving gradually into the dark card background
                    drawCircle(
                        brush = Brush.radialGradient(
                            colorStops = arrayOf(
                                0.0f to color.rimColor.copy(alpha = haloAlpha),
                                0.38f to color.primaryColor.copy(alpha = haloAlpha * 0.42f),
                                0.72f to color.primaryColor.copy(alpha = haloAlpha * 0.1f),
                                1.0f to Color.Transparent
                            ),
                            center = Offset(s / 2f, s / 2f),
                            radius = haloRadius
                        ),
                        radius = haloRadius,
                        center = Offset(s / 2f, s / 2f)
                    )

                    // Grounded soft contact shadow matching the rounded die silhouette
                    drawRoundRect(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                Color.Black.copy(alpha = if (isActive) 0.65f else 0.45f),
                                if (isActive) color.rimColor.copy(alpha = haloAlpha * 0.25f) else Color.Transparent,
                                Color.Transparent
                            ),
                            center = bodyOffset + Offset(bodySize / 2f + 1.5f, bodySize / 2f + 3.5f),
                            radius = bodySize * 0.7f
                        ),
                        topLeft = bodyOffset + Offset(1f, 3f),
                        size = Size(bodySize, bodySize),
                        cornerRadius = CornerRadius(10.dp.toPx(), 10.dp.toPx())
                    )

                    // Glossy 3D die cube face
                    drawRoundRect(
                        brush = Brush.linearGradient(
                            colors = if (diceState == DiceAnimState.WAITING) {
                                listOf(Color(0xFF212A3D), Color(0xFF141B29), Color(0xFF0C111B))
                            } else {
                                listOf(Color(0xFF29354D), Color(0xFF172031), Color(0xFF0E1420))
                            },
                            start = bodyOffset,
                            end = bodyOffset + Offset(bodySize, bodySize)
                        ),
                        topLeft = bodyOffset,
                        size = Size(bodySize, bodySize),
                        cornerRadius = CornerRadius(10.dp.toPx(), 10.dp.toPx())
                    )

                    // Subtle rim highlight following the rounded die silhouette
                    drawRoundRect(
                        brush = Brush.linearGradient(
                            colors = listOf(
                                Color.White.copy(alpha = if (diceState == DiceAnimState.WAITING) 0.12f else 0.28f),
                                color.rimColor.copy(alpha = if (diceState == DiceAnimState.WAITING) 0.22f else 0.65f)
                            ),
                            start = bodyOffset,
                            end = bodyOffset + Offset(bodySize, bodySize)
                        ),
                        topLeft = bodyOffset,
                        size = Size(bodySize, bodySize),
                        cornerRadius = CornerRadius(10.dp.toPx(), 10.dp.toPx()),
                        style = Stroke(width = if (diceState == DiceAnimState.WAITING) 1.dp.toPx() else 1.4.dp.toPx())
                    )

                    // Glossy studio top-left reflection + lower-right color spill inside face
                    drawRoundRect(
                        brush = Brush.linearGradient(
                            colors = listOf(
                                Color.White.copy(alpha = if (diceState == DiceAnimState.WAITING) 0.09f else 0.19f),
                                Color.Transparent
                            ),
                            start = bodyOffset,
                            end = bodyOffset + Offset(bodySize * 0.6f, bodySize * 0.6f)
                        ),
                        topLeft = bodyOffset + Offset(1.5f, 1.5f),
                        size = Size(bodySize - 3f, bodySize - 3f),
                        cornerRadius = CornerRadius(8.5.dp.toPx(), 8.5.dp.toPx())
                    )

                    if (diceState != DiceAnimState.WAITING) {
                        drawRoundRect(
                            brush = Brush.radialGradient(
                                colors = listOf(
                                    color.rimColor.copy(alpha = if (diceState == DiceAnimState.ACTIVE) 0.16f else 0.26f),
                                    Color.Transparent
                                ),
                                center = bodyOffset + Offset(bodySize * 0.82f, bodySize * 0.82f),
                                radius = bodySize * 0.58f
                            ),
                            topLeft = bodyOffset + Offset(1.5f, 1.5f),
                            size = Size(bodySize - 3f, bodySize - 3f),
                            cornerRadius = CornerRadius(8.5.dp.toPx(), 8.5.dp.toPx())
                        )
                    }

                    val activePips = PIP_MAP[value] ?: listOf(4)
                    val pad = bodySize * 0.24f
                    val step = (bodySize - pad * 2f) / 2f
                    val pipR = bodySize * 0.088f
                    activePips.forEach { idx ->
                        val r = idx / 3
                        val c = idx % 3
                        val center = bodyOffset + Offset(pad + c * step, pad + r * step)
                        drawCircle(
                            color = Color.Black.copy(alpha = 0.72f),
                            radius = pipR * 1.15f,
                            center = center + Offset(1.2f, 1.8f)
                        )
                        drawCircle(
                            brush = Brush.radialGradient(
                                colors = if (value == 6) {
                                    listOf(Color.White, color.rimColor, color.darkColor)
                                } else if (diceState == DiceAnimState.WAITING) {
                                    listOf(Color(0xFFE2E8F0), Color(0xFF94A3B8), Color(0xFF64748B))
                                } else {
                                    listOf(Color.White, Color(0xFFE2E8F0), Color(0xFF94A3B8))
                                },
                                center = center - Offset(pipR * 0.3f, pipR * 0.3f),
                                radius = pipR * 1.3f
                            ),
                            radius = pipR,
                            center = center
                        )
                    }
                }
            }
        }
    }
}
