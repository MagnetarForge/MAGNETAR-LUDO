import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDiceRoll,
  applyMove,
  computeLegalMoves,
  computeMoveStepPath,
  createInitialGameState,
  getActivePlayer,
  getFriendlyTokensAtProgress,
  hasEnemyPairAtGlobalIndex,
  isRollUsableNow,
  selectPendingRoll,
} from './rules';
import { GameState, PlayerConfig } from './types';

const FOUR_PLAYERS: PlayerConfig[] = [
  { color: 'red', name: 'Red Player', active: true },
  { color: 'green', name: 'Green Player', active: true },
  { color: 'yellow', name: 'Yellow Player', active: true },
  { color: 'blue', name: 'Blue Player', active: true },
];

const TWO_PLAYERS: PlayerConfig[] = [
  { color: 'red', name: 'Alex', active: true },
  { color: 'green', name: 'Green', active: false },
  { color: 'yellow', name: 'Jordan', active: true },
  { color: 'blue', name: 'Blue', active: false },
];

function setupState(): GameState {
  return createInitialGameState(TWO_PLAYERS);
}

function setupFourPlayerState(): GameState {
  return createInitialGameState(FOUR_PLAYERS);
}

function setActivePair(state: GameState, idA: string, idB: string, progress: number): void {
  state.tokens[idA] = { ...state.tokens[idA], progress, pairStatus: 'active_double_pair' };
  state.tokens[idB] = { ...state.tokens[idB], progress, pairStatus: 'active_double_pair' };
}

test('TEST A (Sixes): 6 -> 6 -> 6 allows 3rd roll, cancels all three on 3rd six, moves nothing, passes turn', () => {
  let state = setupState();
  assert.equal(getActivePlayer(state).color, 'red');

  state = applyDiceRoll(state, 6);
  assert.equal(getActivePlayer(state).color, 'red');
  assert.equal(state.phase, 'awaiting_roll');
  assert.equal(state.consecutiveSixes, 1);
  assert.deepEqual(state.turnRolls.map((r) => r.value), [6]);

  state = applyDiceRoll(state, 6);
  assert.equal(getActivePlayer(state).color, 'red');
  assert.equal(state.phase, 'awaiting_roll');
  assert.equal(state.consecutiveSixes, 2);
  assert.deepEqual(state.turnRolls.map((r) => r.value), [6, 6]);

  state = applyDiceRoll(state, 6);
  assert.equal(getActivePlayer(state).color, 'yellow');
  assert.equal(state.phase, 'awaiting_roll');
  assert.equal(state.consecutiveSixes, 0);
  assert.equal(state.turnRolls.length, 0);
  assert.equal(state.legalMoves.length, 0);
  assert.equal(state.lastEvent?.type, 'three_sixes');
  assert.match(state.lastEvent?.message ?? '', /THREE CONSECUTIVE SIXES/i);

  for (let i = 0; i < 4; i++) {
    assert.equal(state.tokens[`red-${i}`].progress, -1);
  }
});

test('TEST G (Sixes): three consecutive sixes while tokens are eligible on board moves nothing and passes turn', () => {
  let state = setupState();
  state.tokens['red-0'].progress = 10;
  state.tokens['red-1'].progress = 20;

  state = applyDiceRoll(state, 6);
  state = applyDiceRoll(state, 6);
  state = applyDiceRoll(state, 6);

  assert.equal(getActivePlayer(state).color, 'yellow');
  assert.equal(state.turnRolls.length, 0);
  assert.equal(state.legalMoves.length, 0);
  assert.equal(state.tokens['red-0'].progress, 10);
  assert.equal(state.tokens['red-1'].progress, 20);
});

