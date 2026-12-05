package com.magnetar.ludo.engine

import com.magnetar.ludo.model.*
import kotlin.random.Random

object MovementTiming {
    const val STEP_DURATION_MS = 155L
    const val FAST_STEP_DURATION_MS = 95L
    const val RELEASE_DURATION_MS = 220L
    const val CAPTURE_RETURN_DURATION_MS = 280L
    const val POST_MOVE_SETTLE_MS = 75L
}

object LudoEngine {

    fun computeMoveStepPath(move: MoveOption): List<Int> {
        if (move.kind == MoveKind.RELEASE || move.fromProgress < 0) {
            return listOf(move.toProgress)
        }
        return ((move.fromProgress + 1)..move.toProgress).toList()
    }

    fun createInitialState(playersInput: List<PlayerConfig>): GameState {
        val byColor = playersInput.associateBy { it.color }
        val orderedPlayers = PlayerColor.entries.map { color ->
            byColor[color] ?: PlayerConfig(color, color.displayName, active = false)
        }
        val activePlayers = orderedPlayers.filter { it.active }
        require(activePlayers.size >= 2) { "At least 2 active players are required." }

        val tokens = mutableMapOf<String, TokenState>()
        orderedPlayers.filter { it.active }.forEach { player ->
            for (i in 0 until 4) {
                val id = "${player.color.name.lowercase()}-$i"
                tokens[id] = TokenState(id = id, color = player.color, index = i, progress = -1)
            }
        }

        val firstActive = orderedPlayers.indexOfFirst { it.active }
        return GameState(
            players = orderedPlayers,
            tokens = tokens,
            currentTurnIndex = firstActive,
            phase = TurnPhase.AWAITING_ROLL,
            diceValues = PlayerColor.entries.associateWith { 6 },
            currentRoll = null,
            consecutiveSixes = 0,
            turnRolls = emptyList(),
            selectedRollId = null,
            pendingBonusRoll = false,
            legalMoves = emptyList(),
            winner = null,
            rankings = emptyList(),
            stats = PlayerColor.entries.associateWith { PlayerStats() },
            statusMessage = "${orderedPlayers[firstActive].name} — tap your die to begin",
            turnCount = 1
        )
    }

    fun getActivePlayer(state: GameState): PlayerConfig = state.players[state.currentTurnIndex]

    private fun getNextActiveTurnIndex(players: List<PlayerConfig>, current: Int): Int {
        for (offset in 1..players.size) {
            val idx = (current + offset) % players.size
            if (players[idx].active) return idx
        }
        return current
    }

    private fun getTokensAtGlobalTrackIndex(tokens: Map<String, TokenState>, globalIndex: Int): List<TokenState> {
        return tokens.values.filter { BoardGeometry.toGlobalTrackIndex(it.color, it.progress) == globalIndex }
    }

    private fun getFriendlyTokensAtProgress(
        tokens: Map<String, TokenState>,
        color: PlayerColor,
        progress: Int
    ): List<TokenState> {
        if (progress !in 0..55) return emptyList()
        return tokens.values.filter { it.color == color && it.progress == progress }
    }

    fun isActiveDoublePairGroup(group: List<TokenState>): Boolean {
        return group.size == 2 &&
            group[0].progress == group[1].progress &&
            BoardGeometry.canFormDoublePairAtSquare(group[0].color, group[0].progress) &&
            group.all { it.pairStatus == TokenPairStatus.ACTIVE_DOUBLE_PAIR }
    }

    fun hasEnemyPairAtGlobalIndex(
        tokens: Map<String, TokenState>,
        movingColor: PlayerColor,
        globalIndex: Int
    ): Boolean {
        if (BoardGeometry.SAFE_TRACK_INDICES.contains(globalIndex)) return false
        val occupants = getTokensAtGlobalTrackIndex(tokens, globalIndex)
        return occupants
            .filter { it.color != movingColor && it.pairStatus == TokenPairStatus.ACTIVE_DOUBLE_PAIR }
            .groupBy { it.color }
            .any { (_, group) -> group.size >= 2 }
    }

