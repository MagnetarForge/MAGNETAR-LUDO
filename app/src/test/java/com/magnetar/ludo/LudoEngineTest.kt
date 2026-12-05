package com.magnetar.ludo

import com.magnetar.ludo.engine.LudoEngine
import com.magnetar.ludo.model.*
import org.junit.Assert.*
import org.junit.Test

class LudoEngineTest {

    private fun twoPlayerConfigs() = listOf(
        PlayerConfig(PlayerColor.RED, "Alex", active = true),
        PlayerConfig(PlayerColor.GREEN, "Green", active = false),
        PlayerConfig(PlayerColor.YELLOW, "Jordan", active = true),
        PlayerConfig(PlayerColor.BLUE, "Blue", active = false)
    )

    private fun fourPlayerConfigs() = listOf(
        PlayerConfig(PlayerColor.RED, "Red", active = true),
        PlayerConfig(PlayerColor.GREEN, "Green", active = true),
        PlayerConfig(PlayerColor.YELLOW, "Yellow", active = true),
        PlayerConfig(PlayerColor.BLUE, "Blue", active = true)
    )

    @Test
    fun testA_threeConsecutiveSixesAllowsThirdRollAndCancelsAllOnThirdSix() {
        var state = LudoEngine.createInitialState(twoPlayerConfigs())

        // 1st six -> saved, extra roll granted
        state = LudoEngine.applyDiceRoll(state, 6)
        assertEquals(PlayerColor.RED, LudoEngine.getActivePlayer(state).color)
        assertEquals(TurnPhase.AWAITING_ROLL, state.phase)
        assertEquals(1, state.consecutiveSixes)
        assertEquals(listOf(6), state.turnRolls.map { it.value })

        // 2nd six -> NOT a penalty; 3rd roll allowed
        state = LudoEngine.applyDiceRoll(state, 6)
        assertEquals(PlayerColor.RED, LudoEngine.getActivePlayer(state).color)
        assertEquals(TurnPhase.AWAITING_ROLL, state.phase)
        assertEquals(2, state.consecutiveSixes)
        assertEquals(listOf(6, 6), state.turnRolls.map { it.value })

        // 3rd six -> cancels all accumulated moves & passes turn
        state = LudoEngine.applyDiceRoll(state, 6)
        assertEquals(0, state.consecutiveSixes)
        assertTrue(state.turnRolls.isEmpty())
        assertTrue(state.legalMoves.isEmpty())
        assertEquals(PlayerColor.YELLOW, LudoEngine.getActivePlayer(state).color)
        assertTrue(state.statusMessage.contains("THREE CONSECUTIVE SIXES", ignoreCase = true))
        assertEquals(-1, state.tokens.getValue("red-0").progress)
    }

    @Test
    fun testG_threeConsecutiveSixesWithEligibleTokensCancelsAllMovement() {
        var state = LudoEngine.createInitialState(twoPlayerConfigs())
        val tokens = state.tokens.toMutableMap()
        tokens["red-0"] = tokens.getValue("red-0").copy(progress = 10)
        tokens["red-1"] = tokens.getValue("red-1").copy(progress = 20)
        state = state.copy(tokens = tokens)

        state = LudoEngine.applyDiceRoll(state, 6)
        state = LudoEngine.applyDiceRoll(state, 6)
        state = LudoEngine.applyDiceRoll(state, 6)

        assertEquals(PlayerColor.YELLOW, LudoEngine.getActivePlayer(state).color)
        assertTrue(state.turnRolls.isEmpty())
        assertEquals(10, state.tokens.getValue("red-0").progress)
        assertEquals(20, state.tokens.getValue("red-1").progress)
    }

    @Test
    fun testB_sixSixTwoRetainsAllThreeAndAppliesSeparately() {
        var state = LudoEngine.createInitialState(twoPlayerConfigs())
        state = LudoEngine.applyDiceRoll(state, 6)
        state = LudoEngine.applyDiceRoll(state, 6)
        state = LudoEngine.applyDiceRoll(state, 2)

        assertEquals(PlayerColor.RED, LudoEngine.getActivePlayer(state).color)
        assertEquals(TurnPhase.AWAITING_MOVE, state.phase)
        assertEquals(0, state.consecutiveSixes)
        assertEquals(listOf(6, 6, 2), state.turnRolls.map { it.value })

        state = LudoEngine.applyMove(state, "release:red-0")
        assertEquals(0, state.tokens.getValue("red-0").progress)
        assertEquals(TurnPhase.AWAITING_MOVE, state.phase)

        state = LudoEngine.applyMove(state, "release:red-1")
        assertEquals(0, state.tokens.getValue("red-1").progress)
        assertEquals(2, state.currentRoll)

        state = LudoEngine.applyMove(state, "single:red-0")
        assertEquals(2, state.tokens.getValue("red-0").progress)
        assertEquals(0, state.tokens.getValue("red-1").progress)
        assertEquals(PlayerColor.YELLOW, LudoEngine.getActivePlayer(state).color)
    }