test('TEST B (Sixes): 6 -> 6 -> 2 allows 3rd roll, no penalty, and allows 3 separate legal token moves', () => {
  let state = setupState();
  state = applyDiceRoll(state, 6);
  state = applyDiceRoll(state, 6);
  state = applyDiceRoll(state, 2);

  assert.equal(getActivePlayer(state).color, 'red');
  assert.equal(state.phase, 'awaiting_move');
  assert.deepEqual(state.turnRolls.map((r) => r.value), [6, 6, 2]);

  // Move 1 (first 6): release red-0 onto 0
  state = applyMove(state, 'release:red-0');
  assert.equal(state.tokens['red-0'].progress, 0);

  // Move 2 (second 6): move red-0 by 6 squares to 6
  state = applyMove(state, 'single:red-0');
  assert.equal(state.tokens['red-0'].progress, 6);
  assert.equal(state.currentRoll, 2);

  // Move 3 (2): move red-0 by 2 squares to 8
  state = applyMove(state, 'single:red-0');
  assert.equal(state.tokens['red-0'].progress, 8);
  assert.equal(getActivePlayer(state).color, 'yellow');
  assert.equal(state.phase, 'awaiting_roll');
});

test('TEST C (Sixes): 6 -> 2 retains both rolls independently and lets player move separate tokens in either order', () => {
  let state = setupState();
  state.tokens['red-1'].progress = 12;

  state = applyDiceRoll(state, 6);
  state = applyDiceRoll(state, 2);
  assert.equal(state.phase, 'awaiting_move');
  assert.deepEqual(state.turnRolls.map((r) => r.value), [6, 2]);

  const secondRollId = state.turnRolls[1].id;
  assert.equal(isRollUsableNow(state, secondRollId), true);
  state = selectPendingRoll(state, secondRollId);
  assert.equal(state.currentRoll, 2);

  state = applyMove(state, 'single:red-1');
  assert.equal(state.tokens['red-1'].progress, 14);
  assert.equal(state.currentRoll, 6);

  state = applyMove(state, 'release:red-0');
  assert.equal(state.tokens['red-0'].progress, 0);
  assert.equal(getActivePlayer(state).color, 'yellow');
});

test('TEST D & E (Sixes): 6 -> 4 with pair stopping on Star square breaks pair + 6 -> 6 -> 5 unlocking board moves', () => {
  // 6 -> 4 with active pair at 5: 6 moves pair +3 (5 -> 8, STAR square) and breaks into unpaired_shared;
  // remaining [4] lets either independent token move +4 (8 -> 12)
  let sD = setupState();
  setActivePair(sD, 'red-0', 'red-1', 5);
  sD = applyDiceRoll(sD, 6);
  sD = applyDiceRoll(sD, 4);
  sD = applyMove(sD, 'pair:red-0+red-1');
  assert.equal(sD.tokens['red-0'].progress, 8);
  assert.equal(sD.tokens['red-1'].progress, 8);
  assert.equal(sD.tokens['red-0'].pairStatus, 'unpaired_shared');
  assert.equal(sD.tokens['red-1'].pairStatus, 'unpaired_shared');

  // Remaining [4] offers individual single moves of 4 squares
  assert.equal(sD.currentRoll, 4);
  assert.equal(sD.legalMoves.some((m) => m.id === 'single:red-0' && m.toProgress === 12), true);
  sD = applyMove(sD, 'single:red-0');
  assert.equal(sD.tokens['red-0'].progress, 12);
  assert.equal(sD.tokens['red-1'].progress, 8);
  assert.equal(sD.tokens['red-1'].pairStatus, 'single');
  assert.equal(getActivePlayer(sD).color, 'yellow');

  // 6 -> 6 -> 5 from yard unlocks [5] after [6] deploys
  let sE = setupState();
  sE = applyDiceRoll(sE, 6);
  sE = applyDiceRoll(sE, 6);
  sE = applyDiceRoll(sE, 5);
  assert.equal(isRollUsableNow(sE, sE.turnRolls[2].id), false);
  sE = applyMove(sE, 'release:red-0');
  assert.equal(isRollUsableNow(sE, sE.turnRolls[2].id), true);
  sE = applyMove(sE, 'single:red-0');
  sE = applyMove(sE, 'single:red-0');
  assert.equal(sE.tokens['red-0'].progress, 11);
  assert.equal(getActivePlayer(sE).color, 'yellow');
});

