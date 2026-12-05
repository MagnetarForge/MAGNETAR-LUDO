import React, { useEffect, useState } from 'react';
import { DiceRollEntry, PlayerColor } from '../game/types';

export type DiceAnimationState = 'waiting' | 'active' | 'rolling' | 'result';

interface Dice3DProps {
  color: PlayerColor;
  value: number;
  isActive: boolean;
  canRoll: boolean;
  isRolling: boolean;
  isMoving?: boolean;
  isResultPulse?: boolean;
  playerName: string;
  consecutiveSixes: number;
  turnRolls?: DiceRollEntry[];
  selectedRollId?: string | null;
  activeMoveValue?: number | null;
  usableRollIds?: string[];
  pendingBonusRoll?: boolean;
  activeCount: number;
  finishedCount: number;
  participating: boolean;
  onRoll: () => void;
  onSelectRoll?: (rollId: string) => void;
}

interface NeonProfile {
  edgeHex: string;
  spillHex: string;
  textHex: string;
  haloRgb: string;
  label: string;
}

const DICE_NEON_PROFILES: Record<PlayerColor, NeonProfile> = {
  red: {
    edgeHex: '#FF2D55',
    spillHex: '#E11D48',
    textHex: '#FF758F',
    haloRgb: '255, 45, 85',
    label: 'Crimson',
  },
  green: {
    edgeHex: '#10E596',
    spillHex: '#059669',
    textHex: '#5EEAD4',
    haloRgb: '16, 229, 150',
    label: 'Emerald',
  },
  yellow: {
    edgeHex: '#FFD60A',
    spillHex: '#F59E0B',
    textHex: '#FDE047',
    haloRgb: '255, 214, 10',
    label: 'Solar',
  },
  blue: {
    edgeHex: '#3898FF',
    spillHex: '#2563EB',
    textHex: '#7CC4FF',
    haloRgb: '56, 152, 255',
    label: 'Cobalt',
  },
};

