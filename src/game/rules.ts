import {
  PLAYER_ORDER,
  SAFE_TRACK_INDICES,
  canFormDoublePairAtSquare,
  isSpecialNoPairSquare,
  toGlobalTrackIndex,
} from './boardGeometry';
import {
  DiceRollEntry,
  GameState,
  MoveOption,
  PlayerColor,
  PlayerConfig,
  PlayerStats,
  TokenState,
} from './types';

export const MOVEMENT_TIMING = {
  stepDurationMs: 155,
  fastStepDurationMs: 95,
  releaseDurationMs: 220,
  captureReturnDurationMs: 280,
  postMoveSettleMs: 75,
} as const;

export function computeMoveStepPath(move: MoveOption): number[] {
  if (move.kind === 'release' || move.fromProgress < 0) {
    return [move.toProgress];
  }
  const steps: number[] = [];
  for (let p = move.fromProgress + 1; p <= move.toProgress; p++) {
    steps.push(p);
  }
  return steps;
}

function createEmptyStats(): Record<PlayerColor, PlayerStats> {
  return {
    red: { sixesRolled: 0, capturesMade: 0, tokensCaptured: 0, pairsFormed: 0, turnsTaken: 0 },
    green: { sixesRolled: 0, capturesMade: 0, tokensCaptured: 0, pairsFormed: 0, turnsTaken: 0 },
    yellow: { sixesRolled: 0, capturesMade: 0, tokensCaptured: 0, pairsFormed: 0, turnsTaken: 0 },
    blue: { sixesRolled: 0, capturesMade: 0, tokensCaptured: 0, pairsFormed: 0, turnsTaken: 0 },
  };
}

export function createInitialGameState(playersInput: PlayerConfig[]): GameState {
  // Ensure canonical clockwise ordering of active players
  const byColor = new Map(playersInput.map((p) => [p.color, p]));
  const players: PlayerConfig[] = PLAYER_ORDER.map((color) => {
    const existing = byColor.get(color);
    return (
      existing ?? {
        color,
        name: color.charAt(0).toUpperCase() + color.slice(1),
        active: false,
      }
    );
  });

  const activePlayers = players.filter((p) => p.active);
  if (activePlayers.length < 2) {
    throw new Error('At least 2 active players are required.');
  }

  const tokens: Record<string, TokenState> = {};
  for (const player of players) {
    if (!player.active) continue;
    for (let i = 0; i < 4; i++) {
      const id = `${player.color}-${i}`;
      tokens[id] = {
        id,
        color: player.color,
        index: i,
        progress: -1,
        pairStatus: 'single',
      };
    }
  }

  const firstActiveIndex = players.findIndex((p) => p.active);

  return {
    players,
    tokens,
    currentTurnIndex: firstActiveIndex,
    phase: 'awaiting_roll',
    diceValues: { red: 6, green: 6, yellow: 6, blue: 6 },
    currentRoll: null,
    consecutiveSixes: 0,
    turnRolls: [],
    selectedRollId: null,
    pendingBonusRoll: false,
    legalMoves: [],
    winner: null,
    rankings: [],
    stats: createEmptyStats(),
    lastEvent: null,
    turnCount: 1,
  };
}

export function getActivePlayer(state: GameState): PlayerConfig {
  return state.players[state.currentTurnIndex];
}

export function getNextActiveTurnIndex(players: PlayerConfig[], currentIndex: number): number {
  for (let offset = 1; offset <= players.length; offset++) {
    const idx = (currentIndex + offset) % players.length;
    if (players[idx].active) {
      return idx;
    }
  }
  return currentIndex;
}

/**
 * Returns all tokens sitting on a given global perimeter track index (0..51).
 */
export function getTokensAtGlobalTrackIndex(
  tokens: Record<string, TokenState>,
  globalIndex: number
): TokenState[] {
  return Object.values(tokens).filter((t) => {
    const idx = toGlobalTrackIndex(t.color, t.progress);
    return idx === globalIndex;
  });
}