test('TEST F (Sixes): 1 -> 6 -> 2 keeps turns strictly isolated', () => {
  let state = setupState();
  state = applyDiceRoll(state, 1);
  assert.equal(getActivePlayer(state).color, 'yellow');
  assert.equal(state.turnRolls.length, 0);

  state = applyDiceRoll(state, 6);
  assert.equal(getActivePlayer(state).color, 'yellow');
  assert.equal(state.phase, 'awaiting_roll');
  state = applyDiceRoll(state, 2);
  assert.equal(getActivePlayer(state).color, 'yellow');
  assert.equal(state.phase, 'awaiting_move');
  assert.deepEqual(state.turnRolls.map((r) => r.value), [6, 2]);
});

test('cannot roll again while saved movement results are unresolved; bonus roll waits until sequence completes', () => {
  let state = setupState();
  state.tokens['red-0'].progress = 4;
  state.tokens['yellow-0'].progress = 36; // global 10

  state = applyDiceRoll(state, 6);
  state = applyDiceRoll(state, 2);
  const ignoredRoll = applyDiceRoll(state, 5);
  assert.deepEqual(ignoredRoll, state);

  state = applyMove(state, 'single:red-0');
  assert.equal(state.tokens['yellow-0'].progress, -1);
  assert.equal(state.tokens['yellow-0'].pairStatus, 'captured');
  assert.equal(state.phase, 'awaiting_move');
  assert.equal(state.pendingBonusRoll, true);

  state = applyMove(state, 'single:red-0');
  assert.equal(state.tokens['red-0'].progress, 12);
  assert.equal(getActivePlayer(state).color, 'red');
  assert.equal(state.phase, 'awaiting_roll');
  assert.equal(state.pendingBonusRoll, false);
});

test('impossible leftover roll is cleanly skipped without getting stuck', () => {
  let state = setupState();
  state.tokens['red-0'] = { ...state.tokens['red-0'], progress: 56, pairStatus: 'finished' };
  state.tokens['red-1'] = { ...state.tokens['red-1'], progress: 56, pairStatus: 'finished' };
  state.tokens['red-2'] = { ...state.tokens['red-2'], progress: 56, pairStatus: 'finished' };
  state.tokens['red-3'] = { ...state.tokens['red-3'], progress: 53, pairStatus: 'single' };

  state = applyDiceRoll(state, 6);
  state = applyDiceRoll(state, 2);
  assert.equal(state.currentRoll, 2);
  state = applyMove(state, 'single:red-3');
  assert.equal(state.tokens['red-3'].progress, 55);
  assert.equal(getActivePlayer(state).color, 'yellow');
});

test('automatic double token formation across all four player colors on ordinary path squares', () => {
  for (let turnIdx = 0; turnIdx < 4; turnIdx++) {
    let state = setupFourPlayerState();
    state = { ...state, currentTurnIndex: turnIdx };
    const active = getActivePlayer(state).color;
    const tok0 = `${active}-0`;
    const tok1 = `${active}-1`;
    state.tokens[tok0].progress = 7;
    state.tokens[tok1].progress = 3;

    state = applyDiceRoll(state, 4);
    const move = state.legalMoves.find((m) => m.tokenIds.includes(tok1));
    assert.ok(move);
    assert.equal(move.willFormPair, true);

    const after = applyMove(state, move.id);
    assert.equal(after.tokens[tok0].progress, 7);
    assert.equal(after.tokens[tok1].progress, 7);
    assert.equal(after.tokens[tok0].pairStatus, 'active_double_pair');
    assert.equal(after.tokens[tok1].pairStatus, 'active_double_pair');
    assert.equal(getFriendlyTokensAtProgress(after.tokens, active, 7).length, 2);
  }
});

