package com.magnetar.ludo.engine

import com.magnetar.ludo.model.PlayerColor

data class GridCell(val row: Int, val col: Int)
data class BoardPoint(val x: Float, val y: Float)

object BoardGeometry {
    val MAIN_TRACK: List<GridCell> = listOf(
        // Red arm top row -> right (0..4)
        GridCell(6, 1), GridCell(6, 2), GridCell(6, 3), GridCell(6, 4), GridCell(6, 5),
        // Top arm left col -> up (5..10)
        GridCell(5, 6), GridCell(4, 6), GridCell(3, 6), GridCell(2, 6), GridCell(1, 6), GridCell(0, 6),
        // Top edge (11..12)
        GridCell(0, 7), GridCell(0, 8),
        // Top arm right col -> down (13..17)
        GridCell(1, 8), GridCell(2, 8), GridCell(3, 8), GridCell(4, 8), GridCell(5, 8),
        // Right arm top row -> right (18..23)
        GridCell(6, 9), GridCell(6, 10), GridCell(6, 11), GridCell(6, 12), GridCell(6, 13), GridCell(6, 14),
        // Right edge (24..25)
        GridCell(7, 14), GridCell(8, 14),
        // Right arm bottom row -> left (26..30)
        GridCell(8, 13), GridCell(8, 12), GridCell(8, 11), GridCell(8, 10), GridCell(8, 9),
        // Bottom arm right col -> down (31..36)
        GridCell(9, 8), GridCell(10, 8), GridCell(11, 8), GridCell(12, 8), GridCell(13, 8), GridCell(14, 8),
        // Bottom edge (37..38)
        GridCell(14, 7), GridCell(14, 6),
        // Bottom arm left col -> up (39..43)
        GridCell(13, 6), GridCell(12, 6), GridCell(11, 6), GridCell(10, 6), GridCell(9, 6),
        // Left arm bottom row -> left (44..49)
        GridCell(8, 5), GridCell(8, 4), GridCell(8, 3), GridCell(8, 2), GridCell(8, 1), GridCell(8, 0),
        // Left edge (50..51)
        GridCell(7, 0), GridCell(6, 0)
    )

    val SAFE_TRACK_INDICES: Set<Int> = setOf(0, 8, 13, 21, 26, 34, 39, 47)
    val STAR_TRACK_INDICES: Set<Int> = setOf(8, 21, 34, 47)

    val START_TRACK_COLORS: Map<Int, PlayerColor> = mapOf(
        0 to PlayerColor.RED,
        13 to PlayerColor.GREEN,
        26 to PlayerColor.YELLOW,
        39 to PlayerColor.BLUE
    )

    val HOME_LANES: Map<PlayerColor, List<GridCell>> = mapOf(
        PlayerColor.RED to listOf(GridCell(7, 1), GridCell(7, 2), GridCell(7, 3), GridCell(7, 4), GridCell(7, 5)),
        PlayerColor.GREEN to listOf(GridCell(1, 7), GridCell(2, 7), GridCell(3, 7), GridCell(4, 7), GridCell(5, 7)),
        PlayerColor.YELLOW to listOf(GridCell(7, 13), GridCell(7, 12), GridCell(7, 11), GridCell(7, 10), GridCell(7, 9)),
        PlayerColor.BLUE to listOf(GridCell(13, 7), GridCell(12, 7), GridCell(11, 7), GridCell(10, 7), GridCell(9, 7))
    )

    val YARD_TOKEN_CENTERS: Map<PlayerColor, List<BoardPoint>> = mapOf(
        PlayerColor.RED to listOf(BoardPoint(2.05f, 2.05f), BoardPoint(3.95f, 2.05f), BoardPoint(2.05f, 3.95f), BoardPoint(3.95f, 3.95f)),
        PlayerColor.GREEN to listOf(BoardPoint(11.05f, 2.05f), BoardPoint(12.95f, 2.05f), BoardPoint(11.05f, 3.95f), BoardPoint(12.95f, 3.95f)),
        PlayerColor.YELLOW to listOf(BoardPoint(11.05f, 11.05f), BoardPoint(12.95f, 11.05f), BoardPoint(11.05f, 12.95f), BoardPoint(12.95f, 12.95f)),
        PlayerColor.BLUE to listOf(BoardPoint(2.05f, 11.05f), BoardPoint(3.95f, 11.05f), BoardPoint(2.05f, 12.95f), BoardPoint(3.95f, 12.95f))
    )

    val FINISH_TOKEN_CENTERS: Map<PlayerColor, List<BoardPoint>> = mapOf(
        PlayerColor.RED to listOf(BoardPoint(6.45f, 7.05f), BoardPoint(6.45f, 7.95f), BoardPoint(6.82f, 7.30f), BoardPoint(6.82f, 7.70f)),
        PlayerColor.GREEN to listOf(BoardPoint(7.05f, 6.45f), BoardPoint(7.95f, 6.45f), BoardPoint(7.30f, 6.82f), BoardPoint(7.70f, 6.82f)),
        PlayerColor.YELLOW to listOf(BoardPoint(8.55f, 7.05f), BoardPoint(8.55f, 7.95f), BoardPoint(8.18f, 7.30f), BoardPoint(8.18f, 7.70f)),
        PlayerColor.BLUE to listOf(BoardPoint(7.05f, 8.55f), BoardPoint(7.95f, 8.55f), BoardPoint(7.30f, 8.18f), BoardPoint(7.70f, 8.18f))
    )

    fun toGlobalTrackIndex(color: PlayerColor, progress: Int): Int? {
        if (progress < 0 || progress > 50) return null
        return (color.startOffset + progress) % 52
    }

    fun isStarSquare(color: PlayerColor, progress: Int): Boolean {
        val idx = toGlobalTrackIndex(color, progress) ?: return false
        return STAR_TRACK_INDICES.contains(idx)
    }

    fun isArrowSquare(color: PlayerColor, progress: Int): Boolean {
        val idx = toGlobalTrackIndex(color, progress) ?: return false
        return START_TRACK_COLORS.containsKey(idx)
    }

    fun isSpecialNoPairSquare(color: PlayerColor, progress: Int): Boolean {
        val idx = toGlobalTrackIndex(color, progress) ?: return false
        return SAFE_TRACK_INDICES.contains(idx)
    }

    fun canFormDoublePairAtSquare(color: PlayerColor, progress: Int): Boolean {
        return progress in 0..55 && !isSpecialNoPairSquare(color, progress)
    }

    fun getTokenPosition(color: PlayerColor, index: Int, progress: Int): BoardPoint {
        return when {
            progress < 0 -> YARD_TOKEN_CENTERS.getValue(color)[index]
            progress <= 50 -> {
                val cell = MAIN_TRACK[toGlobalTrackIndex(color, progress)!!]
                BoardPoint(cell.col + 0.5f, cell.row + 0.5f)
            }
            progress <= 55 -> {
                val cell = HOME_LANES.getValue(color)[progress - 51]
                BoardPoint(cell.col + 0.5f, cell.row + 0.5f)
            }
            else -> FINISH_TOKEN_CENTERS.getValue(color)[index]
        }
    }
}