/**
 * Returns friendly tokens of `color` at `progress` (0..55).
 */
export function getFriendlyTokensAtProgress(
  tokens: Record<string, TokenState>,
  color: PlayerColor,
  progress: number
): TokenState[] {
  if (progress < 0 || progress > 55) return [];
  return Object.values(tokens).filter(
    (t) => t.color === color && t.progress === progress
  );
}

/**
 * Returns true if `group` represents an active double-token pair blockade on an eligible ordinary square.
 * Star and Arrow squares never allow double pairs, and `unpaired_shared` tokens never qualify.
 */
export function isActiveDoublePairGroup(group: TokenState[]): boolean {
  return (
    group.length === 2 &&
    group[0].progress === group[1].progress &&
    canFormDoublePairAtSquare(group[0].color, group[0].progress) &&
    group.every((t) => t.pairStatus === 'active_double_pair')
  );
}

/**
 * Returns true if `globalIndex` holds an active enemy double pair (2 paired tokens on an ordinary square).
 * Star/Arrow squares and unpaired shared-square tokens never form a blockade.
 */
export function hasEnemyPairAtGlobalIndex(
  tokens: Record<string, TokenState>,
  movingColor: PlayerColor,
  globalIndex: number
): boolean {
  if (SAFE_TRACK_INDICES.has(globalIndex)) return false;
  const occupants = getTokensAtGlobalTrackIndex(tokens, globalIndex);
  const counts: Partial<Record<PlayerColor, number>> = {};
  for (const t of occupants) {
    if (t.color !== movingColor && t.pairStatus === 'active_double_pair') {
      counts[t.color] = (counts[t.color] ?? 0) + 1;
      if (counts[t.color]! >= 2) return true;
    }
  }
  return false;
}

/**
 * Checks whether an enemy active pair blockade blocks ANY intermediate step (1 .. steps - 1).
 * Friendly pairs can always be passed through freely.
 */
function isPathBlockedByEnemyPair(
  tokens: Record<string, TokenState>,
  color: PlayerColor,
  fromProgress: number,
  steps: number
): boolean {
  for (let step = 1; step < steps; step++) {
    const midProgress = fromProgress + step;
    if (midProgress > 50) break; // Inside own home lane, no enemies can exist
    const midGlobal = toGlobalTrackIndex(color, midProgress);
    if (midGlobal !== null && hasEnemyPairAtGlobalIndex(tokens, color, midGlobal)) {
      return true;
    }
  }
  return false;
}

/**
 * Inspects destination square on the main track (if toProgress <= 50) for capture/blocking rules:
 * - Safe squares (Star & Arrow) allow coexistence (no captures, no pairs, no blockades).
 * - Ordinary non-safe squares:
 *   - Unpaired/single enemy token(s): capturable by single OR pair (not a blockade).
 *   - Active enemy double pair (2 paired tokens): CANNOT be captured by a single token.
 *     CAN be captured by a moving double pair (2 tokens).
 */
function inspectTrackDestination(
  tokens: Record<string, TokenState>,
  movingColor: PlayerColor,
  toProgress: number,
  movingCount: 1 | 2
): { allowed: boolean; captureIds: string[]; capturedPair: boolean } {
  if (toProgress > 50) {
    return { allowed: true, captureIds: [], capturedPair: false };
  }

  const destGlobal = toGlobalTrackIndex(movingColor, toProgress)!;
  if (SAFE_TRACK_INDICES.has(destGlobal)) {
    return { allowed: true, captureIds: [], capturedPair: false };
  }

  const occupants = getTokensAtGlobalTrackIndex(tokens, destGlobal).filter(
    (t) => t.color !== movingColor
  );
  if (occupants.length === 0) {
    return { allowed: true, captureIds: [], capturedPair: false };
  }

  const activePairCounts: Partial<Record<PlayerColor, TokenState[]>> = {};
  for (const enemy of occupants) {
    if (enemy.pairStatus === 'active_double_pair') {
      if (!activePairCounts[enemy.color]) activePairCounts[enemy.color] = [];
      activePairCounts[enemy.color]!.push(enemy);
    }
  }

  for (const group of Object.values(activePairCounts)) {
    if (group && group.length >= 2) {
      if (movingCount === 1) {
        return { allowed: false, captureIds: [], capturedPair: false };
      }
      return {
        allowed: true,
        captureIds: group.map((t) => t.id),
        capturedPair: true,
      };
    }
  }

  return {
    allowed: true,
    captureIds: occupants.map((t) => t.id),
    capturedPair: false,
  };
}