test('PAIR A & B: single token + active double pair on odd dice (3 and 5) allows ONLY single token', () => {
  for (const oddRoll of [3, 5]) {
    const state = setupState();
    setActivePair(state, 'red-0', 'red-1', 4);
    state.tokens['red-2'] = { ...state.tokens['red-2'], progress: 10, pairStatus: 'single' };

    const rolled = applyDiceRoll(state, oddRoll);
    assert.equal(getActivePlayer(rolled).color, 'red');
    assert.equal(rolled.phase, 'awaiting_move');
    assert.equal(rolled.legalMoves.length, 1);
    assert.equal(rolled.legalMoves[0].id, 'single:red-2');
    assert.equal(rolled.legalMoves[0].toProgress, 10 + oddRoll);
    assert.equal(rolled.legalMoves.some((m) => m.kind === 'pair'), false);
    assert.equal(rolled.legalMoves.some((m) => m.tokenIds.includes('red-0')), false);
    assert.equal(rolled.legalMoves.some((m) => m.tokenIds.includes('red-1')), false);
  }
});

test('PAIR C, D, E: active double pair only on odd dice (1, 3, 5) has zero moves and never splits', () => {
  for (const oddRoll of [1, 3, 5]) {
    const state = setupState();
    setActivePair(state, 'red-0', 'red-1', 4);

    assert.equal(computeLegalMoves(state, 'red', oddRoll).length, 0);

    const afterRoll = applyDiceRoll(state, oddRoll);
    assert.equal(getActivePlayer(afterRoll).color, 'yellow');
    assert.equal(afterRoll.phase, 'awaiting_roll');
    assert.equal(afterRoll.tokens['red-0'].progress, 4);
    assert.equal(afterRoll.tokens['red-1'].progress, 4);
    assert.equal(afterRoll.tokens['red-0'].pairStatus, 'active_double_pair');
    assert.equal(afterRoll.tokens['red-1'].pairStatus, 'active_double_pair');
  }
});

test('PAIR F, G, H: active double pair on even dice (2->1, 4->2, 6->3) moves both tokens together half distance', () => {
  for (const [evenRoll, expectedSteps] of [
    [2, 1],
    [4, 2],
    [6, 3],
  ] as const) {
    const state = setupState();
    setActivePair(state, 'red-0', 'red-1', 10);

    let rolled = applyDiceRoll(state, evenRoll);
    if (evenRoll === 6) {
      rolled = applyDiceRoll(rolled, 1);
      rolled = selectPendingRoll(rolled, rolled.turnRolls[0].id);
    }

    const pairMoves = rolled.legalMoves.filter((m) => m.kind === 'pair');
    assert.equal(pairMoves.length, 1);
    assert.equal(
      rolled.legalMoves.some(
        (m) => m.kind === 'single' && (m.tokenIds.includes('red-0') || m.tokenIds.includes('red-1'))
      ),
      false
    );
    const pairMove = pairMoves[0];
    assert.equal(pairMove.kind, 'pair');
    assert.deepEqual(pairMove.tokenIds, ['red-0', 'red-1']);
    assert.equal(pairMove.toProgress, 10 + expectedSteps);
    assert.deepEqual(
      computeMoveStepPath(pairMove),
      Array.from({ length: expectedSteps }, (_, i) => 11 + i)
    );
  }
});

test('PAIR J: capturing enemy on ordinary square keeps attacking double pair combined & active', () => {
  let state = setupState();
  setActivePair(state, 'red-0', 'red-1', 4);
  state.tokens['yellow-0'] = { ...state.tokens['yellow-0'], progress: 32, pairStatus: 'single' }; // global 6 = Red 6

  state = applyDiceRoll(state, 4);
  const pairMove = state.legalMoves.find((m) => m.kind === 'pair');
  assert.ok(pairMove);
  assert.deepEqual(pairMove.willCaptureIds, ['yellow-0']);

  state = applyMove(state, pairMove.id);
  assert.equal(state.tokens['yellow-0'].progress, -1);
  assert.equal(state.tokens['yellow-0'].pairStatus, 'captured');
  assert.equal(state.tokens['red-0'].progress, 6);
  assert.equal(state.tokens['red-1'].progress, 6);
  assert.equal(state.tokens['red-0'].pairStatus, 'active_double_pair');
  assert.equal(state.tokens['red-1'].pairStatus, 'active_double_pair');
  assert.equal(getActivePlayer(state).color, 'red');
});

