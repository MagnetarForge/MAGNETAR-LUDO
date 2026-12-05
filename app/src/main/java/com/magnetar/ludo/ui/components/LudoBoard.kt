package com.magnetar.ludo.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.animateOffsetAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.magnetar.ludo.engine.BoardGeometry
import com.magnetar.ludo.engine.LudoEngine
import com.magnetar.ludo.model.*
import com.magnetar.ludo.ui.theme.BoardIvory
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin

private data class RenderedTokenTarget(
    val id: String,
    val center: Offset,
    val moveId: String,
    val hitRadius: Float
)

@Composable
fun LudoBoardCanvas(
    gameState: GameState,
    activeAnimation: ActiveMoveAnimation?,
    stepDurationMs: Int,
    onSelectMove: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    var latestTargets by remember { mutableStateOf<List<RenderedTokenTarget>>(emptyList()) }
    var boardPixelSize by remember { mutableFloatStateOf(0f) }
    val textMeasurer = rememberTextMeasurer()

    val cellSizePx = boardPixelSize / 15f
    val activePlayerColor = LudoEngine.getActivePlayer(gameState).color

    val animTargetBoardPt = remember(activeAnimation, gameState.tokens) {
        activeAnimation?.let { anim ->
            val leadToken = gameState.tokens[anim.move.tokenIds.first()]
            val progress = if (anim.stepIndex <= 0) {
                anim.move.fromProgress
            } else {
                anim.stepPath[minOf(anim.stepIndex - 1, anim.stepPath.size - 1)]
            }
            if (leadToken != null) {
                BoardGeometry.getTokenPosition(anim.move.color, leadToken.index, progress)
            } else null
        }
    }

    val animatedOrbOffset by animateOffsetAsState(
        targetValue = if (animTargetBoardPt != null && cellSizePx > 0f) {
            Offset(animTargetBoardPt.x * cellSizePx, animTargetBoardPt.y * cellSizePx)
        } else Offset.Zero,
        animationSpec = tween(durationMillis = stepDurationMs, easing = FastOutSlowInEasing),
        label = "orbStepOffset"
    )

    val hopScale by animateFloatAsState(
        targetValue = if (activeAnimation != null && activeAnimation.stepIndex > 0 && activeAnimation.stage == AnimationStage.STEPPING) {
            if (activeAnimation.stepIndex % 2 == 1) 1.12f else 1.04f
        } else 1f,
        animationSpec = tween(durationMillis = stepDurationMs / 2, easing = FastOutSlowInEasing),
        label = "orbHopScale"
    )

    val captureReturnFraction by animateFloatAsState(
        targetValue = if (activeAnimation?.stage == AnimationStage.CAPTURING) 1f else 0f,
        animationSpec = tween(durationMillis = 280, easing = FastOutSlowInEasing),
        label = "captureReturnFraction"
    )

    Box(
        modifier = modifier
            .aspectRatio(1f)
            .clip(RoundedCornerShape(20.dp))
            .background(Color(0xFF182132))
            .border(1.5.dp, Color(0xFF334155), RoundedCornerShape(20.dp))
            .padding(8.dp),
        contentAlignment = Alignment.Center
    ) {
        Canvas(
            modifier = Modifier
                .fillMaxSize()
                .clip(RoundedCornerShape(12.dp))
                .pointerInput(gameState.legalMoves, activeAnimation) {
                    detectTapGestures { tapOffset ->
                        if (activeAnimation != null) return@detectTapGestures
                        val hit = latestTargets
                            .filter { hypot(tapOffset.x - it.center.x, tapOffset.y - it.center.y) <= it.hitRadius }
                            .minByOrNull { hypot(tapOffset.x - it.center.x, tapOffset.y - it.center.y) }
                        if (hit != null) {
                            onSelectMove(hit.moveId)
                        }
                    }
                }
        ) {
            val boardSize = size.minDimension
            boardPixelSize = boardSize
            val cell = boardSize / 15f

            drawRect(color = BoardIvory, size = Size(boardSize, boardSize))

            drawYard(PlayerColor.RED, 0f, 0f, cell)
            drawYard(PlayerColor.GREEN, 9f * cell, 0f, cell)
            drawYard(PlayerColor.YELLOW, 9f * cell, 9f * cell, cell)
            drawYard(PlayerColor.BLUE, 0f, 9f * cell, cell)

            BoardGeometry.MAIN_TRACK.forEachIndexed { idx, grid ->
                val left = grid.col * cell
                val top = grid.row * cell
                val startColor = BoardGeometry.START_TRACK_COLORS[idx]
                val cellFill = startColor?.primaryColor ?: BoardIvory

                drawRect(color = cellFill, topLeft = Offset(left, top), size = Size(cell, cell))
                drawRect(
                    color = Color(0xFFCBD5E1),
                    topLeft = Offset(left, top),
                    size = Size(cell, cell),
                    style = Stroke(width = 1f)
                )

                if (BoardGeometry.STAR_TRACK_INDICES.contains(idx)) {
                    drawStar(Offset(left + cell / 2f, top + cell / 2f), cell * 0.30f, Color(0xFF64748B))
                }
            }

            BoardGeometry.HOME_LANES.forEach { (color, cells) ->
                cells.forEach { grid ->
                    val left = grid.col * cell
                    val top = grid.row * cell
                    drawRect(color = color.primaryColor, topLeft = Offset(left, top), size = Size(cell, cell))
                    drawRect(
                        color = BoardIvory.copy(alpha = 0.65f),
                        topLeft = Offset(left, top),
                        size = Size(cell, cell),
                        style = Stroke(width = 1f)
                    )
                }
            }

            val cLeft = 6f * cell
            val cTop = 6f * cell
            val cRight = 9f * cell
            val cBottom = 9f * cell
            val cMid = Offset(7.5f * cell, 7.5f * cell)

            drawTriangle(Offset(cLeft, cTop), Offset(cLeft, cBottom), cMid, PlayerColor.RED.primaryColor)
            drawTriangle(Offset(cLeft, cTop), Offset(cRight, cTop), cMid, PlayerColor.GREEN.primaryColor)
            drawTriangle(Offset(cRight, cTop), Offset(cRight, cBottom), cMid, PlayerColor.YELLOW.primaryColor)
            drawTriangle(Offset(cLeft, cBottom), Offset(cRight, cBottom), cMid, PlayerColor.BLUE.primaryColor)

            drawCircle(color = Color(0xFF0F172A), radius = cell * 0.56f, center = cMid)
            drawCircle(color = Color(0xFFFBBF24), radius = cell * 0.34f, center = cMid, style = Stroke(width = 2.5f))
            drawCircle(color = Color.White, radius = cell * 0.14f, center = cMid)

            BoardGeometry.YARD_TOKEN_CENTERS.forEach { (color, points) ->
                points.forEach { pt ->
                    drawCircle(
                        color = color.primaryColor.copy(alpha = 0.18f),
                        radius = cell * 0.40f,
                        center = Offset(pt.x * cell, pt.y * cell)
                    )
                    drawCircle(
                        color = color.primaryColor.copy(alpha = 0.45f),
                        radius = cell * 0.40f,
                        center = Offset(pt.x * cell, pt.y * cell),
                        style = Stroke(width = 1.5f)
                    )
                }
            }

            val hiddenIds = activeAnimation?.let { anim ->
                val set = anim.move.tokenIds.toMutableSet()
                if (anim.stage == AnimationStage.CAPTURING) {
                    set.addAll(anim.move.willCaptureIds)
                }
                set
            } ?: emptySet()

            val groupedByPos = gameState.tokens.values
                .filterNot { hiddenIds.contains(it.id) }
                .groupBy { token ->
                    val pt = BoardGeometry.getTokenPosition(token.color, token.index, token.progress)
                    "${(pt.x * 100).toInt()},${(pt.y * 100).toInt()}"
                }

            val clickableTargets = mutableListOf<RenderedTokenTarget>()
            groupedByPos.values.forEach { list ->
                val firstPt = BoardGeometry.getTokenPosition(list.first().color, list.first().index, list.first().progress)
                val byColor = list.groupBy { it.color }.entries.toList()
                val multi = byColor.size > 1
                val orbR = if (multi) cell * 0.24f else cell * 0.32f

                byColor.forEachIndexed { idx, (color, groupTokens) ->
                    val sortedTokens = groupTokens.sortedBy { it.index }
                    val offsetX = if (multi) (idx - (byColor.size - 1) / 2f) * (cell * 0.34f) else 0f
                    val baseCenter = Offset(firstPt.x * cell + offsetX, firstPt.y * cell)

                    val isActivePair = LudoEngine.isActiveDoublePairGroup(sortedTokens)
                    val isUnpairedShared = !isActivePair && sortedTokens.size >= 2

                    if (isActivePair) {
                        val stackR = orbR * 0.85f
                        val bottomCenter = baseCenter + Offset(0f, orbR * 0.50f)
                        val topCenter = baseCenter - Offset(0f, orbR * 0.50f)

                        val pairMove = if (activeAnimation == null) {
                            val idSet = sortedTokens.map { it.id }.toSet()
                            gameState.legalMoves.find {
                                it.color == color && it.kind == MoveKind.PAIR && it.tokenIds.all(idSet::contains)
                            }
                        } else null

                        val isPairLegal = pairMove != null
                        val isPairDimmed = !isPairLegal && color == activePlayerColor && gameState.phase == TurnPhase.AWAITING_MOVE

                        val bottomTok = sortedTokens[0]
                        val topTok = sortedTokens[1]
                        draw3DOrb(color, bottomCenter, stackR, isPairLegal, isBottomStacked = true, isDimmed = isPairDimmed, tokenNumber = bottomTok.index + 1, textMeasurer = textMeasurer)
                        draw3DOrb(color, topCenter, stackR, isPairLegal, isBottomStacked = false, isDimmed = isPairDimmed, tokenNumber = topTok.index + 1, textMeasurer = textMeasurer)

                        if (pairMove != null) {
                            val pairSteps = pairMove.toProgress - pairMove.fromProgress
                            val badgeCenter = if (firstPt.y < 1.2f) {
                                bottomCenter + Offset(0f, stackR * 1.45f)
                            } else {
                                topCenter - Offset(0f, stackR * 1.45f)
                            }
                            drawDistanceBadge(
                                textMeasurer = textMeasurer,
                                text = "2× +$pairSteps",
                                center = badgeCenter,
                                rimColor = color.rimColor
                            )
                            clickableTargets.add(
                                RenderedTokenTarget(
                                    id = pairMove.id,
                                    center = baseCenter,
                                    moveId = pairMove.id,
                                    hitRadius = orbR * 1.55f
                                )
                            )
                        }
                    } else if (isUnpairedShared) {
                        // Broken / unpaired shared-square tokens shown as two distinct slightly offset orbs
                        val sharedR = orbR * 0.78f
                        val offsets = listOf(
                            Offset(-orbR * 0.42f, -orbR * 0.16f),
                            Offset(orbR * 0.42f, orbR * 0.16f)
                        )
                        sortedTokens.take(2).forEachIndexed { offsetIdx, tok ->
                            val orbCenter = baseCenter + offsets[offsetIdx]
                            val singleMove = if (activeAnimation == null) {
                                gameState.legalMoves.find {
                                    it.color == color &&
                                        (it.kind == MoveKind.SINGLE || it.kind == MoveKind.RELEASE) &&
                                        it.tokenIds.contains(tok.id)
                                }
                            } else null

                            draw3DOrb(color, orbCenter, sharedR, singleMove != null, isBottomStacked = offsetIdx == 0, tokenNumber = tok.index + 1, textMeasurer = textMeasurer, badgeBottomLeft = offsetIdx == 0)
                            if (singleMove != null) {
                                val dist = singleMove.toProgress - singleMove.fromProgress
                                val badgeCenter = if (firstPt.y < 1.2f) {
                                    orbCenter + Offset(0f, sharedR * 1.35f)
                                } else {
                                    orbCenter - Offset(0f, sharedR * 1.35f)
                                }
                                drawDistanceBadge(
                                    textMeasurer = textMeasurer,
                                    text = "+$dist",
                                    center = badgeCenter,
                                    rimColor = color.rimColor
                                )
                                clickableTargets.add(
                                    RenderedTokenTarget(
                                        id = tok.id,
                                        center = orbCenter,
                                        moveId = singleMove.id,
                                        hitRadius = sharedR * 1.35f
                                    )
                                )
                            }
                        }
                    } else {
                        val singleToken = sortedTokens[0]
                        val singleMove = if (activeAnimation == null) {
                            gameState.legalMoves.find {
                                it.color == color &&
                                    (it.kind == MoveKind.SINGLE || it.kind == MoveKind.RELEASE) &&
                                    it.tokenIds.contains(singleToken.id)
                            }
                        } else null

                        draw3DOrb(color, baseCenter, orbR, singleMove != null, tokenNumber = singleToken.index + 1, textMeasurer = textMeasurer)
                        if (singleMove != null) {
                            if (singleMove.kind != MoveKind.RELEASE) {
                                val badge = "+${singleMove.toProgress - singleMove.fromProgress}"
                                val badgeCenter = if (firstPt.y < 1.2f) {
                                    baseCenter + Offset(0f, orbR * 1.42f)
                                } else {
                                    baseCenter - Offset(0f, orbR * 1.42f)
                                }
                                drawDistanceBadge(
                                    textMeasurer = textMeasurer,
                                    text = badge,
                                    center = badgeCenter,
                                    rimColor = color.rimColor
                                )
                            }
                            clickableTargets.add(
                                RenderedTokenTarget(
                                    id = singleToken.id,
                                    center = baseCenter,
                                    moveId = singleMove.id,
                                    hitRadius = cell * 0.55f
                                )
                            )
                        }
                    }
                }
            }
            latestTargets = clickableTargets

            activeAnimation?.let { anim ->
                val leadToken = gameState.tokens[anim.move.tokenIds.first()]
                val movingTokens = anim.move.tokenIds.mapNotNull { gameState.tokens[it] }.sortedBy { it.index }
                if (leadToken != null && animTargetBoardPt != null) {
                    if (anim.stage == AnimationStage.STEPPING) {
                        anim.stepPath.take(anim.stepIndex).forEachIndexed { i, prog ->
                            val trailPt = BoardGeometry.getTokenPosition(anim.move.color, leadToken.index, prog)
                            drawCircle(
                                color = anim.move.color.rimColor.copy(alpha = if (i == anim.stepIndex - 1) 0.55f else 0.24f),
                                radius = cell * 0.36f,
                                center = Offset(trailPt.x * cell, trailPt.y * cell),
                                style = Stroke(width = 2.dp.toPx())
                            )
                        }
                    }
                    if (anim.stage == AnimationStage.CAPTURING) {
                        anim.move.willCaptureIds.forEach { capturedId ->
                            val enemy = gameState.tokens[capturedId]
                            if (enemy != null) {
                                val fromPt = BoardGeometry.getTokenPosition(enemy.color, enemy.index, enemy.progress)
                                val yardPt = BoardGeometry.getTokenPosition(enemy.color, enemy.index, -1)
                                val curX = fromPt.x + (yardPt.x - fromPt.x) * captureReturnFraction
                                val curY = fromPt.y + (yardPt.y - fromPt.y) * captureReturnFraction
                                draw3DOrb(enemy.color, Offset(curX * cell, curY * cell), cell * 0.32f, isLegal = false, tokenNumber = enemy.index + 1, textMeasurer = textMeasurer)
                            }
                        }
                    }
                    val movingR = cell * 0.32f * hopScale
                    if (anim.move.kind == MoveKind.PAIR && movingTokens.size >= 2) {
                        val stackR = movingR * 0.85f
                        draw3DOrb(anim.move.color, animatedOrbOffset + Offset(0f, movingR * 0.50f), stackR, isLegal = true, isBottomStacked = true, tokenNumber = movingTokens[0].index + 1, textMeasurer = textMeasurer)
                        draw3DOrb(anim.move.color, animatedOrbOffset - Offset(0f, movingR * 0.50f), stackR, isLegal = true, isBottomStacked = false, tokenNumber = movingTokens[1].index + 1, textMeasurer = textMeasurer)
                    } else {
                        draw3DOrb(anim.move.color, animatedOrbOffset, movingR, isLegal = true, tokenNumber = leadToken.index + 1, textMeasurer = textMeasurer)
                    }
                }
            }
        }
    }
}