/**
 * Computes all legal moves for `color` given `roll`.
 * - Active double pairs move ONLY on even rolls (roll / 2) and NEVER split on odd rolls.
 * - Single tokens and unpaired shared-square tokens move independently by full `roll`.
 * - Pairs can NEVER form on Star or Arrow squares (0, 8, 13, 21, 26, 34, 39, 47).
 */
export function computeLegalMoves(
  state: GameState,
  color: PlayerColor,
  roll: number
): MoveOption[] {
  const playerTokens = Object.values(state.tokens).filter((t) => t.color === color);
  const moves: MoveOption[] = [];

  // 1. Yard release moves (requires 6; start square is an Arrow square so pairs never form on release)
  if (roll === 6) {
    const friendlyAtStart = getFriendlyTokensAtProgress(state.tokens, color, 0);
    if (friendlyAtStart.length < 2) {
      const yardTokens = playerTokens.filter((t) => t.progress === -1);
      for (const token of yardTokens) {
        moves.push({
          id: `release:${token.id}`,
          color,
          kind: 'release',
          tokenIds: [token.id],
          fromProgress: -1,
          toProgress: 0,
          willFormPair: false,
          willCaptureIds: [],
          willCapturePair: false,
          willFinish: false,
        });
      }
    }
  }

  // Group active board tokens (0..55) by their current progress
  const byProgress = new Map<number, TokenState[]>();
  for (const t of playerTokens) {
    if (t.progress >= 0 && t.progress <= 55) {
      const list = byProgress.get(t.progress) ?? [];
      list.push(t);
      byProgress.set(t.progress, list);
    }
  }

  for (const [fromProgress, group] of byProgress.entries()) {
    const sortedGroup = [...group].sort((a, b) => a.index - b.index);
    const isActivePair = isActiveDoublePairGroup(sortedGroup);

    if (isActivePair) {
      if (roll % 2 !== 0) {
        continue;
      }
      const pairSteps = roll / 2;
      const pairToProgress = fromProgress + pairSteps;
      if (
        pairToProgress <= 56 &&
        !isPathBlockedByEnemyPair(state.tokens, color, fromProgress, pairSteps)
      ) {
        const friendlyAtPairDest =
          pairToProgress <= 55
            ? getFriendlyTokensAtProgress(state.tokens, color, pairToProgress)
            : [];
        if (pairToProgress === 56 || friendlyAtPairDest.length === 0) {
          const pairDestCheck = inspectTrackDestination(
            state.tokens,
            color,
            pairToProgress,
            2
          );
          if (pairDestCheck.allowed) {
            moves.push({
              id: `pair:${sortedGroup[0].id}+${sortedGroup[1].id}`,
              color,
              kind: 'pair',
              tokenIds: [sortedGroup[0].id, sortedGroup[1].id],
              fromProgress,
              toProgress: pairToProgress,
              willFormPair: false,
              willCaptureIds: pairDestCheck.captureIds,
              willCapturePair: pairDestCheck.capturedPair,
              willFinish: pairToProgress === 56,
            });
          }
        }
      }
      continue;
    }

    // Individual token moves (lone single OR unpaired shared-square tokens)
    const toProgress = fromProgress + roll;
    if (
      toProgress <= 56 &&
      !isPathBlockedByEnemyPair(state.tokens, color, fromProgress, roll)
    ) {
      const friendlyAtDest =
        toProgress <= 55
          ? getFriendlyTokensAtProgress(state.tokens, color, toProgress)
          : [];

      if (toProgress === 56 || friendlyAtDest.length < 2) {
        const destCheck = inspectTrackDestination(state.tokens, color, toProgress, 1);
        if (destCheck.allowed) {
          const canPairHere =
            toProgress <= 55 &&
            friendlyAtDest.length === 1 &&
            canFormDoublePairAtSquare(color, toProgress);
          for (const token of sortedGroup) {
            moves.push({
              id: `single:${token.id}`,
              color,
              kind: 'single',
              tokenIds: [token.id],
              fromProgress,
              toProgress,
              willFormPair: canPairHere,
              willCaptureIds: destCheck.captureIds,
              willCapturePair: destCheck.capturedPair,
              willFinish: toProgress === 56,
            });
          }
        }
      }
    }
  }

  return moves;
}