const FACE_ROTATIONS: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: -90, y: 0 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: 90, y: 0 },
  6: { x: 0, y: 180 },
};

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const DiceFace: React.FC<{
  faceNumber: number;
  transform: string;
  neon: NeonProfile;
  diceState: DiceAnimationState;
}> = ({ faceNumber, transform, neon, diceState }) => {
  const activePips = PIP_LAYOUTS[faceNumber];
  const isWaiting = diceState === 'waiting';
  const isBoosted = diceState === 'rolling' || diceState === 'result';

  const edgeColor = isWaiting
    ? `rgba(${neon.haloRgb}, 0.2)`
    : isBoosted
    ? `rgba(${neon.haloRgb}, 0.78)`
    : `rgba(${neon.haloRgb}, 0.56)`;

  const faceShadow = isBoosted
    ? `0 0 9px rgba(${neon.haloRgb}, 0.34), inset 0 0 9px rgba(${neon.haloRgb}, 0.28), inset 0 1.5px 2px rgba(255,255,255,0.22), inset -1px -2px 5px rgba(0,0,0,0.75)`
    : diceState === 'active'
    ? `0 0 6px rgba(${neon.haloRgb}, 0.2), inset 0 0 6px rgba(${neon.haloRgb}, 0.16), inset 0 1.5px 2px rgba(255,255,255,0.18), inset -1px -2px 5px rgba(0,0,0,0.72)`
    : `inset 0 0 3px rgba(${neon.haloRgb}, 0.06), inset 0 1px 2px rgba(255,255,255,0.09), inset -1px -2px 4px rgba(0,0,0,0.68)`;

  return (
    <div
      className="dice-face absolute inset-0 grid grid-cols-3 grid-rows-3 place-items-center rounded-[9px] p-1.5"
      style={{
        transform,
        background: isWaiting
          ? 'linear-gradient(145deg, #212A3D 0%, #141B29 58%, #0C111B 100%)'
          : 'linear-gradient(145deg, #29354D 0%, #172031 58%, #0E1420 100%)',
        border: `1px solid ${edgeColor}`,
        boxShadow: faceShadow,
      }}
    >
      {/* Glossy top-left studio reflection */}
      <div
        className="pointer-events-none absolute inset-0 rounded-[8px]"
        style={{
          background: isWaiting
            ? 'linear-gradient(135deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0) 46%)'
            : 'linear-gradient(135deg, rgba(255,255,255,0.19) 0%, rgba(255,255,255,0.04) 34%, rgba(255,255,255,0) 56%)',
        }}
      />
      {/* Subtle internal rim spill along lower-right bevel */}
      {!isWaiting && (
        <div
          className="pointer-events-none absolute inset-0 rounded-[8px]"
          style={{
            background: `radial-gradient(circle at 84% 84%, rgba(${neon.haloRgb}, ${
              isBoosted ? 0.24 : 0.14
            }) 0%, transparent 58%)`,
          }}
        />
      )}
      {Array.from({ length: 9 }).map((_, idx) => {
        const hasPip = activePips.includes(idx);
        return (
          <div key={idx} className="relative flex h-2 w-2 items-center justify-center">
            {hasPip && (
              <span
                className="block h-2 w-2 rounded-full"
                style={{
                  background:
                    faceNumber === 6
                      ? `radial-gradient(circle at 35% 30%, #FFFFFF 0%, ${neon.edgeHex} 68%, #0F172A 100%)`
                      : isWaiting
                      ? 'radial-gradient(circle at 35% 30%, #E2E8F0 0%, #94A3B8 65%, #64748B 100%)'
                      : 'radial-gradient(circle at 35% 30%, #FFFFFF 0%, #E2E8F0 60%, #94A3B8 100%)',
                  boxShadow:
                    faceNumber === 6 && !isWaiting
                      ? `0 1.5px 2px rgba(0,0,0,0.85), 0 0 6px rgba(${neon.haloRgb}, 0.65)`
                      : '0 1.5px 2px rgba(0,0,0,0.85), inset 0 1px 1px rgba(255,255,255,0.8)',
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

export const Dice3D: React.FC<Dice3DProps> = ({
  color,
  value,
  isActive,
  canRoll,
  isRolling,
  isMoving = false,
  isResultPulse = false,
  playerName,
  consecutiveSixes,
  turnRolls = [],
  selectedRollId = null,
  activeMoveValue = null,
  usableRollIds = [],
  pendingBonusRoll = false,
  activeCount,
  finishedCount,
  participating,
  onRoll,
  onSelectRoll,
}) => {
  const neon = DICE_NEON_PROFILES[color];
  const [spinCount, setSpinCount] = useState(0);

  useEffect(() => {
    if (isRolling) {
      setSpinCount((c) => c + 1);
    }
  }, [isRolling]);

  if (!participating) {
    return (
      <div
        className="flex h-[98px] w-full flex-col items-center justify-center rounded-2xl border border-slate-800/60 bg-slate-900/35 px-3 py-2 opacity-35 select-none sm:h-[106px]"
        data-dice-station={color}
        data-participating="false"
      >
        <span className="text-xs font-medium text-slate-500">Vacant Seat</span>
        <span className="mt-0.5 text-[11px] text-slate-600">{neon.label}</span>
      </div>
    );
  }

  const diceState: DiceAnimationState = !isActive
    ? 'waiting'
    : isRolling
    ? 'rolling'
    : isResultPulse
    ? 'result'
    : 'active';

  const baseRot = FACE_ROTATIONS[value] ?? FACE_ROTATIONS[1];
  const rotX = baseRot.x + spinCount * 360 + (isRolling ? 180 : -11);
  const rotY = baseRot.y + spinCount * 360 + (isRolling ? 270 : 12);

  const cubeSize = 46;
  const half = cubeSize / 2;

  // Neutral hairline borders keep the card clean without artificial neon rectangle frames
  const stationBorderColor = isActive
    ? 'rgba(148, 163, 184, 0.24)'
    : 'rgba(51, 65, 85, 0.45)';

  // Subtle player-colored background tint inside the active card (zero harsh outer neon box-shadow)
  const stationBackground = isActive
    ? `linear-gradient(125deg, #101726 0%, #101726 52%, rgba(${neon.haloRgb}, ${
        diceState === 'rolling' || diceState === 'result' ? 0.11 : 0.075
      }) 100%)`
    : 'linear-gradient(125deg, rgba(12, 18, 30, 0.92) 0%, rgba(12, 18, 30, 0.88) 100%)';

  const stationShadow = isActive
    ? '0 10px 24px -10px rgba(0, 0, 0, 0.78)'
    : '0 4px 12px -6px rgba(0, 0, 0, 0.52)';

  const radialCoreAlpha =
    diceState === 'rolling' || diceState === 'result'
      ? 0.42
      : diceState === 'active'
      ? 0.27
      : 0.04;

  const radialMidAlpha =
    diceState === 'rolling' || diceState === 'result'
      ? 0.18
      : diceState === 'active'
      ? 0.11
      : 0.015;

  return (
    <div
      data-dice-station={color}
      data-active={isActive ? 'true' : 'false'}
      data-dice-state={diceState}
      data-participating="true"
      className="relative flex h-[98px] w-full items-center justify-between gap-1.5 overflow-clip rounded-2xl border px-2.5 py-2 transition-[border-color,box-shadow,background] duration-300 sm:h-[106px] sm:gap-2.5 sm:px-3.5 sm:py-2.5"
      style={{
        background: stationBackground,
        borderColor: stationBorderColor,
        boxShadow: stationShadow,
      }}
    >
      {/* Locked 4-Row Aligned Typography Column (never shifts during rolling or result states) */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-center gap-0.5">
        {/* Row 1: Color indicator + Player Name */}
        <div className="flex h-[18px] items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full transition-shadow duration-300"
            style={{
              background: isActive
                ? `radial-gradient(circle at 30% 30%, #FFFFFF, ${neon.edgeHex})`
                : `radial-gradient(circle at 30% 30%, #CBD5E1, rgba(${neon.haloRgb}, 0.55))`,
              boxShadow: isActive
                ? `0 0 8px rgba(${neon.haloRgb}, 0.65)`
                : 'none',
            }}
          />
          <span
            className={`truncate font-display text-xs font-semibold leading-none sm:text-sm ${
              isActive ? 'text-white' : 'text-slate-300'
            }`}
          >
            {playerName}
          </span>
        </div>

        {/* Row 2: Active / Waiting indicator with restrained player-colored accent + streak */}
        <div className="flex h-[15px] items-center gap-1.5 overflow-clip">
          {isActive ? (
            <span
              data-your-turn={color}
              className="relative inline-flex items-center gap-1.5 whitespace-nowrap font-display text-[10px] font-extrabold leading-none tracking-wider uppercase"
              style={{
                color: neon.textHex,
                textShadow: `0 0 10px rgba(${neon.haloRgb}, 0.32)`,
              }}
            >
              <span
                aria-hidden="true"
                className="h-[3px] w-3 rounded-full"
                style={{
                  background: `linear-gradient(90deg, ${neon.edgeHex}, rgba(${neon.haloRgb}, 0.25))`,
                }}
              />
              YOUR TURN
            </span>
          ) : (
            <span className="whitespace-nowrap text-[10px] font-semibold leading-none tracking-wider text-slate-500 uppercase">
              WAITING
            </span>
          )}
          {isActive && consecutiveSixes > 0 && (
            <span className="whitespace-nowrap font-mono-tabular text-[10px] font-semibold leading-none text-amber-300">
              · {consecutiveSixes}×6
            </span>
          )}
          {isActive && consecutiveSixes === 0 && pendingBonusRoll && (
            <span className="whitespace-nowrap font-mono-tabular text-[10px] font-semibold leading-none text-emerald-300">
              · BONUS
            </span>
          )}
        </div>

        {/* Row 3: Pending dice chips during active roll/move sequence, otherwise Out / Home progress */}
        <div className="flex h-[16px] items-center overflow-clip">
          {isActive && turnRolls.length > 0 ? (
            <div
              className="flex items-center gap-1"
              data-dice-pending-rolls={color}
            >
              {turnRolls.map((entry) => {
                const isSelected = entry.id === selectedRollId;
                const isUsed = entry.status === 'used';
                const isUnavailable = entry.status === 'unavailable';
                const isUsable = usableRollIds.includes(entry.id);
                const chipStatus = isSelected
                  ? 'selected'
                  : isUsed
                  ? 'used'
                  : isUnavailable
                  ? 'unavailable'
                  : isUsable
                  ? 'available'
                  : 'waiting';

                return (
                  <button
                    key={entry.id}
                    type="button"
                    disabled={!isUsable || !onSelectRoll || isMoving || isRolling}
                    onClick={() => onSelectRoll?.(entry.id)}
                    data-card-roll-id={entry.id}
                    data-card-roll-status={chipStatus}
                    className={`flex h-[15px] min-w-[17px] items-center justify-center rounded-[4px] border px-1 font-mono-tabular text-[10px] font-bold leading-none transition-colors ${
                      isSelected
                        ? 'border-white bg-white/15 text-white'
                        : isUsed
                        ? 'border-slate-700/50 bg-slate-900/50 text-slate-500 line-through opacity-45'
                        : isUnavailable
                        ? 'border-rose-900/50 bg-rose-950/30 text-rose-400/70 line-through opacity-50'
                        : isUsable
                        ? 'cursor-pointer border-slate-600 bg-slate-800/90 text-slate-200 hover:border-slate-400'
                        : 'border-slate-700/60 bg-slate-900/60 text-slate-400 opacity-60'
                    }`}
                  >
                    {entry.value}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="truncate whitespace-nowrap font-mono-tabular text-[10px] leading-none tracking-tight text-slate-400 sm:text-[11px]">
              {activeCount} Board · {finishedCount} Home
            </span>
          )}
        </div>

        {/* Row 4: Instruction / Result status */}
        <div className="flex h-[16px] items-center overflow-clip">
          <span className="truncate whitespace-nowrap text-[10px] font-medium leading-none sm:text-[11px]">
            {isActive ? (
              canRoll && consecutiveSixes > 0 ? (
                <span style={{ color: neon.textHex }}>One more roll!</span>
              ) : canRoll ? (
                <span style={{ color: neon.textHex }}>Tap die to roll</span>
              ) : isRolling ? (
                <span className="text-white">Rolling…</span>
              ) : isMoving ? (
                <span className="text-sky-300">Moving…</span>
              ) : isResultPulse ? (
                <span className="font-semibold text-white">
                  Pick orb ({activeMoveValue ?? value} sq)
                </span>
              ) : (
                <span className="text-emerald-300">
                  Pick orb ({activeMoveValue ?? value} sq)
                </span>
              )
            ) : (
              <span className="text-slate-500">Last roll: {value}</span>
            )}
          </span>
        </div>
      </div>

      {/* Pre-allocated Fixed-Size Die Stage (radial light dissolves organically without rectangular clipping) */}
      <div className="relative z-10 flex h-[52px] w-[52px] shrink-0 items-center justify-center sm:h-[66px] sm:w-[66px]">
        <button
          type="button"
          onClick={onRoll}
          disabled={!canRoll}
          aria-label={
            canRoll
              ? `Roll ${playerName}'s ${color} die`
              : `${playerName}'s ${color} die (${value}) - ${isActive ? 'rolled' : 'waiting'}`
          }
          data-dice-button={color}
          data-dice-value={value}
          className={`relative flex h-full w-full items-center justify-center rounded-xl transition-transform duration-200 ${
            canRoll
              ? 'cursor-pointer hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
              : 'cursor-not-allowed'
          } ${diceState === 'result' ? 'scale-108' : 'scale-100'}`}
        >
          {/* Soft radial light diffusion emitted from behind the physical cube (zero square edges) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 top-1/2 h-[96px] w-[96px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-300 sm:h-[104px] sm:w-[104px] ${
              diceState === 'rolling' ? 'animate-dice-neon-pulse' : ''
            }`}
            style={{
              background: `radial-gradient(circle at center, rgba(${neon.haloRgb}, ${radialCoreAlpha}) 0%, rgba(${neon.haloRgb}, ${radialMidAlpha}) 34%, rgba(${neon.haloRgb}, 0) 68%)`,
            }}
          />

          {/* Soft contact shadow beneath the 3D cube */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 left-1/2 h-3.5 w-11 -translate-x-1/2 rounded-full blur-[5px]"
            style={{
              background: isActive
                ? `radial-gradient(ellipse at center, rgba(0,0,0,0.85) 0%, rgba(${neon.haloRgb}, 0.25) 55%, transparent 80%)`
                : 'radial-gradient(ellipse at center, rgba(0,0,0,0.65) 0%, transparent 78%)',
            }}
          />

          <div
            className="dice-scene relative flex scale-[0.86] items-center justify-center sm:scale-100"
            style={{ width: cubeSize, height: cubeSize }}
          >
            <div
              className={`dice-cube relative ${isRolling ? 'rolling' : ''}`}
              style={{
                width: cubeSize,
                height: cubeSize,
                transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`,
              }}
            >
              <DiceFace faceNumber={1} transform={`translateZ(${half}px)`} neon={neon} diceState={diceState} />
              <DiceFace faceNumber={6} transform={`rotateY(180deg) translateZ(${half}px)`} neon={neon} diceState={diceState} />
              <DiceFace faceNumber={3} transform={`rotateY(90deg) translateZ(${half}px)`} neon={neon} diceState={diceState} />
              <DiceFace faceNumber={4} transform={`rotateY(-90deg) translateZ(${half}px)`} neon={neon} diceState={diceState} />
              <DiceFace faceNumber={2} transform={`rotateX(90deg) translateZ(${half}px)`} neon={neon} diceState={diceState} />
              <DiceFace faceNumber={5} transform={`rotateX(-90deg) translateZ(${half}px)`} neon={neon} diceState={diceState} />
            </div>
          </div>
        </button>
      </div>
    </div>
  );
};
