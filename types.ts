export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';

export type ScreenId =
  | 'splash'
  | 'menu'
  | 'setup'
  | 'gameplay'
  | 'rules'
  | 'settings'
  | 'winner';

export type TurnPhase =
  | 'awaiting_roll'
  | 'rolling'
  | 'awaiting_move'
  | 'animating'
  | 'game_over';

export type RollEntryStatus = 'available' | 'used' | 'unavailable';

export interface DiceRollEntry {
  id: string;
  value: number;
  status: RollEntryStatus;
}

export type TokenPairStatus =
  | 'single'
  | 'active_double_pair'
  | 'unpaired_shared'
  | 'captured'
  | 'finished';

export interface TokenState {
  id: string;
  color: PlayerColor;
  index: number; // 0..3
  /**
   * -1: Inside Yard
   * 0..50: Main 52-cell perimeter track (relative to player's start)
   * 51..55: Colored 5-cell home lane
   * 56: Central finishing triangle (Finished)
   */
  progress: number;
  /** Explicit occupancy/pair status distinguished by the engine */
  pairStatus: TokenPairStatus;
}

export interface PlayerConfig {
  color: PlayerColor;
  name: string;
  active: boolean;
}

export interface PlayerStats {
  sixesRolled: number;
  capturesMade: number;
  tokensCaptured: number;
  pairsFormed: number;
  turnsTaken: number;
}

export interface MoveOption {
  id: string;
  color: PlayerColor;
  kind: 'release' | 'single' | 'pair';
  tokenIds: string[];
  fromProgress: number;
  toProgress: number;
  willFormPair: boolean;
  willCaptureIds: string[];
  willCapturePair: boolean;
  willFinish: boolean;
}

export interface LastEvent {
  type:
    | 'roll'
    | 'release'
    | 'move'
    | 'pair_formed'
    | 'pair_broken'
    | 'capture'
    | 'pair_capture'
    | 'finish'
    | 'three_sixes'
    | 'no_moves'
    | 'win';
  color: PlayerColor;
  message: string;
  timestamp: number;
}

export interface GameState {
  players: PlayerConfig[];
  tokens: Record<string, TokenState>;
  currentTurnIndex: number;
  phase: TurnPhase;
  diceValues: Record<PlayerColor, number>;
  currentRoll: number | null;
  consecutiveSixes: number;
  /** Ordered dice rolls accumulated in the current turn sequence (e.g. [6, 6, 2]) */
  turnRolls: DiceRollEntry[];
  /** Currently selected available roll ID being assigned to a token move */
  selectedRollId: string | null;
  /** Whether a capture or home-finish during the current move sequence earned a bonus roll after all rolls finish */
  pendingBonusRoll: boolean;
  legalMoves: MoveOption[];
  winner: PlayerColor | null;
  rankings: PlayerColor[];
  stats: Record<PlayerColor, PlayerStats>;
  lastEvent: LastEvent | null;
  turnCount: number;
}

export interface GameSettings {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  fastAnimations: boolean;
  autoMoveSingle: boolean;
  showMoveHints: boolean;
}

export interface ActiveMoveAnimation {
  move: MoveOption;
  /** Authoritative list of progress indices visited step-by-step */
  stepPath: number[];
  /** Current step index into [fromProgress, ...stepPath] (0 = origin, stepPath.length = destination) */
  stepIndex: number;
  stage: 'stepping' | 'capturing';
}