    private fun isPathBlockedByEnemyPair(
        tokens: Map<String, TokenState>,
        color: PlayerColor,
        fromProgress: Int,
        steps: Int
    ): Boolean {
        for (step in 1 until steps) {
            val mid = fromProgress + step
            if (mid > 50) break
            val midGlobal = BoardGeometry.toGlobalTrackIndex(color, mid)
            if (midGlobal != null && hasEnemyPairAtGlobalIndex(tokens, color, midGlobal)) {
                return true
            }
        }
        return false
    }

    private data class DestinationResult(
        val allowed: Boolean,
        val captureIds: List<String>,
        val capturedPair: Boolean
    )

    private fun inspectTrackDestination(
        tokens: Map<String, TokenState>,
        movingColor: PlayerColor,
        toProgress: Int,
        movingCount: Int
    ): DestinationResult {
        if (toProgress > 50) {
            return DestinationResult(allowed = true, captureIds = emptyList(), capturedPair = false)
        }
        val destGlobal = BoardGeometry.toGlobalTrackIndex(movingColor, toProgress)!!
        if (BoardGeometry.SAFE_TRACK_INDICES.contains(destGlobal)) {
            return DestinationResult(allowed = true, captureIds = emptyList(), capturedPair = false)
        }

        val enemies = getTokensAtGlobalTrackIndex(tokens, destGlobal).filter { it.color != movingColor }
        if (enemies.isEmpty()) {
            return DestinationResult(allowed = true, captureIds = emptyList(), capturedPair = false)
        }

        val activeEnemyPairs = enemies
            .filter { it.pairStatus == TokenPairStatus.ACTIVE_DOUBLE_PAIR }
            .groupBy { it.color }
        for ((_, group) in activeEnemyPairs) {
            if (group.size >= 2) {
                return if (movingCount == 1) {
                    DestinationResult(allowed = false, captureIds = emptyList(), capturedPair = false)
                } else {
                    DestinationResult(
                        allowed = true,
                        captureIds = group.map { it.id },
                        capturedPair = true
                    )
                }
            }
        }

        return DestinationResult(
            allowed = true,
            captureIds = enemies.map { it.id },
            capturedPair = false
        )
    }

    fun computeLegalMoves(state: GameState, color: PlayerColor, roll: Int): List<MoveOption> {
        val playerTokens = state.tokens.values.filter { it.color == color }
        val moves = mutableListOf<MoveOption>()

        // 1. Yard release on 6 (start square is an Arrow square so pairs never form on release)
        if (roll == 6) {
            val friendlyAtStart = getFriendlyTokensAtProgress(state.tokens, color, 0)
            if (friendlyAtStart.size < 2) {
                playerTokens.filter { it.progress == -1 }.forEach { token ->
                    moves.add(
                        MoveOption(
                            id = "release:${token.id}",
                            color = color,
                            kind = MoveKind.RELEASE,
                            tokenIds = listOf(token.id),
                            fromProgress = -1,
                            toProgress = 0,
                            willFormPair = false,
                            willCaptureIds = emptyList(),
                            willCapturePair = false,
                            willFinish = false
                        )
                    )
                }
            }
        }

        val byProgress = playerTokens
            .filter { it.progress in 0..55 }
            .groupBy { it.progress }

        for ((fromProgress, group) in byProgress) {
            val sortedGroup = group.sortedBy { it.index }
            val isActivePair = isActiveDoublePairGroup(sortedGroup)

            if (isActivePair) {
                // Active double pair: disabled on odd dice (1, 3, 5), never split; moves roll / 2 only on even dice
                if (roll % 2 != 0) {
                    continue
                }
                val pairSteps = roll / 2
                val pairToProgress = fromProgress + pairSteps
                if (pairToProgress <= 56 && !isPathBlockedByEnemyPair(state.tokens, color, fromProgress, pairSteps)) {
                    val friendlyAtPairDest = if (pairToProgress <= 55) {
                        getFriendlyTokensAtProgress(state.tokens, color, pairToProgress)
                    } else {
                        emptyList()
                    }
                    if (pairToProgress == 56 || friendlyAtPairDest.isEmpty()) {
                        val pairCheck = inspectTrackDestination(state.tokens, color, pairToProgress, movingCount = 2)
                        if (pairCheck.allowed) {
                            moves.add(
                                MoveOption(
                                    id = "pair:${sortedGroup[0].id}+${sortedGroup[1].id}",
                                    color = color,
                                    kind = MoveKind.PAIR,
                                    tokenIds = listOf(sortedGroup[0].id, sortedGroup[1].id),
                                    fromProgress = fromProgress,
                                    toProgress = pairToProgress,
                                    willFormPair = false,
                                    willCaptureIds = pairCheck.captureIds,
                                    willCapturePair = pairCheck.capturedPair,
                                    willFinish = pairToProgress == 56
                                )
                            )
                        }
                    }
                }
                continue
            }

            // Individual token moves (lone single OR unpaired_shared broken pair tokens)
            val toProgress = fromProgress + roll
            if (toProgress <= 56 && !isPathBlockedByEnemyPair(state.tokens, color, fromProgress, roll)) {
                val friendlyAtDest = if (toProgress <= 55) {
                    getFriendlyTokensAtProgress(state.tokens, color, toProgress)
                } else {
                    emptyList()
                }

                if (toProgress == 56 || friendlyAtDest.size < 2) {
                    val check = inspectTrackDestination(state.tokens, color, toProgress, movingCount = 1)
                    if (check.allowed) {
                        val canPairHere = toProgress <= 55 &&
                            friendlyAtDest.size == 1 &&
                            BoardGeometry.canFormDoublePairAtSquare(color, toProgress)
                        sortedGroup.forEach { token ->
                            moves.add(
                                MoveOption(
                                    id = "single:${token.id}",
                                    color = color,
                                    kind = MoveKind.SINGLE,
                                    tokenIds = listOf(token.id),
                                    fromProgress = fromProgress,
                                    toProgress = toProgress,
                                    willFormPair = canPairHere,
                                    willCaptureIds = check.captureIds,
                                    willCapturePair = check.capturedPair,
                                    willFinish = toProgress == 56
                                )
                            )
                        }
                    }
                }
            }
        }

        return moves
    }