/**
 * Resolves the next step after finishing the rolling sequence or consuming a roll.
 * Keeps remaining unspent rolls intact if ANY unspent roll currently has legal moves
 * (e.g., `[6, 2]` from yard: `6` must release an orb before `2` becomes legal).
 * Only when ZERO remaining unspent rolls have legal moves are they marked `unavailable`.
 */
function resolveRemainingTurnRolls(
  state: GameState,
  tokens: Record<string, TokenState>,
  turnRolls: DiceRollEntry[],
  pendingBonusRoll: boolean,
  nextStats: Record<PlayerColor, PlayerStats>,
  preferredRollId: string | null,
  lastActionSummary?: {
    type: NonNullable<GameState['lastEvent']>['type'];
    message: string;
  }
): GameState {
  const activePlayer = getActivePlayer(state);
  const color = activePlayer.color;
  const evalState: GameState = { ...state, tokens };

  const availableEntries = turnRolls.filter((r) => r.status === 'available');
  const movesByRollId = new Map<string, MoveOption[]>();
  for (const entry of availableEntries) {
    const moves = computeLegalMoves(evalState, color, entry.value);
    if (moves.length > 0) {
      movesByRollId.set(entry.id, moves);
    }
  }

  if (movesByRollId.size > 0) {
    // At least one saved roll still has legal moves: stay on current player in awaiting_move
    const chosenEntry =
      (preferredRollId && movesByRollId.has(preferredRollId)
        ? availableEntries.find((e) => e.id === preferredRollId)
        : undefined) ??
      availableEntries.find((e) => movesByRollId.has(e.id))!;

    const legalMoves = movesByRollId.get(chosenEntry.id)!;
    const anyUsed = turnRolls.some((r) => r.status === 'used');
    const instruction = anyUsed
      ? `Select another token for ${chosenEntry.value} square${chosenEntry.value === 1 ? '' : 's'}.`
      : `Select a token for ${chosenEntry.value} square${chosenEntry.value === 1 ? '' : 's'}.`;

    return {
      ...state,
      tokens,
      phase: 'awaiting_move',
      currentRoll: chosenEntry.value,
      consecutiveSixes: 0,
      turnRolls,
      selectedRollId: chosenEntry.id,
      pendingBonusRoll,
      legalMoves,
      stats: nextStats,
      lastEvent: {
        type: lastActionSummary?.type ?? 'roll',
        color,
        message: lastActionSummary
          ? `${lastActionSummary.message} ${instruction}`
          : instruction,
        timestamp: Date.now(),
      },
    };
  }

  // Zero remaining available rolls have legal moves -> mark any leftover available rolls unavailable
  const hasUnused = availableEntries.length > 0;
  const finalizedRolls = turnRolls.map((r) =>
    r.status === 'available' ? { ...r, status: 'unavailable' as const } : r
  );

  // If a capture or Home finish earned a bonus roll during this move sequence, stay on player for a fresh roll
  if (pendingBonusRoll) {
    const reason =
      lastActionSummary?.message ??
      `${activePlayer.name} earned a bonus roll!`;
    return {
      ...state,
      tokens,
      phase: 'awaiting_roll',
      currentRoll: null,
      consecutiveSixes: 0,
      turnRolls: [],
      selectedRollId: null,
      pendingBonusRoll: false,
      legalMoves: [],
      stats: nextStats,
      lastEvent: {
        type: lastActionSummary?.type ?? 'move',
        color,
        message: hasUnused
          ? `${reason} Remaining dice skipped (no legal moves). Roll again!`
          : `${reason} Bonus roll!`,
        timestamp: Date.now(),
      },
    };
  }

  // Turn completes and passes to next active player
  const nextTurnIndex = getNextActiveTurnIndex(state.players, state.currentTurnIndex);
  const nextPlayer = state.players[nextTurnIndex];
  const skippedValues = finalizedRolls
    .filter((r) => r.status === 'unavailable')
    .map((r) => r.value);

  const eventType: NonNullable<GameState['lastEvent']>['type'] =
    lastActionSummary?.type ?? (hasUnused ? 'no_moves' : 'move');

  const message = hasUnused
    ? lastActionSummary
      ? `${lastActionSummary.message} Remaining [${skippedValues.join(', ')}] unavailable. ${nextPlayer.name}'s turn.`
      : `${activePlayer.name} rolled [${skippedValues.join(', ')}] with no legal moves. ${nextPlayer.name}'s turn.`
    : lastActionSummary
    ? `${lastActionSummary.message} ${nextPlayer.name}'s turn.`
    : `${nextPlayer.name}'s turn.`;

  return {
    ...state,
    tokens,
    currentTurnIndex: nextTurnIndex,
    phase: 'awaiting_roll',
    currentRoll: null,
    consecutiveSixes: 0,
    turnRolls: [],
    selectedRollId: null,
    pendingBonusRoll: false,
    legalMoves: [],
    stats: nextStats,
    turnCount: state.turnCount + 1,
    lastEvent: {
      type: eventType,
      color,
      message,
      timestamp: Date.now(),
    },
  };
}

