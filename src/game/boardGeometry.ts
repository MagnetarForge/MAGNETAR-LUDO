import { PlayerColor } from './types';

export interface GridCoord {
  row: number; // 0..14
  col: number; // 0..14
}

export const PLAYER_ORDER: PlayerColor[] = ['red', 'green', 'yellow', 'blue'];

export const START_OFFSET: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

/**
 * 52-cell clockwise perimeter track on a 15x15 Ludo board.
 * Index 0 is Red's start at (row 6, col 1).
 */
export const MAIN_TRACK_COORDS: GridCoord[] = [
  // Red arm top row -> right (0..4)
  { row: 6, col: 1 }, // 0: Red Start (Safe)
  { row: 6, col: 2 }, // 1
  { row: 6, col: 3 }, // 2
  { row: 6, col: 4 }, // 3
  { row: 6, col: 5 }, // 4
  // Top arm left col -> up (5..10)
  { row: 5, col: 6 }, // 5
  { row: 4, col: 6 }, // 6
  { row: 3, col: 6 }, // 7
  { row: 2, col: 6 }, // 8: Star Safe
  { row: 1, col: 6 }, // 9
  { row: 0, col: 6 }, // 10
  // Top arm middle & right (11..12)
  { row: 0, col: 7 }, // 11: Green lane entrance
  { row: 0, col: 8 }, // 12
  // Top arm right col -> down (13..17)
  { row: 1, col: 8 }, // 13: Green Start (Safe)
  { row: 2, col: 8 }, // 14
  { row: 3, col: 8 }, // 15
  { row: 4, col: 8 }, // 16
  { row: 5, col: 8 }, // 17
  // Right arm top row -> right (18..23)
  { row: 6, col: 9 }, // 18
  { row: 6, col: 10 }, // 19
  { row: 6, col: 11 }, // 20
  { row: 6, col: 12 }, // 21: Star Safe
  { row: 6, col: 13 }, // 22
  { row: 6, col: 14 }, // 23
  // Right arm middle & bottom (24..25)
  { row: 7, col: 14 }, // 24: Yellow lane entrance
  { row: 8, col: 14 }, // 25
  // Right arm bottom row -> left (26..30)
  { row: 8, col: 13 }, // 26: Yellow Start (Safe)
  { row: 8, col: 12 }, // 27
  { row: 8, col: 11 }, // 28
  { row: 8, col: 10 }, // 29
  { row: 8, col: 9 }, // 30
  // Bottom arm right col -> down (31..36)
  { row: 9, col: 8 }, // 31
  { row: 10, col: 8 }, // 32
  { row: 11, col: 8 }, // 33
  { row: 12, col: 8 }, // 34: Star Safe
  { row: 13, col: 8 }, // 35
  { row: 14, col: 8 }, // 36
  // Bottom arm middle & left (37..38)
  { row: 14, col: 7 }, // 37: Blue lane entrance
  { row: 14, col: 6 }, // 38
  // Bottom arm left col -> up (39..43)
  { row: 13, col: 6 }, // 39: Blue Start (Safe)
  { row: 12, col: 6 }, // 40
  { row: 11, col: 6 }, // 41
  { row: 10, col: 6 }, // 42
  { row: 9, col: 6 }, // 43
  // Left arm bottom row -> left (44..49)
  { row: 8, col: 5 }, // 44
  { row: 8, col: 4 }, // 45
  { row: 8, col: 3 }, // 46
  { row: 8, col: 2 }, // 47: Star Safe
  { row: 8, col: 1 }, // 48
  { row: 8, col: 0 }, // 49
  // Left arm middle & top (50..51)
  { row: 7, col: 0 }, // 50: Red lane entrance
  { row: 6, col: 0 }, // 51
];

/**
 * 8 safe squares on the 52-cell perimeter:
 * 4 colored starting squares (0, 13, 26, 39) + 4 star squares (8, 21, 34, 47).
 */
export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_TRACK_INDICES = new Set<number>([8, 21, 34, 47]);

export const START_TRACK_COLOR: Record<number, PlayerColor> = {
  0: 'red',
  13: 'green',
  26: 'yellow',
  39: 'blue',
};

/**
 * 5 colored home-lane cells (progress 51..55). Progress 56 enters the center finish triangle.
 */
export const HOME_LANE_COORDS: Record<PlayerColor, GridCoord[]> = {
  red: [
    { row: 7, col: 1 },
    { row: 7, col: 2 },
    { row: 7, col: 3 },
    { row: 7, col: 4 },
    { row: 7, col: 5 },
  ],
  green: [
    { row: 1, col: 7 },
    { row: 2, col: 7 },
    { row: 3, col: 7 },
    { row: 4, col: 7 },
    { row: 5, col: 7 },
  ],
  yellow: [
    { row: 7, col: 13 },
    { row: 7, col: 12 },
    { row: 7, col: 11 },
    { row: 7, col: 10 },
    { row: 7, col: 9 },
  ],
  blue: [
    { row: 13, col: 7 },
    { row: 12, col: 7 },
    { row: 11, col: 7 },
    { row: 10, col: 7 },
    { row: 9, col: 7 },
  ],
};

