package com.magnetar.ludo.model

import androidx.compose.ui.graphics.Color

enum class PlayerColor(
    val displayName: String,
    val startOffset: Int,
    val primaryColor: Color,
    val lightColor: Color,
    val darkColor: Color,
    val rimColor: Color
) {
    RED(
        displayName = "Crimson",
        startOffset = 0,
        primaryColor = Color(0xFFE11D48),
        lightColor = Color(0xFFFB7185),
        darkColor = Color(0xFF881337),
        rimColor = Color(0xFFFF2D55)
    ),
    GREEN(
        displayName = "Emerald",
        startOffset = 13,
        primaryColor = Color(0xFF059669),
        lightColor = Color(0xFF34D399),
        darkColor = Color(0xFF064E3B),
        rimColor = Color(0xFF10E596)
    ),
    YELLOW(
        displayName = "Solar",
        startOffset = 26,
        primaryColor = Color(0xFFD97706),
        lightColor = Color(0xFFFCD34D),
        darkColor = Color(0xFF78350F),
        rimColor = Color(0xFFFFD60A)
    ),
    BLUE(
        displayName = "Cobalt",
        startOffset = 39,
        primaryColor = Color(0xFF2563EB),
        lightColor = Color(0xFF60A5FA),
        darkColor = Color(0xFF1E3A8A),
        rimColor = Color(0xFF3898FF)
    )
}

enum class ScreenId {
    SPLASH,
    MENU,
    SETUP,
    GAMEPLAY,
    RULES,
    SETTINGS,
    WINNER
}

enum class TurnPhase {
    AWAITING_ROLL,
    ROLLING,
    AWAITING_MOVE,
    ANIMATING,
    GAME_OVER
}

enum class AnimationStage {
    STEPPING,
    CAPTURING
}

data class ActiveMoveAnimation(
    val move: MoveOption,
    val stepPath: List<Int>,
    val stepIndex: Int,
    val stage: AnimationStage = AnimationStage.STEPPING
)

enum class MoveKind {
    RELEASE,
    SINGLE,
    PAIR
}

enum class TokenPairStatus {
    SINGLE,
    ACTIVE_DOUBLE_PAIR,
    UNPAIRED_SHARED,
    CAPTURED,
    FINISHED
}

data class TokenState(
    val id: String,
    val color: PlayerColor,
    val index: Int,
    /**
     * -1 = Inside Yard
     * 0..50 = Perimeter 52-square track (relative to player's start)
     * 51..55 = 5-cell colored home lane
     * 56 = Central finishing triangle (6th home-stretch step)
     */
    val progress: Int = -1,
    val pairStatus: TokenPairStatus = TokenPairStatus.SINGLE
)

data class PlayerConfig(
    val color: PlayerColor,
    val name: String,
    val active: Boolean
)

data class PlayerStats(
    val sixesRolled: Int = 0,
    val capturesMade: Int = 0,
    val tokensCaptured: Int = 0,
    val pairsFormed: Int = 0,
    val turnsTaken: Int = 0
)

data class MoveOption(
    val id: String,
    val color: PlayerColor,
    val kind: MoveKind,
    val tokenIds: List<String>,
    val fromProgress: Int,
    val toProgress: Int,
    val willFormPair: Boolean,
    val willCaptureIds: List<String>,
    val willCapturePair: Boolean,
    val willFinish: Boolean
)

enum class RollEntryStatus {
    AVAILABLE,
    USED,
    UNAVAILABLE
}

data class DiceRollEntry(
    val id: String,
    val value: Int,
    val status: RollEntryStatus = RollEntryStatus.AVAILABLE
)

data class GameSettings(
    val soundEnabled: Boolean = true,
    val hapticsEnabled: Boolean = true,
    val fastAnimations: Boolean = false,
    val autoMoveSingle: Boolean = false,
    val showMoveHints: Boolean = true
)

data class GameState(
    val players: List<PlayerConfig>,
    val tokens: Map<String, TokenState>,
    val currentTurnIndex: Int,
    val phase: TurnPhase,
    val diceValues: Map<PlayerColor, Int>,
    val currentRoll: Int?,
    val consecutiveSixes: Int,
    val turnRolls: List<DiceRollEntry> = emptyList(),
    val selectedRollId: String? = null,
    val pendingBonusRoll: Boolean = false,
    val legalMoves: List<MoveOption>,
    val winner: PlayerColor?,
    val rankings: List<PlayerColor>,
    val stats: Map<PlayerColor, PlayerStats>,
    val statusMessage: String,
    val turnCount: Int
)