    private fun resolveRemainingTurnRolls(
        state: GameState,
        tokens: Map<String, TokenState>,
        turnRolls: List<DiceRollEntry>,
        pendingBonusRoll: Boolean,
        nextStats: Map<PlayerColor, PlayerStats>,
        preferredRollId: String?,
        actionPrefix: String?
    ): GameState {
        val activePlayer = getActivePlayer(state)
        val color = activePlayer.color
        val evalState = state.copy(tokens = tokens)
        val availableEntries = turnRolls.filter { it.status == RollEntryStatus.AVAILABLE }

        val movesByRollId = mutableMapOf<String, List<MoveOption>>()
        for (entry in availableEntries) {
            val moves = computeLegalMoves(evalState, color, entry.value)
            if (moves.isNotEmpty()) {
                movesByRollId[entry.id] = moves
            }
        }

        if (movesByRollId.isNotEmpty()) {
            val chosenEntry = preferredRollId
                ?.takeIf { movesByRollId.containsKey(it) }
                ?.let { id -> availableEntries.firstOrNull { it.id == id } }
                ?: availableEntries.first { movesByRollId.containsKey(it.id) }

            val legalMoves = movesByRollId.getValue(chosenEntry.id)
            val anyUsed = turnRolls.any { it.status == RollEntryStatus.USED }
            val instruction = if (anyUsed) {
                "Select another token for ${chosenEntry.value} square${if (chosenEntry.value == 1) "" else "s"}."
            } else {
                "Select a token for ${chosenEntry.value} square${if (chosenEntry.value == 1) "" else "s"}."
            }
            val msg = if (actionPrefix != null) "$actionPrefix $instruction" else instruction

            return state.copy(
                tokens = tokens,
                phase = TurnPhase.AWAITING_MOVE,
                currentRoll = chosenEntry.value,
                consecutiveSixes = 0,
                turnRolls = turnRolls,
                selectedRollId = chosenEntry.id,
                pendingBonusRoll = pendingBonusRoll,
                legalMoves = legalMoves,
                stats = nextStats,
                statusMessage = msg
            )
        }

        val hasUnused = availableEntries.isNotEmpty()
        val finalizedRolls = turnRolls.map {
            if (it.status == RollEntryStatus.AVAILABLE) it.copy(status = RollEntryStatus.UNAVAILABLE) else it
        }

        if (pendingBonusRoll) {
            val reason = actionPrefix ?: "${activePlayer.name} earned a bonus roll!"
            val msg = if (hasUnused) {
                "$reason Remaining dice skipped (no legal moves). Roll again!"
            } else {
                "$reason Bonus roll!"
            }
            return state.copy(
                tokens = tokens,
                phase = TurnPhase.AWAITING_ROLL,
                currentRoll = null,
                consecutiveSixes = 0,
                turnRolls = emptyList(),
                selectedRollId = null,
                pendingBonusRoll = false,
                legalMoves = emptyList(),
                stats = nextStats,
                statusMessage = msg
            )
        }

        val nextTurn = getNextActiveTurnIndex(state.players, state.currentTurnIndex)
        val nextPlayer = state.players[nextTurn]
        val skipped = finalizedRolls.filter { it.status == RollEntryStatus.UNAVAILABLE }.map { it.value }
        val msg = when {
            hasUnused && actionPrefix != null ->
                "$actionPrefix Remaining [${skipped.joinToString(", ")}] unavailable. ${nextPlayer.name}'s turn."
            hasUnused ->
                "${activePlayer.name} rolled [${skipped.joinToString(", ")}] with no legal moves. ${nextPlayer.name}'s turn."
            actionPrefix != null ->
                "$actionPrefix ${nextPlayer.name}'s turn."
            else ->
                "${nextPlayer.name}'s turn."
        }

        return state.copy(
            tokens = tokens,
            currentTurnIndex = nextTurn,
            phase = TurnPhase.AWAITING_ROLL,
            currentRoll = null,
            consecutiveSixes = 0,
            turnRolls = emptyList(),
            selectedRollId = null,
            pendingBonusRoll = false,
            legalMoves = emptyList(),
            stats = nextStats,
            turnCount = state.turnCount + 1,
            statusMessage = msg
        )
    }