/**
 * Applies a dice roll for the active player.
 * - Six (1st or 2nd): records 6 independently and grants another roll immediately (phase stays awaiting_roll).
 * - Third consecutive 6: cancels ALL accumulated rolls from the sequence and passes turn immediately.
 * - Non-six: records roll, ends rolling sequence, and presents all accumulated rolls for separate moves.
 */
export function applyDiceRoll(
  state: GameState,
  rollOverride?: number,
  rng: () => number = Math.random
): GameState {
  if (state.phase !== 'awaiting_roll' && state.phase !== 'rolling') {
    return state;
  }
  // Never accept another roll while saved movement results still need resolution
  if (state.turnRolls.some((r) => r.status === 'available') && state.consecutiveSixes === 0) {
    return state;
  }

  const activePlayer = getActivePlayer(state);
  const color = activePlayer.color;
  const roll =
    rollOverride !== undefined
      ? rollOverride
      : Math.floor(rng() * 6) + 1;

  if (roll < 1 || roll > 6) {
    throw new Error(`Invalid dice roll: ${roll}`);
  }

  const nextDiceValues = { ...state.diceValues, [color]: roll };
  const nextStats = {
    ...state.stats,
    [color]: {
      ...state.stats[color],
      sixesRolled: state.stats[color].sixesRolled + (roll === 6 ? 1 : 0),
      turnsTaken: state.stats[color].turnsTaken + 1,
    },
  };

  // THIRD CONSECUTIVE SIX -> cancel all accumulated rolls from this sequence and pass turn
  if (roll === 6 && state.consecutiveSixes >= 2) {
    const nextTurn = getNextActiveTurnIndex(state.players, state.currentTurnIndex);
    return {
      ...state,
      diceValues: nextDiceValues,
      currentRoll: null,
      consecutiveSixes: 0,
      turnRolls: [],
      selectedRollId: null,
      pendingBonusRoll: false,
      legalMoves: [],
      currentTurnIndex: nextTurn,
      phase: 'awaiting_roll',
      stats: nextStats,
      turnCount: state.turnCount + 1,
      lastEvent: {
        type: 'three_sixes',
        color,
        message: 'THREE CONSECUTIVE SIXES — ALL MOVES CANCELLED',
        timestamp: Date.now(),
      },
    };
  }

  const newEntry: DiceRollEntry = {
    id: `roll-${state.turnCount}-${state.turnRolls.length}`,
    value: roll,
    status: 'available',
  };
  const nextTurnRolls = [...state.turnRolls, newEntry];

  // FIRST or SECOND CONSECUTIVE SIX -> save 6 and grant another dice roll
  if (roll === 6) {
    const nextSixStreak = state.consecutiveSixes + 1;
    return {
      ...state,
      diceValues: nextDiceValues,
      currentRoll: 6,
      consecutiveSixes: nextSixStreak,
      turnRolls: nextTurnRolls,
      selectedRollId: null,
      legalMoves: [],
      phase: 'awaiting_roll',
      stats: nextStats,
      lastEvent: {
        type: 'roll',
        color,
        message:
          nextSixStreak === 1
            ? `${activePlayer.name} rolled 6! One more roll available.`
            : `${activePlayer.name} rolled a second 6! One more roll available (3rd six cancels).`,
        timestamp: Date.now(),
      },
    };
  }

  // NON-SIX -> rolling sequence finished; evaluate all accumulated rolls for separate moves
  const rolledPrefix = `${activePlayer.name} rolled ${nextTurnRolls.map((r) => r.value).join(' → ')}.`;
  return resolveRemainingTurnRolls(
    { ...state, diceValues: nextDiceValues },
    state.tokens,
    nextTurnRolls,
    state.pendingBonusRoll,
    nextStats,
    null,
    {
      type: 'roll',
      message: rolledPrefix,
    }
  );
}