test('blockades, pair-vs-pair capture, exact finish & win', () => {
  const state = setupState();
  setActivePair(state, 'red-0', 'red-1', 4); // Global 4
  setActivePair(state, 'yellow-0', 'yellow-1', 28); // Yellow 30 = Global 4

  let play = { ...state, currentTurnIndex: 2 };
  play = applyDiceRoll(play, 4);
  const pairCap = play.legalMoves.find((m) => m.kind === 'pair');
  assert.ok(pairCap);
  assert.equal(pairCap.willCapturePair, true);

  const afterCap = applyMove(play, pairCap.id);
  assert.equal(afterCap.tokens['red-0'].progress, -1);
  assert.equal(afterCap.tokens['red-1'].progress, -1);
  assert.equal(afterCap.tokens['red-0'].pairStatus, 'captured');
  assert.equal(afterCap.tokens['yellow-0'].pairStatus, 'active_double_pair');
  assert.equal(getActivePlayer(afterCap).color, 'yellow');

  let winState = setupState();
  winState.tokens['red-0'] = { ...winState.tokens['red-0'], progress: 56, pairStatus: 'finished' };
  winState.tokens['red-1'] = { ...winState.tokens['red-1'], progress: 56, pairStatus: 'finished' };
  winState.tokens['red-2'] = { ...winState.tokens['red-2'], progress: 56, pairStatus: 'finished' };
  winState.tokens['red-3'] = { ...winState.tokens['red-3'], progress: 54, pairStatus: 'single' };
  winState = applyDiceRoll(winState, 2);
  winState = applyMove(winState, winState.legalMoves[0].id);
  assert.equal(winState.phase, 'game_over');
  assert.equal(winState.winner, 'red');
});

// =====================================================================
// REQUIRED SPECIAL SQUARE & TOKEN NUMBERING TESTS (A through J)
// =====================================================================