    fun applyDiceRoll(state: GameState, rollOverride: Int? = null): GameState {
        if (state.phase != TurnPhase.AWAITING_ROLL && state.phase != TurnPhase.ROLLING) {
            return state
        }
        if (state.turnRolls.any { it.status == RollEntryStatus.AVAILABLE } && state.consecutiveSixes == 0) {
            return state
        }

        val activePlayer = getActivePlayer(state)
        val color = activePlayer.color
        val roll = rollOverride ?: Random.nextInt(1, 7)
        require(roll in 1..6)

        val nextDice = state.diceValues.toMutableMap().apply { put(color, roll) }
        val prevStats = state.stats.getValue(color)
        val nextStats = state.stats.toMutableMap().apply {
            put(
                color,
                prevStats.copy(
                    sixesRolled = prevStats.sixesRolled + if (roll == 6) 1 else 0,
                    turnsTaken = prevStats.turnsTaken + 1
                )
            )
        }

        // Third consecutive 6 -> cancel all accumulated rolls and pass turn
        if (roll == 6 && state.consecutiveSixes >= 2) {
            val nextTurn = getNextActiveTurnIndex(state.players, state.currentTurnIndex)
            return state.copy(
                diceValues = nextDice,
                currentRoll = null,
                consecutiveSixes = 0,
                turnRolls = emptyList(),
                selectedRollId = null,
                pendingBonusRoll = false,
                legalMoves = emptyList(),
                currentTurnIndex = nextTurn,
                phase = TurnPhase.AWAITING_ROLL,
                stats = nextStats,
                turnCount = state.turnCount + 1,
                statusMessage = "THREE CONSECUTIVE SIXES — ALL MOVES CANCELLED"
            )
        }

        val newEntry = DiceRollEntry(
            id = "roll-${state.turnCount}-${state.turnRolls.size}",
            value = roll,
            status = RollEntryStatus.AVAILABLE
        )
        val nextTurnRolls = state.turnRolls + newEntry

        // 1st or 2nd six -> save 6 and grant another roll immediately
        if (roll == 6) {
            val nextStreak = state.consecutiveSixes + 1
            return state.copy(
                diceValues = nextDice,
                currentRoll = 6,
                consecutiveSixes = nextStreak,
                turnRolls = nextTurnRolls,
                selectedRollId = null,
                legalMoves = emptyList(),
                phase = TurnPhase.AWAITING_ROLL,
                stats = nextStats,
                statusMessage = if (nextStreak == 1) {
                    "${activePlayer.name} rolled 6! One more roll available."
                } else {
                    "${activePlayer.name} rolled a second 6! One more roll available (3rd six cancels)."
                }
            )
        }

        val rolledPrefix = "${activePlayer.name} rolled ${nextTurnRolls.joinToString(" → ") { it.value.toString() }}."
        return resolveRemainingTurnRolls(
            state = state.copy(diceValues = nextDice),
            tokens = state.tokens,
            turnRolls = nextTurnRolls,
            pendingBonusRoll = state.pendingBonusRoll,
            nextStats = nextStats,
            preferredRollId = null,
            actionPrefix = rolledPrefix
        )
    }