/**
 * Returns true if the given pending roll currently has at least one legal move.
 */
export function isRollUsableNow(state: GameState, rollId: string): boolean {
  if (state.phase !== 'awaiting_move') return false;
  const entry = state.turnRolls.find((r) => r.id === rollId && r.status === 'available');
  if (!entry) return false;
  return computeLegalMoves(state, getActivePlayer(state).color, entry.value).length > 0;
}

/**
 * Allows the active player to switch which available saved roll they want to assign next.
 */
export function selectPendingRoll(state: GameState, rollId: string): GameState {
  if (state.phase !== 'awaiting_move') return state;
  const entry = state.turnRolls.find((r) => r.id === rollId && r.status === 'available');
  if (!entry) return state;

  const activePlayer = getActivePlayer(state);
  const legalMoves = computeLegalMoves(state, activePlayer.color, entry.value);
  if (legalMoves.length === 0) {
    return state;
  }

  const anyUsed = state.turnRolls.some((r) => r.status === 'used');
  const instruction = anyUsed
    ? `Select another token for ${entry.value} square${entry.value === 1 ? '' : 's'}.`
    : `Select a token for ${entry.value} square${entry.value === 1 ? '' : 's'}.`;

  return {
    ...state,
    selectedRollId: entry.id,
    currentRoll: entry.value,
    legalMoves,
    lastEvent: {
      type: 'roll',
      color: activePlayer.color,
      message: instruction,
      timestamp: Date.now(),
    },
  };
}

/**
 * Executes a chosen MoveOption for the currently selected roll from `state.legalMoves`.
 */