test('SPECIAL A, B, C: Blue tokens pair on ordinary square, NEVER on STAR or ARROW squares', () => {
  // A: Two blue tokens meet on ordinary path square (Blue progress 4 -> global 43)
  let sA = setupFourPlayerState();
  sA = { ...sA, currentTurnIndex: 3 }; // Blue
  sA.tokens['blue-0'] = { ...sA.tokens['blue-0'], progress: 4, pairStatus: 'single' };
  sA.tokens['blue-1'] = { ...sA.tokens['blue-1'], progress: 1, pairStatus: 'single' };
  sA = applyDiceRoll(sA, 3);
  const moveA = sA.legalMoves.find((m) => m.id === 'single:blue-1');
  assert.ok(moveA);
  assert.equal(moveA.willFormPair, true);
  sA = applyMove(sA, moveA.id);
  assert.equal(sA.tokens['blue-0'].pairStatus, 'active_double_pair');
  assert.equal(sA.tokens['blue-1'].pairStatus, 'active_double_pair');
  assert.equal(hasEnemyPairAtGlobalIndex(sA.tokens, 'red', 43), true);

  // B: Two blue tokens meet on STAR square (Blue progress 8 -> global 47 Star Safe)
  let sB = setupFourPlayerState();
  sB = { ...sB, currentTurnIndex: 3 }; // Blue
  sB.tokens['blue-0'] = { ...sB.tokens['blue-0'], progress: 8, pairStatus: 'single' };
  sB.tokens['blue-1'] = { ...sB.tokens['blue-1'], progress: 5, pairStatus: 'single' };
  sB = applyDiceRoll(sB, 3);
  const moveB = sB.legalMoves.find((m) => m.id === 'single:blue-1');
  assert.ok(moveB);
  assert.equal(moveB.willFormPair, false);
  sB = applyMove(sB, moveB.id);
  assert.equal(sB.tokens['blue-0'].progress, 8);
  assert.equal(sB.tokens['blue-1'].progress, 8);
  assert.equal(sB.tokens['blue-0'].pairStatus, 'unpaired_shared');
  assert.equal(sB.tokens['blue-1'].pairStatus, 'unpaired_shared');
  assert.equal(hasEnemyPairAtGlobalIndex(sB.tokens, 'red', 47), false);

  // C: Two blue tokens meet on ARROW square (Blue progress 0 -> global 39 Arrow start; and progress 13 -> global 0 Arrow)
  let sC = setupFourPlayerState();
  sC = { ...sC, currentTurnIndex: 3 }; // Blue
  sC.tokens['blue-0'] = { ...sC.tokens['blue-0'], progress: 0, pairStatus: 'single' };
  sC = applyDiceRoll(sC, 6);
  sC = applyDiceRoll(sC, 2);
  const relC = sC.legalMoves.find((m) => m.id === 'release:blue-1');
  assert.ok(relC);
  assert.equal(relC.willFormPair, false);
  sC = applyMove(sC, relC.id);
  assert.equal(sC.tokens['blue-0'].pairStatus, 'unpaired_shared');
  assert.equal(sC.tokens['blue-1'].pairStatus, 'unpaired_shared');
  assert.equal(hasEnemyPairAtGlobalIndex(sC.tokens, 'red', 39), false);

  // Also test landing on opponent's ARROW square (Blue progress 13 -> global 0 Red Arrow)
  let sC2 = setupFourPlayerState();
  sC2 = { ...sC2, currentTurnIndex: 3 }; // Blue
  sC2.tokens['blue-0'] = { ...sC2.tokens['blue-0'], progress: 13, pairStatus: 'single' };
  sC2.tokens['blue-1'] = { ...sC2.tokens['blue-1'], progress: 10, pairStatus: 'single' };
  sC2 = applyDiceRoll(sC2, 3);
  const moveC2 = sC2.legalMoves.find((m) => m.id === 'single:blue-1');
  assert.ok(moveC2);
  assert.equal(moveC2.willFormPair, false);
  sC2 = applyMove(sC2, moveC2.id);
  assert.equal(sC2.tokens['blue-0'].pairStatus, 'unpaired_shared');
  assert.equal(sC2.tokens['blue-1'].pairStatus, 'unpaired_shared');
  assert.equal(hasEnemyPairAtGlobalIndex(sC2.tokens, 'red', 0), false);
});

test('SPECIAL D & E: Blue double pair breaks automatically when stopping on STAR or ARROW square', () => {
  // D: Pair at Blue 6 moves 4 -> 2 squares to Blue 8 (STAR square global 47) -> breaks automatically
  let sD = setupFourPlayerState();
  sD = { ...sD, currentTurnIndex: 3 }; // Blue
  setActivePair(sD, 'blue-0', 'blue-1', 6);
  sD = applyDiceRoll(sD, 4);
  sD = applyMove(sD, 'pair:blue-0+blue-1');
  assert.equal(sD.tokens['blue-0'].progress, 8);
  assert.equal(sD.tokens['blue-1'].progress, 8);
  assert.equal(sD.tokens['blue-0'].pairStatus, 'unpaired_shared');
  assert.equal(sD.tokens['blue-1'].pairStatus, 'unpaired_shared');
  assert.equal(sD.lastEvent?.type, 'pair_broken');
  assert.equal(hasEnemyPairAtGlobalIndex(sD.tokens, 'red', 47), false);

  // E: Pair at Blue 10 moves 6 -> 3 squares to Blue 13 (ARROW square global 0) -> breaks automatically
  let sE = setupFourPlayerState();
  sE = { ...sE, currentTurnIndex: 3 }; // Blue
  setActivePair(sE, 'blue-0', 'blue-1', 10);
  sE = applyDiceRoll(sE, 6);
  sE = applyDiceRoll(sE, 1);
  sE = selectPendingRoll(sE, sE.turnRolls[0].id);
  sE = applyMove(sE, 'pair:blue-0+blue-1');
  assert.equal(sE.tokens['blue-0'].progress, 13);
  assert.equal(sE.tokens['blue-1'].progress, 13);
  assert.equal(sE.tokens['blue-0'].pairStatus, 'unpaired_shared');
  assert.equal(sE.tokens['blue-1'].pairStatus, 'unpaired_shared');
  assert.equal(sE.lastEvent?.type, 'pair_broken');
  assert.equal(hasEnemyPairAtGlobalIndex(sE.tokens, 'red', 0), false);
});

