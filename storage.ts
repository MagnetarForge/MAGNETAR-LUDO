import { canFormDoublePairAtSquare } from '../game/boardGeometry';
import { GameSettings, GameState, PlayerConfig } from '../game/types';

const SETTINGS_KEY = 'magnetar_ludo_settings_v1';
const SAVED_MATCH_KEY = 'magnetar_ludo_saved_match_v1';
const PLAYERS_KEY = 'magnetar_ludo_players_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  hapticsEnabled: true,
  fastAnimations: false,
  autoMoveSingle: false,
  showMoveHints: true,
};

export const DEFAULT_PLAYERS: PlayerConfig[] = [
  { color: 'red', name: 'Player 1', active: true },
  { color: 'green', name: 'Player 2', active: true },
  { color: 'yellow', name: 'Player 3', active: true },
  { color: 'blue', name: 'Player 4', active: true },
];

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPlayerConfigs(): PlayerConfig[] {
  try {
    const raw = localStorage.getItem(PLAYERS_KEY);
    if (!raw) return DEFAULT_PLAYERS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 4) {
      return parsed;
    }
    return DEFAULT_PLAYERS;
  } catch {
    return DEFAULT_PLAYERS;
  }
}

export function savePlayerConfigs(players: PlayerConfig[]): void {
  try {
    localStorage.setItem(PLAYERS_KEY, JSON.stringify(players));
  } catch {
    // Ignore
  }
}

export function loadSavedMatch(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVED_MATCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (parsed && parsed.tokens && parsed.players && parsed.phase !== 'game_over') {
      const counts = new Map<string, number>();
      for (const tok of Object.values(parsed.tokens)) {
        if (tok.progress >= 0 && tok.progress <= 55) {
          const k = `${tok.color}:${tok.progress}`;
          counts.set(k, (counts.get(k) ?? 0) + 1);
        }
      }
      for (const [id, tok] of Object.entries(parsed.tokens)) {
        const count =
          tok.progress >= 0 && tok.progress <= 55
            ? counts.get(`${tok.color}:${tok.progress}`) ?? 1
            : 1;
        const allowPair = canFormDoublePairAtSquare(tok.color, tok.progress);
        if (!tok.pairStatus) {
          const inferred =
            tok.progress === 56
              ? 'finished'
              : tok.progress < 0
              ? 'single'
              : count >= 2
              ? allowPair
                ? 'active_double_pair'
                : 'unpaired_shared'
              : 'single';
          parsed.tokens[id] = { ...tok, pairStatus: inferred };
        } else if (tok.pairStatus === 'active_double_pair' && (!allowPair || count < 2)) {
          parsed.tokens[id] = {
            ...tok,
            pairStatus: count >= 2 ? 'unpaired_shared' : 'single',
          };
        }
      }
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveMatchState(state: GameState | null): void {
  try {
    if (!state || state.phase === 'game_over') {
      localStorage.removeItem(SAVED_MATCH_KEY);
    } else {
      localStorage.setItem(SAVED_MATCH_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore
  }
}