export function applyMove(state: GameState, moveId: string): GameState {
  if (state.phase !== 'awaiting_move' && state.phase !== 'animating') {
    return state;
  }

  const move = state.legalMoves.find((m) => m.id === moveId);
  if (!move) {
    return state;
  }

  const activePlayer = getActivePlayer(state);
  const color = activePlayer.color;
  const activeRollEntry =
    state.turnRolls.find((r) => r.id === state.selectedRollId && r.status === 'available') ??
    state.turnRolls.find((r) => r.status === 'available');
  const roll = activeRollEntry?.value ?? state.currentRoll ?? 0;

  const nextTokens: Record<string, TokenState> = { ...state.tokens };

  // If a single token departs a shared square, revert its lone remaining partner to 'single'
  if (move.kind === 'single' && move.fromProgress >= 0) {
    const remainingAtOrigin = Object.values(nextTokens).filter(
      (t) =>
        t.color === color &&
        !move.tokenIds.includes(t.id) &&
        t.progress === move.fromProgress
    );
    if (remainingAtOrigin.length === 1 && remainingAtOrigin[0].pairStatus === 'unpaired_shared') {
      nextTokens[remainingAtOrigin[0].id] = {
        ...remainingAtOrigin[0],
        pairStatus: 'single',
      };
    }
  }

  // Send captured enemy token(s) back to yard (-1) with explicit captured status
  for (const enemyId of move.willCaptureIds) {
    nextTokens[enemyId] = {
      ...nextTokens[enemyId],
      progress: -1,
      pairStatus: 'captured',
    };
  }

  const didCapture = move.willCaptureIds.length > 0;
  const didFinish = move.willFinish;
  let didBreakPair = false;

  if (move.kind === 'pair') {
    // Active pair movement:
    // - At finish (56): finished
    // - Stopping directly ON a Star or Arrow square: automatically break into unpaired_shared
    // - Stopping on any ordinary path square (even if passing over Star/Arrow): remain active_double_pair
    const stopsOnSpecialSquare =
      !didFinish && isSpecialNoPairSquare(color, move.toProgress);
    const nextPairStatus: TokenState['pairStatus'] = didFinish
      ? 'finished'
      : stopsOnSpecialSquare
      ? 'unpaired_shared'
      : 'active_double_pair';
    didBreakPair = stopsOnSpecialSquare;

    for (const tid of move.tokenIds) {
      nextTokens[tid] = {
        ...nextTokens[tid],
        progress: move.toProgress,
        pairStatus: nextPairStatus,
      };
    }
  } else {
    // Release or single token movement
    const movedId = move.tokenIds[0];
    if (didFinish) {
      nextTokens[movedId] = {
        ...nextTokens[movedId],
        progress: 56,
        pairStatus: 'finished',
      };
    } else {
      const friendlyAtDest = Object.values(nextTokens).filter(
        (t) =>
          t.color === color &&
          t.id !== movedId &&
          t.progress === move.toProgress
      );
      if (friendlyAtDest.length === 1) {
        const allowPair = canFormDoublePairAtSquare(color, move.toProgress);
        const sharedStatus: TokenState['pairStatus'] = allowPair
          ? 'active_double_pair'
          : 'unpaired_shared';
        nextTokens[movedId] = {
          ...nextTokens[movedId],
          progress: move.toProgress,
          pairStatus: sharedStatus,
        };
        nextTokens[friendlyAtDest[0].id] = {
          ...friendlyAtDest[0],
          pairStatus: sharedStatus,
        };
      } else {
        nextTokens[movedId] = {
          ...nextTokens[movedId],
          progress: move.toProgress,
          pairStatus: 'single',
        };
      }
    }
  }

  const nextPendingBonus = state.pendingBonusRoll || didCapture || didFinish;

  // Update stats
  const prevColorStats = state.stats[color];
  const nextStats: Record<PlayerColor, PlayerStats> = {
    ...state.stats,
    [color]: {
      ...prevColorStats,
      capturesMade: prevColorStats.capturesMade + (didCapture ? 1 : 0),
      tokensCaptured: prevColorStats.tokensCaptured + move.willCaptureIds.length,
      pairsFormed: prevColorStats.pairsFormed + (move.willFormPair ? 1 : 0),
    },
  };

  // Check win condition: all 4 tokens of `color` at progress 56
  const colorTokens = Object.values(nextTokens).filter((t) => t.color === color);
  const finishedCount = colorTokens.filter((t) => t.progress === 56).length;
  const hasWon = finishedCount === 4;

  if (hasWon) {
    const activeColors = state.players.filter((p) => p.active).map((p) => p.color);
    const others = activeColors
      .filter((c) => c !== color)
      .sort((a, b) => {
        const aToks = Object.values(nextTokens).filter((t) => t.color === a);
        const bToks = Object.values(nextTokens).filter((t) => t.color === b);
        const aFin = aToks.filter((t) => t.progress === 56).length;
        const bFin = bToks.filter((t) => t.progress === 56).length;
        if (bFin !== aFin) return bFin - aFin;
        const aSum = aToks.reduce((s, t) => s + Math.max(0, t.progress), 0);
        const bSum = bToks.reduce((s, t) => s + Math.max(0, t.progress), 0);
        return bSum - aSum;
      });

    return {
      ...state,
      tokens: nextTokens,
      phase: 'game_over',
      currentRoll: null,
      turnRolls: [],
      selectedRollId: null,
      pendingBonusRoll: false,
      legalMoves: [],
      winner: color,
      rankings: [color, ...others],
      stats: nextStats,
      lastEvent: {
        type: 'win',
        color,
        message: `${activePlayer.name} wins MAGNETAR LUDO!`,
        timestamp: Date.now(),
      },
    };
  }

  // Mark the spent roll as 'used'
  const updatedRolls = state.turnRolls.map((r) =>
    activeRollEntry && r.id === activeRollEntry.id
      ? { ...r, status: 'used' as const }
      : r
  );

  let eventType: NonNullable<GameState['lastEvent']>['type'] = 'move';
  const movedSquares = move.kind === 'pair' ? roll / 2 : roll;
  let actionMsg =
    move.kind === 'pair'
      ? `${activePlayer.name} moved double pair ${movedSquares} square${movedSquares === 1 ? '' : 's'}.`
      : `${activePlayer.name} moved ${roll}.`;

  if (move.willCapturePair) {
    eventType = 'pair_capture';
    actionMsg = `${activePlayer.name}'s pair captured an enemy pair!`;
  } else if (didCapture) {
    eventType = 'capture';
    actionMsg =
      move.kind === 'pair'
        ? `${activePlayer.name}'s pair captured an opponent — pair stays active!`
        : `${activePlayer.name} captured an opponent!`;
  } else if (didFinish) {
    eventType = 'finish';
    actionMsg =
      move.kind === 'pair'
        ? `${activePlayer.name}'s pair entered Home!`
        : `${activePlayer.name} brought an orb Home!`;
  } else if (didBreakPair) {
    eventType = 'pair_broken';
    actionMsg = `${activePlayer.name}'s double pair stopped on a safe square and separated.`;
  } else if (move.willFormPair) {
    eventType = 'pair_formed';
    actionMsg = `${activePlayer.name} automatically formed a double stack!`;
  } else if (move.kind === 'release') {
    eventType = 'release';
    actionMsg = `${activePlayer.name} deployed token #${nextTokens[move.tokenIds[0]].index + 1} from yard!`;
  }

  return resolveRemainingTurnRolls(
    state,
    nextTokens,
    updatedRolls,
    nextPendingBonus,
    nextStats,
    null,
    {
      type: eventType,
      message: actionMsg,
    }
  );
}