    @Test
    fun testCD_sixTwoAndSixFourAllowSeparateTokenMovesInChosenOrder() {
        var state = LudoEngine.createInitialState(twoPlayerConfigs())
        val tokens = state.tokens.toMutableMap()
        tokens["red-1"] = tokens.getValue("red-1").copy(progress = 12)
        state = state.copy(tokens = tokens)

        state = LudoEngine.applyDiceRoll(state, 6)
        state = LudoEngine.applyDiceRoll(state, 2)
        assertEquals(listOf(6, 2), state.turnRolls.map { it.value })

        // Pick [2] first
        val secondRollId = state.turnRolls[1].id
        assertTrue(LudoEngine.isRollUsableNow(state, secondRollId))
        state = LudoEngine.selectPendingRoll(state, secondRollId)
        assertEquals(2, state.currentRoll)
        state = LudoEngine.applyMove(state, "single:red-1")
        assertEquals(14, state.tokens.getValue("red-1").progress)
        assertEquals(6, state.currentRoll)

        // Then [6]
        state = LudoEngine.applyMove(state, "release:red-0")
        assertEquals(0, state.tokens.getValue("red-0").progress)
        assertEquals(PlayerColor.YELLOW, LudoEngine.getActivePlayer(state).color)

        // TEST D: 6 -> 4 with active double pair at 5: 6 moves pair 3 squares onto STAR square 8 (breaks into UNPAIRED_SHARED),
        // then 4 moves an individual orb 4 squares (8 -> 12)
        var pairState = LudoEngine.createInitialState(twoPlayerConfigs())
        val pTokens = pairState.tokens.toMutableMap()
        pTokens["red-0"] = pTokens.getValue("red-0").copy(progress = 5, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        pTokens["red-1"] = pTokens.getValue("red-1").copy(progress = 5, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        pairState = pairState.copy(tokens = pTokens)

        pairState = LudoEngine.applyDiceRoll(pairState, 6)
        pairState = LudoEngine.applyDiceRoll(pairState, 4)
        pairState = LudoEngine.applyMove(pairState, "pair:red-0+red-1")
        assertEquals(8, pairState.tokens.getValue("red-0").progress)
        assertEquals(8, pairState.tokens.getValue("red-1").progress)
        assertEquals(TokenPairStatus.UNPAIRED_SHARED, pairState.tokens.getValue("red-0").pairStatus)

        pairState = LudoEngine.applyMove(pairState, "single:red-0")
        assertEquals(12, pairState.tokens.getValue("red-0").progress)
        assertEquals(TokenPairStatus.SINGLE, pairState.tokens.getValue("red-0").pairStatus)
        assertEquals(8, pairState.tokens.getValue("red-1").progress)
        assertEquals(TokenPairStatus.SINGLE, pairState.tokens.getValue("red-1").pairStatus)
        assertEquals(PlayerColor.YELLOW, LudoEngine.getActivePlayer(pairState).color)
    }

    @Test
    fun testEF_sixSixFiveAndOneSixTwoKeepTurnsIsolated() {
        var sE = LudoEngine.createInitialState(twoPlayerConfigs())
        sE = LudoEngine.applyDiceRoll(sE, 6)
        sE = LudoEngine.applyDiceRoll(sE, 6)
        sE = LudoEngine.applyDiceRoll(sE, 5)
        assertFalse(LudoEngine.isRollUsableNow(sE, sE.turnRolls[2].id))
        sE = LudoEngine.applyMove(sE, "release:red-0")
        assertTrue(LudoEngine.isRollUsableNow(sE, sE.turnRolls[2].id))
        sE = LudoEngine.applyMove(sE, "single:red-0")
        assertEquals(6, sE.tokens.getValue("red-0").progress)
        sE = LudoEngine.applyMove(sE, "single:red-0")
        assertEquals(11, sE.tokens.getValue("red-0").progress)
        assertEquals(PlayerColor.YELLOW, LudoEngine.getActivePlayer(sE).color)

        var sF = LudoEngine.createInitialState(twoPlayerConfigs())
        sF = LudoEngine.applyDiceRoll(sF, 1)
        assertEquals(PlayerColor.YELLOW, LudoEngine.getActivePlayer(sF).color)
        assertTrue(sF.turnRolls.isEmpty())
        sF = LudoEngine.applyDiceRoll(sF, 6)
        sF = LudoEngine.applyDiceRoll(sF, 2)
        assertEquals(listOf(6, 2), sF.turnRolls.map { it.value })
    }

    @Test
    fun automaticDoubleFormationAcrossAllFourColors() {
        PlayerColor.entries.forEachIndexed { turnIdx, color ->
            var state = LudoEngine.createInitialState(fourPlayerConfigs()).copy(currentTurnIndex = turnIdx)
            val tokens = state.tokens.toMutableMap()
            val prefix = color.name.lowercase()
            tokens["$prefix-0"] = tokens.getValue("$prefix-0").copy(progress = 7, pairStatus = TokenPairStatus.SINGLE)
            tokens["$prefix-1"] = tokens.getValue("$prefix-1").copy(progress = 3, pairStatus = TokenPairStatus.SINGLE)
            state = state.copy(tokens = tokens)

            state = LudoEngine.applyDiceRoll(state, 4)
            val move = state.legalMoves.first { it.tokenIds.contains("$prefix-1") }
            assertTrue(move.willFormPair)
            val after = LudoEngine.applyMove(state, move.id)
            assertEquals(7, after.tokens.getValue("$prefix-0").progress)
            assertEquals(7, after.tokens.getValue("$prefix-1").progress)
            assertEquals(TokenPairStatus.ACTIVE_DOUBLE_PAIR, after.tokens.getValue("$prefix-0").pairStatus)
            assertEquals(TokenPairStatus.ACTIVE_DOUBLE_PAIR, after.tokens.getValue("$prefix-1").pairStatus)
        }
    }

    @Test
    fun pairA_activePairLockedOnOddDiceNeverSplits() {
        var base = LudoEngine.createInitialState(twoPlayerConfigs())
        val tokens = base.tokens.toMutableMap()
        tokens["red-0"] = tokens.getValue("red-0").copy(progress = 10, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        tokens["red-1"] = tokens.getValue("red-1").copy(progress = 10, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        base = base.copy(tokens = tokens)

        listOf(1, 3, 5).forEach { oddRoll ->
            val rolled = LudoEngine.applyDiceRoll(base, oddRoll)
            assertEquals(PlayerColor.YELLOW, LudoEngine.getActivePlayer(rolled).color)
            assertTrue(rolled.legalMoves.isEmpty())
            assertEquals(10, rolled.tokens.getValue("red-0").progress)
            assertEquals(10, rolled.tokens.getValue("red-1").progress)
            assertEquals(TokenPairStatus.ACTIVE_DOUBLE_PAIR, rolled.tokens.getValue("red-0").pairStatus)
        }
    }

    @Test
    fun pairBCDE_evenPairHalfDistanceSingleFullDistanceAndMixedEligibility() {
        var base = LudoEngine.createInitialState(twoPlayerConfigs())
        val tokens = base.tokens.toMutableMap()
        tokens["red-0"] = tokens.getValue("red-0").copy(progress = 10, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        tokens["red-1"] = tokens.getValue("red-1").copy(progress = 10, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        tokens["red-2"] = tokens.getValue("red-2").copy(progress = 2, pairStatus = TokenPairStatus.SINGLE)
        base = base.copy(tokens = tokens)

        mapOf(2 to 1, 4 to 2, 6 to 3).forEach { (evenRoll, expectedSteps) ->
            var rolled = LudoEngine.applyDiceRoll(base, evenRoll)
            if (evenRoll == 6) {
                rolled = LudoEngine.applyDiceRoll(rolled, 1)
                rolled = LudoEngine.selectPendingRoll(rolled, rolled.turnRolls[0].id)
            }
            val pairMove = rolled.legalMoves.firstOrNull { it.kind == MoveKind.PAIR }
            assertNotNull(pairMove)
            assertEquals(10 + expectedSteps, pairMove!!.toProgress)
            assertEquals(((11)..(10 + expectedSteps)).toList(), LudoEngine.computeMoveStepPath(pairMove))
        }

        listOf(3, 5).forEach { oddRoll ->
            val rolled = LudoEngine.applyDiceRoll(base, oddRoll)
            assertEquals(1, rolled.legalMoves.size)
            assertEquals("single:red-2", rolled.legalMoves[0].id)
            assertEquals(2 + oddRoll, rolled.legalMoves[0].toProgress)
        }

        val roll4 = LudoEngine.applyDiceRoll(base, 4)
        val singleMove = roll4.legalMoves.first { it.kind == MoveKind.SINGLE }
        val pairMove = roll4.legalMoves.first { it.kind == MoveKind.PAIR }
        assertEquals(6, singleMove.toProgress)
        assertEquals(12, pairMove.toProgress)
    }

    @Test
    fun specialABC_blueTokensPairOnlyOnOrdinarySquaresNeverStarOrArrow() {
        // A: Blue meets on ordinary path square 4 (global 43)
        var sA = LudoEngine.createInitialState(fourPlayerConfigs()).copy(currentTurnIndex = 3)
        val tA = sA.tokens.toMutableMap()
        tA["blue-0"] = tA.getValue("blue-0").copy(progress = 4, pairStatus = TokenPairStatus.SINGLE)
        tA["blue-1"] = tA.getValue("blue-1").copy(progress = 1, pairStatus = TokenPairStatus.SINGLE)
        sA = LudoEngine.applyDiceRoll(sA.copy(tokens = tA), 3)
        val moveA = sA.legalMoves.first { it.id == "single:blue-1" }
        assertTrue(moveA.willFormPair)
        sA = LudoEngine.applyMove(sA, moveA.id)
        assertEquals(TokenPairStatus.ACTIVE_DOUBLE_PAIR, sA.tokens.getValue("blue-0").pairStatus)
        assertTrue(LudoEngine.hasEnemyPairAtGlobalIndex(sA.tokens, PlayerColor.RED, 43))

        // B: Blue meets on STAR square 8 (global 47) -> no pair, no blockade
        var sB = LudoEngine.createInitialState(fourPlayerConfigs()).copy(currentTurnIndex = 3)
        val tB = sB.tokens.toMutableMap()
        tB["blue-0"] = tB.getValue("blue-0").copy(progress = 8, pairStatus = TokenPairStatus.SINGLE)
        tB["blue-1"] = tB.getValue("blue-1").copy(progress = 5, pairStatus = TokenPairStatus.SINGLE)
        sB = LudoEngine.applyDiceRoll(sB.copy(tokens = tB), 3)
        val moveB = sB.legalMoves.first { it.id == "single:blue-1" }
        assertFalse(moveB.willFormPair)
        sB = LudoEngine.applyMove(sB, moveB.id)
        assertEquals(TokenPairStatus.UNPAIRED_SHARED, sB.tokens.getValue("blue-0").pairStatus)
        assertEquals(TokenPairStatus.UNPAIRED_SHARED, sB.tokens.getValue("blue-1").pairStatus)
        assertFalse(LudoEngine.hasEnemyPairAtGlobalIndex(sB.tokens, PlayerColor.RED, 47))

        // C: Blue meets on ARROW square 13 (global 0) -> no pair, no blockade
        var sC = LudoEngine.createInitialState(fourPlayerConfigs()).copy(currentTurnIndex = 3)
        val tC = sC.tokens.toMutableMap()
        tC["blue-0"] = tC.getValue("blue-0").copy(progress = 13, pairStatus = TokenPairStatus.SINGLE)
        tC["blue-1"] = tC.getValue("blue-1").copy(progress = 10, pairStatus = TokenPairStatus.SINGLE)
        sC = LudoEngine.applyDiceRoll(sC.copy(tokens = tC), 3)
        val moveC = sC.legalMoves.first { it.id == "single:blue-1" }
        assertFalse(moveC.willFormPair)
        sC = LudoEngine.applyMove(sC, moveC.id)
        assertEquals(TokenPairStatus.UNPAIRED_SHARED, sC.tokens.getValue("blue-0").pairStatus)
        assertEquals(TokenPairStatus.UNPAIRED_SHARED, sC.tokens.getValue("blue-1").pairStatus)
        assertFalse(LudoEngine.hasEnemyPairAtGlobalIndex(sC.tokens, PlayerColor.RED, 0))
    }

    @Test
    fun specialDEFG_pairBreaksStoppingOnStarOrArrowAndRemainsPairedPassingOver() {
        // D: Stop ON STAR 8 -> breaks
        var sD = LudoEngine.createInitialState(fourPlayerConfigs()).copy(currentTurnIndex = 3)
        val tD = sD.tokens.toMutableMap()
        tD["blue-0"] = tD.getValue("blue-0").copy(progress = 6, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        tD["blue-1"] = tD.getValue("blue-1").copy(progress = 6, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        sD = LudoEngine.applyDiceRoll(sD.copy(tokens = tD), 4)
        sD = LudoEngine.applyMove(sD, "pair:blue-0+blue-1")
        assertEquals(8, sD.tokens.getValue("blue-0").progress)
        assertEquals(TokenPairStatus.UNPAIRED_SHARED, sD.tokens.getValue("blue-0").pairStatus)
        assertEquals(TokenPairStatus.UNPAIRED_SHARED, sD.tokens.getValue("blue-1").pairStatus)

        // E: Stop ON ARROW 13 -> breaks
        var sE = LudoEngine.createInitialState(fourPlayerConfigs()).copy(currentTurnIndex = 3)
        val tE = sE.tokens.toMutableMap()
        tE["blue-0"] = tE.getValue("blue-0").copy(progress = 10, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        tE["blue-1"] = tE.getValue("blue-1").copy(progress = 10, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        sE = LudoEngine.applyDiceRoll(sE.copy(tokens = tE), 6)
        sE = LudoEngine.applyDiceRoll(sE, 1)
        sE = LudoEngine.selectPendingRoll(sE, sE.turnRolls[0].id)
        sE = LudoEngine.applyMove(sE, "pair:blue-0+blue-1")
        assertEquals(13, sE.tokens.getValue("blue-0").progress)
        assertEquals(TokenPairStatus.UNPAIRED_SHARED, sE.tokens.getValue("blue-0").pairStatus)
        assertEquals(TokenPairStatus.UNPAIRED_SHARED, sE.tokens.getValue("blue-1").pairStatus)

        // F: Pass OVER STAR 8 to ordinary 9 -> remains paired
        var sF = LudoEngine.createInitialState(fourPlayerConfigs()).copy(currentTurnIndex = 3)
        val tF = sF.tokens.toMutableMap()
        tF["blue-0"] = tF.getValue("blue-0").copy(progress = 7, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        tF["blue-1"] = tF.getValue("blue-1").copy(progress = 7, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        sF = LudoEngine.applyDiceRoll(sF.copy(tokens = tF), 4)
        sF = LudoEngine.applyMove(sF, "pair:blue-0+blue-1")
        assertEquals(9, sF.tokens.getValue("blue-0").progress)
        assertEquals(TokenPairStatus.ACTIVE_DOUBLE_PAIR, sF.tokens.getValue("blue-0").pairStatus)

        // G: Pass OVER ARROW 13 to ordinary 14 -> remains paired
        var sG = LudoEngine.createInitialState(fourPlayerConfigs()).copy(currentTurnIndex = 3)
        val tG = sG.tokens.toMutableMap()
        tG["blue-0"] = tG.getValue("blue-0").copy(progress = 12, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        tG["blue-1"] = tG.getValue("blue-1").copy(progress = 12, pairStatus = TokenPairStatus.ACTIVE_DOUBLE_PAIR)
        sG = LudoEngine.applyDiceRoll(sG.copy(tokens = tG), 4)
        sG = LudoEngine.applyMove(sG, "pair:blue-0+blue-1")
        assertEquals(14, sG.tokens.getValue("blue-0").progress)
        assertEquals(TokenPairStatus.ACTIVE_DOUBLE_PAIR, sG.tokens.getValue("blue-0").pairStatus)
    }

    @Test
    fun specialHIJ_specialSquareTokensNeverAutoPairAndKeepImmutableIndices() {
        var sH = LudoEngine.createInitialState(fourPlayerConfigs()).copy(currentTurnIndex = 3)
        val tH = sH.tokens.toMutableMap()
        tH["blue-0"] = tH.getValue("blue-0").copy(progress = 8, pairStatus = TokenPairStatus.UNPAIRED_SHARED)
        tH["blue-1"] = tH.getValue("blue-1").copy(progress = 8, pairStatus = TokenPairStatus.UNPAIRED_SHARED)
        tH["blue-2"] = tH.getValue("blue-2").copy(progress = 2, pairStatus = TokenPairStatus.SINGLE)
        sH = LudoEngine.applyDiceRoll(sH.copy(tokens = tH), 3)
        sH = LudoEngine.applyMove(sH, "single:blue-2")
        assertEquals(TokenPairStatus.UNPAIRED_SHARED, sH.tokens.getValue("blue-0").pairStatus)
        assertEquals(TokenPairStatus.UNPAIRED_SHARED, sH.tokens.getValue("blue-1").pairStatus)
        assertEquals(0, LudoEngine.computeLegalMoves(sH, PlayerColor.BLUE, 4).count { it.kind == MoveKind.PAIR })
        assertEquals(0, sH.tokens.getValue("blue-0").index)
        assertEquals(1, sH.tokens.getValue("blue-1").index)
        assertEquals(2, sH.tokens.getValue("blue-2").index)
    }
}