test('SPECIAL F & G: Blue double pair passing OVER STAR or ARROW square and stopping on ordinary square remains paired', () => {
  // F: Blue pair at 7 rolls 4 -> passes over STAR (8) and stops on ordinary 9 (global 48) -> REMAINS PAIRED
  let sF = setupFourPlayerState();
  sF = { ...sF, currentTurnIndex: 3 }; // Blue
  setActivePair(sF, 'blue-0', 'blue-1', 7);
  sF = applyDiceRoll(sF, 4);
  sF = applyMove(sF, 'pair:blue-0+blue-1');
  assert.equal(sF.tokens['blue-0'].progress, 9);
  assert.equal(sF.tokens['blue-1'].progress, 9);
  assert.equal(sF.tokens['blue-0'].pairStatus, 'active_double_pair');
  assert.equal(sF.tokens['blue-1'].pairStatus, 'active_double_pair');
  assert.equal(hasEnemyPairAtGlobalIndex(sF.tokens, 'red', 48), true);

  // G: Blue pair at 12 rolls 4 -> passes over ARROW (13) and stops on ordinary 14 (global 1) -> REMAINS PAIRED
  let sG = setupFourPlayerState();
  sG = { ...sG, currentTurnIndex: 3 }; // Blue
  setActivePair(sG, 'blue-0', 'blue-1', 12);
  sG = applyDiceRoll(sG, 4);
  sG = applyMove(sG, 'pair:blue-0+blue-1');
  assert.equal(sG.tokens['blue-0'].progress, 14);
  assert.equal(sG.tokens['blue-1'].progress, 14);
  assert.equal(sG.tokens['blue-0'].pairStatus, 'active_double_pair');
  assert.equal(sG.tokens['blue-1'].pairStatus, 'active_double_pair');
  assert.equal(hasEnemyPairAtGlobalIndex(sG.tokens, 'red', 1), true);
});

test('SPECIAL H & I: Unpaired same-colour tokens on STAR or ARROW squares never auto-pair on subsequent updates', () => {
  // H: Two independent blue tokens at STAR (8) while blue-2 moves -> stay unpaired_shared
  let sH = setupFourPlayerState();
  sH = { ...sH, currentTurnIndex: 3 }; // Blue
  sH.tokens['blue-0'] = { ...sH.tokens['blue-0'], progress: 8, pairStatus: 'unpaired_shared' };
  sH.tokens['blue-1'] = { ...sH.tokens['blue-1'], progress: 8, pairStatus: 'unpaired_shared' };
  sH.tokens['blue-2'] = { ...sH.tokens['blue-2'], progress: 2, pairStatus: 'single' };
  sH = applyDiceRoll(sH, 3);
  sH = applyMove(sH, 'single:blue-2');
  assert.equal(sH.tokens['blue-0'].pairStatus, 'unpaired_shared');
  assert.equal(sH.tokens['blue-1'].pairStatus, 'unpaired_shared');
  assert.equal(computeLegalMoves(sH, 'blue', 4).some((m) => m.kind === 'pair'), false);
  assert.equal(computeLegalMoves(sH, 'blue', 3).filter((m) => m.tokenIds[0] === 'blue-0' || m.tokenIds[0] === 'blue-1').length, 2);

  // I: Two independent blue tokens at ARROW (13) while blue-2 moves -> stay unpaired_shared
  let sI = setupFourPlayerState();
  sI = { ...sI, currentTurnIndex: 3 }; // Blue
  sI.tokens['blue-0'] = { ...sI.tokens['blue-0'], progress: 13, pairStatus: 'unpaired_shared' };
  sI.tokens['blue-1'] = { ...sI.tokens['blue-1'], progress: 13, pairStatus: 'unpaired_shared' };
  sI.tokens['blue-2'] = { ...sI.tokens['blue-2'], progress: 2, pairStatus: 'single' };
  sI = applyDiceRoll(sI, 4);
  sI = applyMove(sI, 'single:blue-2');
  assert.equal(sI.tokens['blue-0'].pairStatus, 'unpaired_shared');
  assert.equal(sI.tokens['blue-1'].pairStatus, 'unpaired_shared');
  assert.equal(computeLegalMoves(sI, 'blue', 2).some((m) => m.kind === 'pair'), false);
});