    fun isRollUsableNow(state: GameState, rollId: String): Boolean {
        if (state.phase != TurnPhase.AWAITING_MOVE) return false
        val entry = state.turnRolls.firstOrNull { it.id == rollId && it.status == RollEntryStatus.AVAILABLE }
            ?: return false
        return computeLegalMoves(state, getActivePlayer(state).color, entry.value).isNotEmpty()
    }

    fun selectPendingRoll(state: GameState, rollId: String): GameState {
        if (state.phase != TurnPhase.AWAITING_MOVE) return state
        val entry = state.turnRolls.firstOrNull { it.id == rollId && it.status == RollEntryStatus.AVAILABLE }
            ?: return state
        val activePlayer = getActivePlayer(state)
        val legalMoves = computeLegalMoves(state, activePlayer.color, entry.value)
        if (legalMoves.isEmpty()) return state

        val anyUsed = state.turnRolls.any { it.status == RollEntryStatus.USED }
        val instruction = if (anyUsed) {
            "Select another token for ${entry.value} square${if (entry.value == 1) "" else "s"}."
        } else {
            "Select a token for ${entry.value} square${if (entry.value == 1) "" else "s"}."
        }

        return state.copy(
            selectedRollId = entry.id,
            currentRoll = entry.value,
            legalMoves = legalMoves,
            statusMessage = instruction
        )
    }