private fun DrawScope.drawDistanceBadge(
    textMeasurer: TextMeasurer,
    text: String,
    center: Offset,
    rimColor: Color
) {
    val result = textMeasurer.measure(
        text = text,
        style = TextStyle(
            color = Color.White,
            fontSize = 8.sp,
            fontWeight = FontWeight.ExtraBold
        )
    )
    val padX = 4.dp.toPx()
    val padY = 1.5.dp.toPx()
    val w = result.size.width + padX * 2f
    val h = result.size.height + padY * 2f
    val topLeft = Offset(center.x - w / 2f, center.y - h / 2f)
    drawRoundRect(
        color = Color(0xFF0B1120),
        topLeft = topLeft,
        size = Size(w, h),
        cornerRadius = CornerRadius(4.dp.toPx(), 4.dp.toPx())
    )
    drawRoundRect(
        color = rimColor,
        topLeft = topLeft,
        size = Size(w, h),
        cornerRadius = CornerRadius(4.dp.toPx(), 4.dp.toPx()),
        style = Stroke(width = 1.dp.toPx())
    )
    drawText(
        textLayoutResult = result,
        topLeft = Offset(topLeft.x + padX, topLeft.y + padY)
    )
}

private fun DrawScope.drawYard(color: PlayerColor, left: Float, top: Float, cell: Float) {
    val yardSize = cell * 6f
    drawRect(color = color.primaryColor, topLeft = Offset(left, top), size = Size(yardSize, yardSize))
    val inset = yardSize * 0.14f
    drawRoundRect(
        color = Color(0xFFF7F4EC),
        topLeft = Offset(left + inset, top + inset),
        size = Size(yardSize - inset * 2f, yardSize - inset * 2f),
        cornerRadius = CornerRadius(cell * 0.8f, cell * 0.8f)
    )
}