test('SPECIAL J: Token indices (1-4) stay immutable through yard, release, pairing, separation, and capture', () => {
  let state = setupFourPlayerState();
  state = { ...state, currentTurnIndex: 3 }; // Blue
  assert.equal(state.tokens['blue-0'].index, 0); // Token 1
  assert.equal(state.tokens['blue-2'].index, 2); // Token 3

  // Release Token 3 (blue-2) onto 0
  state = applyDiceRoll(state, 6);
  state = applyDiceRoll(state, 4);
  state = applyMove(state, 'release:blue-2');
  assert.equal(state.tokens['blue-2'].index, 2);
  assert.equal(state.tokens['blue-2'].progress, 0);

  // Move Token 3 to ordinary square 4
  state = applyMove(state, 'single:blue-2');
  assert.equal(state.tokens['blue-2'].index, 2);
  assert.equal(state.tokens['blue-2'].progress, 4);

  // Pair Token 1 (blue-0) onto Token 3 at ordinary square 4, then move pair to Star square 8 to break
  state.tokens['blue-0'] = { ...state.tokens['blue-0'], progress: 2, pairStatus: 'single' };
  state = { ...state, currentTurnIndex: 3 };
  state = applyDiceRoll(state, 2);
  state = applyMove(state, 'single:blue-0');
  assert.equal(state.tokens['blue-0'].pairStatus, 'active_double_pair');
  assert.equal(state.tokens['blue-2'].pairStatus, 'active_double_pair');

  state = { ...state, currentTurnIndex: 3 };
  state = applyDiceRoll(state, 4);
  state = applyMove(state, 'pair:blue-0+blue-2'); // 4 -> 6 (ordinary)
  assert.equal(state.tokens['blue-0'].index, 0);
  assert.equal(state.tokens['blue-2'].index, 2);

  state = { ...state, currentTurnIndex: 3 };
  state = applyDiceRoll(state, 4);
  state = applyMove(state, 'pair:blue-0+blue-2'); // 6 -> 8 (STAR -> breaks)
  assert.equal(state.tokens['blue-0'].index, 0);
  assert.equal(state.tokens['blue-2'].index, 2);
  assert.equal(state.tokens['blue-0'].pairStatus, 'unpaired_shared');

  // Capture Token 3 at ordinary square 9 and verify index 2 returns intact to yard
  state.tokens['blue-2'] = { ...state.tokens['blue-2'], progress: 9, pairStatus: 'single' };
  state.tokens['red-0'] = { ...state.tokens['red-0'], progress: 44, pairStatus: 'single' }; // global 44 -> +4 = 48 (Blue 9)
  state = { ...state, currentTurnIndex: 0 }; // Red
  state = applyDiceRoll(state, 4);
  state = applyMove(state, 'single:red-0');
  assert.equal(state.tokens['blue-2'].progress, -1);
  assert.equal(state.tokens['blue-2'].pairStatus, 'captured');
  assert.equal(state.tokens['blue-2'].index, 2);
});