    fun applyMove(state: GameState, moveId: String): GameState {
        if (state.phase != TurnPhase.AWAITING_MOVE && state.phase != TurnPhase.ANIMATING) return state
        val move = state.legalMoves.find { it.id == moveId } ?: return state

        val activePlayer = getActivePlayer(state)
        val color = activePlayer.color
        val activeRollEntry = state.turnRolls.firstOrNull { it.id == state.selectedRollId && it.status == RollEntryStatus.AVAILABLE }
            ?: state.turnRolls.firstOrNull { it.status == RollEntryStatus.AVAILABLE }
        val roll = activeRollEntry?.value ?: state.currentRoll ?: 0
        val nextTokens = state.tokens.toMutableMap()

        // Revert lone remaining unpaired_shared partner to SINGLE when its companion leaves
        if (move.kind == MoveKind.SINGLE && move.fromProgress >= 0) {
            val remainingAtOrigin = nextTokens.values.filter {
                it.color == color &&
                    !move.tokenIds.contains(it.id) &&
                    it.progress == move.fromProgress
            }
            if (remainingAtOrigin.size == 1 && remainingAtOrigin[0].pairStatus == TokenPairStatus.UNPAIRED_SHARED) {
                val partner = remainingAtOrigin[0]
                nextTokens[partner.id] = partner.copy(pairStatus = TokenPairStatus.SINGLE)
            }
        }

        move.willCaptureIds.forEach { eid ->
            val e = nextTokens.getValue(eid)
            nextTokens[eid] = e.copy(progress = -1, pairStatus = TokenPairStatus.CAPTURED)
        }

        val didCapture = move.willCaptureIds.isNotEmpty()
        val didFinish = move.willFinish
        var didBreakPair = false

        if (move.kind == MoveKind.PAIR) {
            val stopsOnSpecialSquare = !didFinish && BoardGeometry.isSpecialNoPairSquare(color, move.toProgress)
            val nextPairStatus = when {
                didFinish -> TokenPairStatus.FINISHED
                stopsOnSpecialSquare -> TokenPairStatus.UNPAIRED_SHARED
                else -> TokenPairStatus.ACTIVE_DOUBLE_PAIR
            }
            didBreakPair = stopsOnSpecialSquare
            move.tokenIds.forEach { tid ->
                val t = nextTokens.getValue(tid)
                nextTokens[tid] = t.copy(progress = move.toProgress, pairStatus = nextPairStatus)
            }
        } else {
            val movedId = move.tokenIds[0]
            val movedTok = nextTokens.getValue(movedId)
            if (didFinish) {
                nextTokens[movedId] = movedTok.copy(progress = 56, pairStatus = TokenPairStatus.FINISHED)
            } else {
                val friendlyAtDest = nextTokens.values.filter {
                    it.color == color && it.id != movedId && it.progress == move.toProgress
                }
                if (friendlyAtDest.size == 1) {
                    val allowPair = BoardGeometry.canFormDoublePairAtSquare(color, move.toProgress)
                    val sharedStatus = if (allowPair) TokenPairStatus.ACTIVE_DOUBLE_PAIR else TokenPairStatus.UNPAIRED_SHARED
                    nextTokens[movedId] = movedTok.copy(progress = move.toProgress, pairStatus = sharedStatus)
                    val partner = friendlyAtDest[0]
                    nextTokens[partner.id] = partner.copy(pairStatus = sharedStatus)
                } else {
                    nextTokens[movedId] = movedTok.copy(progress = move.toProgress, pairStatus = TokenPairStatus.SINGLE)
                }
            }
        }

        val nextPendingBonus = state.pendingBonusRoll || didCapture || didFinish
        val prevStats = state.stats.getValue(color)
        val nextStats = state.stats.toMutableMap().apply {
            put(
                color,
                prevStats.copy(
                    capturesMade = prevStats.capturesMade + if (didCapture) 1 else 0,
                    tokensCaptured = prevStats.tokensCaptured + move.willCaptureIds.size,
                    pairsFormed = prevStats.pairsFormed + if (move.willFormPair) 1 else 0
                )
            )
        }

        val finishedCount = nextTokens.values.count { it.color == color && it.progress == 56 }
        if (finishedCount == 4) {
            val others = state.players
                .filter { it.active && it.color != color }
                .map { it.color }
                .sortedByDescending { c ->
                    val toks = nextTokens.values.filter { it.color == c }
                    toks.count { it.progress == 56 } * 1000 + toks.sumOf { maxOf(0, it.progress) }
                }
            return state.copy(
                tokens = nextTokens,
                phase = TurnPhase.GAME_OVER,
                currentRoll = null,
                turnRolls = emptyList(),
                selectedRollId = null,
                pendingBonusRoll = false,
                legalMoves = emptyList(),
                winner = color,
                rankings = listOf(color) + others,
                stats = nextStats,
                statusMessage = "${activePlayer.name} wins MAGNETAR LUDO!"
            )
        }

        val updatedRolls = state.turnRolls.map {
            if (activeRollEntry != null && it.id == activeRollEntry.id) {
                it.copy(status = RollEntryStatus.USED)
            } else {
                it
            }
        }

        val movedSquares = if (move.kind == MoveKind.PAIR) roll / 2 else roll
        val actionPrefix = when {
            move.willCapturePair -> "${activePlayer.name}'s pair captured an enemy pair!"
            didCapture && move.kind == MoveKind.PAIR -> "${activePlayer.name}'s pair captured an opponent — pair stays active!"
            didCapture -> "${activePlayer.name} captured an opponent!"
            didFinish -> if (move.kind == MoveKind.PAIR) "${activePlayer.name}'s pair entered Home!" else "${activePlayer.name} brought an orb Home!"
            didBreakPair -> "${activePlayer.name}'s double pair stopped on a safe square and separated."
            move.willFormPair -> "${activePlayer.name} automatically formed a double stack!"
            move.kind == MoveKind.RELEASE -> "${activePlayer.name} deployed token #${nextTokens.getValue(move.tokenIds[0]).index + 1} from yard!"
            move.kind == MoveKind.PAIR -> "${activePlayer.name} moved double pair $movedSquares square${if (movedSquares == 1) "" else "s"}."
            else -> "${activePlayer.name} moved $roll."
        }

        return resolveRemainingTurnRolls(
            state = state,
            tokens = nextTokens,
            turnRolls = updatedRolls,
            pendingBonusRoll = nextPendingBonus,
            nextStats = nextStats,
            preferredRollId = null,
            actionPrefix = actionPrefix
        )
    }
}