/**
 * Exact continuous coordinates (in 0..15 board space) for tokens sitting inside their 6x6 corner yards.
 */
export const YARD_TOKEN_CENTERS: Record<PlayerColor, { x: number; y: number }[]> = {
  red: [
    { x: 2.05, y: 2.05 },
    { x: 3.95, y: 2.05 },
    { x: 2.05, y: 3.95 },
    { x: 3.95, y: 3.95 },
  ],
  green: [
    { x: 11.05, y: 2.05 },
    { x: 12.95, y: 2.05 },
    { x: 11.05, y: 3.95 },
    { x: 12.95, y: 3.95 },
  ],
  yellow: [
    { x: 11.05, y: 11.05 },
    { x: 12.95, y: 11.05 },
    { x: 11.05, y: 12.95 },
    { x: 12.95, y: 12.95 },
  ],
  blue: [
    { x: 2.05, y: 11.05 },
    { x: 3.95, y: 11.05 },
    { x: 2.05, y: 12.95 },
    { x: 3.95, y: 12.95 },
  ],
};

/**
 * Center positions inside each player's finishing triangle (within the 3x3 center 6..9 x 6..9).
 */
export const FINISH_TOKEN_CENTERS: Record<PlayerColor, { x: number; y: number }[]> = {
  red: [
    { x: 6.45, y: 7.05 },
    { x: 6.45, y: 7.95 },
    { x: 6.82, y: 7.3 },
    { x: 6.82, y: 7.7 },
  ],
  green: [
    { x: 7.05, y: 6.45 },
    { x: 7.95, y: 6.45 },
    { x: 7.3, y: 6.82 },
    { x: 7.7, y: 6.82 },
  ],
  yellow: [
    { x: 8.55, y: 7.05 },
    { x: 8.55, y: 7.95 },
    { x: 8.18, y: 7.3 },
    { x: 8.18, y: 7.7 },
  ],
  blue: [
    { x: 7.05, y: 8.55 },
    { x: 7.95, y: 8.55 },
    { x: 7.3, y: 8.18 },
    { x: 7.7, y: 8.18 },
  ],
};

export function toGlobalTrackIndex(color: PlayerColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (START_OFFSET[color] + progress) % 52;
}

export function isStarSquare(color: PlayerColor, progress: number): boolean {
  const idx = toGlobalTrackIndex(color, progress);
  return idx !== null && STAR_TRACK_INDICES.has(idx);
}

export function isArrowSquare(color: PlayerColor, progress: number): boolean {
  const idx = toGlobalTrackIndex(color, progress);
  return idx !== null && Boolean(START_TRACK_COLOR[idx]);
}

export function isSpecialNoPairSquare(color: PlayerColor, progress: number): boolean {
  const idx = toGlobalTrackIndex(color, progress);
  return idx !== null && SAFE_TRACK_INDICES.has(idx);
}

export function canFormDoublePairAtSquare(color: PlayerColor, progress: number): boolean {
  return progress >= 0 && progress <= 55 && !isSpecialNoPairSquare(color, progress);
}

export function getTokenBoardPosition(
  color: PlayerColor,
  tokenIndex: number,
  progress: number
): { x: number; y: number } {
  if (progress < 0) {
    return YARD_TOKEN_CENTERS[color][tokenIndex];
  }
  if (progress <= 50) {
    const idx = toGlobalTrackIndex(color, progress)!;
    const cell = MAIN_TRACK_COORDS[idx];
    return { x: cell.col + 0.5, y: cell.row + 0.5 };
  }
  if (progress <= 55) {
    const cell = HOME_LANE_COORDS[color][progress - 51];
    return { x: cell.col + 0.5, y: cell.row + 0.5 };
  }
  return FINISH_TOKEN_CENTERS[color][tokenIndex];
}

export interface PlayerPalette {
  name: string;
  hex: string;
  lightHex: string;
  darkHex: string;
  rimHex: string;
  softBg: string;
}

export const PLAYER_PALETTES: Record<PlayerColor, PlayerPalette> = {
  red: {
    name: 'Crimson',
    hex: '#E11D48',
    lightHex: '#FB7185',
    darkHex: '#881337',
    rimHex: '#FF4D6D',
    softBg: 'rgba(225, 29, 72, 0.14)',
  },
  green: {
    name: 'Emerald',
    hex: '#059669',
    lightHex: '#34D399',
    darkHex: '#064E3B',
    rimHex: '#10B981',
    softBg: 'rgba(5, 150, 105, 0.14)',
  },
  yellow: {
    name: 'Solar',
    hex: '#D97706',
    lightHex: '#FCD34D',
    darkHex: '#78350F',
    rimHex: '#FBBF24',
    softBg: 'rgba(245, 158, 11, 0.15)',
  },
  blue: {
    name: 'Cobalt',
    hex: '#2563EB',
    lightHex: '#60A5FA',
    darkHex: '#1E3A8A',
    rimHex: '#3B82F6',
    softBg: 'rgba(37, 99, 235, 0.15)',
  },
};