private fun DrawScope.drawTriangle(a: Offset, b: Offset, c: Offset, color: Color) {
    val path = Path().apply {
        moveTo(a.x, a.y)
        lineTo(b.x, b.y)
        lineTo(c.x, c.y)
        close()
    }
    drawPath(path = path, color = color)
    drawPath(path = path, color = BoardIvory, style = Stroke(width = 2f))
}

private fun DrawScope.drawStar(center: Offset, radius: Float, color: Color) {
    val path = Path()
    for (i in 0 until 10) {
        val r = if (i % 2 == 0) radius else radius * 0.45f
        val angle = Math.toRadians((i * 36 - 90).toDouble())
        val x = center.x + (r * cos(angle)).toFloat()
        val y = center.y + (r * sin(angle)).toFloat()
        if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
    }
    path.close()
    drawPath(path = path, color = color)
}

private fun DrawScope.draw3DOrb(
    color: PlayerColor,
    center: Offset,
    radius: Float,
    isLegal: Boolean,
    isBottomStacked: Boolean = false,
    isDimmed: Boolean = false,
    tokenNumber: Int? = null,
    textMeasurer: TextMeasurer? = null,
    badgeBottomLeft: Boolean = false
) {
    val alpha = if (isDimmed) 0.45f else 1f
    drawOval(
        color = Color.Black.copy(alpha = 0.45f * alpha),
        topLeft = Offset(center.x - radius * 0.85f, center.y + radius * 0.55f),
        size = Size(radius * 1.7f, radius * 0.52f)
    )
    if (isLegal) {
        drawCircle(
            color = color.rimColor.copy(alpha = 0.48f),
            radius = radius * 1.32f,
            center = center
        )
    }
    drawCircle(
        brush = Brush.radialGradient(
            colors = if (isBottomStacked) {
                listOf(
                    Color(0xFFE2E8F0).copy(alpha = alpha),
                    color.lightColor.copy(alpha = alpha),
                    color.primaryColor.copy(alpha = alpha),
                    color.darkColor.copy(alpha = alpha)
                )
            } else {
                listOf(
                    Color.White.copy(alpha = alpha),
                    color.lightColor.copy(alpha = alpha),
                    color.primaryColor.copy(alpha = alpha),
                    color.darkColor.copy(alpha = alpha)
                )
            },
            center = center - Offset(radius * 0.34f, radius * 0.36f),
            radius = radius * 1.35f
        ),
        radius = radius,
        center = center
    )
    drawCircle(
        color = (if (isLegal) Color.White else color.rimColor).copy(alpha = alpha),
        radius = radius,
        center = center,
        style = Stroke(width = if (isLegal) 2.2f else 1.4f)
    )

    if (tokenNumber != null && textMeasurer != null) {
        val badgeR = radius * 0.40f
        val offsetX = if (badgeBottomLeft) -radius * 0.68f else radius * 0.68f
        val offsetY = when {
            badgeBottomLeft -> radius * 0.68f
            isBottomStacked -> radius * 0.68f
            else -> -radius * 0.68f
        }
        val numCenter = center + Offset(offsetX, offsetY)
        drawCircle(
            color = Color(0xFF0B1120).copy(alpha = alpha),
            radius = badgeR,
            center = numCenter
        )
        drawCircle(
            color = color.rimColor.copy(alpha = alpha),
            radius = badgeR,
            center = numCenter,
            style = Stroke(width = 1.dp.toPx())
        )
        val res = textMeasurer.measure(
            text = tokenNumber.toString(),
            style = TextStyle(
                color = Color.White.copy(alpha = alpha),
                fontSize = 7.sp,
                fontWeight = FontWeight.ExtraBold
            )
        )
        drawText(
            textLayoutResult = res,
            topLeft = Offset(numCenter.x - res.size.width / 2f, numCenter.y - res.size.height / 2f)
        )
    }
}
