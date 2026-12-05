import React from 'react';
import { PLAYER_PALETTES } from '../game/boardGeometry';
import { PlayerColor } from '../game/types';

interface OrbSphereProps {
  color: PlayerColor;
  sizePx?: number;
  fillContainer?: boolean;
  highlight?: boolean;
  dimmed?: boolean;
  stackPosition?: 'bottom' | 'top';
  badgeCorner?: 'top-left' | 'top-right' | 'bottom-right' | 'bottom-left';
  tokenNumber?: number;
}

export const OrbSphere: React.FC<OrbSphereProps> = ({
  color,
  sizePx = 28,
  fillContainer = false,
  highlight = false,
  dimmed = false,
  stackPosition,
  badgeCorner,
  tokenNumber,
}) => {
  const palette = PLAYER_PALETTES[color];
  const resolvedCorner =
    badgeCorner ?? (stackPosition === 'top' ? 'top-right' : 'bottom-right');

  return (
    <div
      className="relative aspect-square rounded-full transition-transform duration-150"
      style={{
        width: fillContainer ? '100%' : sizePx,
        height: fillContainer ? '100%' : sizePx,
        opacity: dimmed ? 0.55 : 1,
        background:
          stackPosition === 'bottom'
            ? `radial-gradient(circle at 34% 32%, #E2E8F0 0%, ${palette.lightHex} 18%, ${palette.hex} 54%, ${palette.darkHex} 98%)`
            : `radial-gradient(circle at 32% 28%, #FFFFFF 0%, ${palette.lightHex} 24%, ${palette.hex} 58%, ${palette.darkHex} 95%)`,
        boxShadow: highlight
          ? `0 4px 10px rgba(0,0,0,0.6), 0 0 0 2px #FFFFFF, 0 0 12px ${palette.rimHex}`
          : stackPosition === 'top'
          ? `0 5px 7px rgba(0,0,0,0.72), inset 0 -2px 5px rgba(0,0,0,0.45), 0 0 6px ${palette.rimHex}88`
          : `0 3px 6px rgba(0,0,0,0.48), inset 0 -2px 5px rgba(0,0,0,0.45), 0 0 5px ${palette.rimHex}66`,
      }}
    >
      {/* Subtle top-left glossy reflection crescent */}
      <div
        className="pointer-events-none absolute rounded-full"
        style={{
          top: '12%',
          left: '16%',
          width: '36%',
          height: '24%',
          background:
            'radial-gradient(ellipse at center, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0) 75%)',
          transform: 'rotate(-24deg)',
        }}
      />
      {/* Subtle team-colored neon rim arc */}
      <div
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          border: `1.5px solid ${palette.rimHex}`,
          opacity: highlight ? 1 : 0.78,
        }}
      />
      {/* Subtle high-contrast numeric token identity (1..4) at corner rim, preserving glossy orb surface */}
      {tokenNumber !== undefined && (
        <span
          data-orb-number={tokenNumber}
          className="pointer-events-none absolute flex items-center justify-center rounded-full font-mono-tabular font-extrabold leading-none text-white"
          style={{
            fontSize: '7.5px',
            width: '40%',
            height: '40%',
            minWidth: '10px',
            minHeight: '10px',
            right: resolvedCorner.endsWith('right') ? '-7%' : undefined,
            left: resolvedCorner.endsWith('left') ? '-7%' : undefined,
            bottom: resolvedCorner.startsWith('bottom') ? '-7%' : undefined,
            top: resolvedCorner.startsWith('top') ? '-7%' : undefined,
            backgroundColor: '#0B1120',
            border: `1px solid ${palette.rimHex}`,
            boxShadow: '0 1px 3px rgba(0,0,0,0.85)',
          }}
        >
          {tokenNumber}
        </span>
      )}
    </div>
  );
};

interface OrbTokenButtonProps {
  tokenId?: string;
  tokenNumber?: number;
  color: PlayerColor;
  isLegal: boolean;
  isSelected?: boolean;
  dimmed?: boolean;
  distanceBadge?: string;
  badgeBelow?: boolean;
  compact?: boolean;
  stackPosition?: 'bottom' | 'top';
  badgeCorner?: 'top-left' | 'top-right' | 'bottom-right' | 'bottom-left';
  label: string;
  onClick?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export const OrbTokenButton: React.FC<OrbTokenButtonProps> = ({
  tokenId,
  tokenNumber,
  color,
  isLegal,
  isSelected = false,
  dimmed = false,
  distanceBadge,
  badgeBelow = false,
  compact = false,
  stackPosition,
  badgeCorner,
  label,
  onClick,
  onMouseEnter,
  onMouseLeave,
}) => {
  const inner = (
    <div
      className={`relative flex aspect-square w-full items-center justify-center transition-transform duration-150 ${
        isLegal ? 'animate-orb-legal group-hover:scale-115 group-focus-visible:scale-115' : ''
      } ${compact ? 'scale-75' : ''}`}
    >
      {/* Ground contact shadow */}
      <div
        className="pointer-events-none absolute -bottom-[4%] h-[26%] w-[82%] rounded-full"
        style={{
          background: 'rgba(0,0,0,0.48)',
          filter: 'blur(2px)',
        }}
      />

      <div className="relative z-10 h-full w-full">
        <OrbSphere
          color={color}
          fillContainer
          highlight={isLegal || isSelected}
          dimmed={dimmed}
          stackPosition={stackPosition}
          badgeCorner={badgeCorner}
          tokenNumber={tokenNumber}
        />
      </div>

      {isLegal && distanceBadge && (
        <span
          className={`pointer-events-none absolute ${
            badgeBelow ? '-bottom-[28%]' : '-top-[22%]'
          } left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded px-1 py-[1px] font-mono-tabular text-[8px] font-extrabold leading-none text-white shadow-md`}
          style={{
            backgroundColor: '#0B1120',
            border: `1px solid ${PLAYER_PALETTES[color].rimHex}`,
          }}
        >
          {distanceBadge}
        </span>
      )}
    </div>
  );

  if (!onClick || !isLegal) {
    return (
      <div
        className="relative flex h-full w-full items-center justify-center select-none"
        aria-label={label}
        data-token-id={tokenId}
        data-orb-color={color}
        data-stack-role={stackPosition}
      >
        {inner}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      aria-label={label}
      data-token-id={tokenId}
      data-orb-color={color}
      data-stack-role={stackPosition}
      data-legal-move="true"
      className="group relative flex h-full w-full cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      {inner}
    </button>
  );
};

export const OrbPairStack: React.FC<{
  color: PlayerColor;
  tokenNumbers: [number, number];
  isSelected?: boolean;
}> = ({ color, tokenNumbers, isSelected = true }) => {
  return (
    <div className="relative h-full w-full select-none" data-pair-moving={color}>
      <div className="absolute inset-0 z-10 translate-y-[30%] scale-[0.84]">
        <OrbSphere
          color={color}
          fillContainer
          highlight={isSelected}
          stackPosition="bottom"
          tokenNumber={tokenNumbers[0]}
        />
      </div>
      <div className="absolute inset-0 z-20 -translate-y-[30%] scale-[0.84]">
        <OrbSphere
          color={color}
          fillContainer
          highlight={isSelected}
          stackPosition="top"
          tokenNumber={tokenNumbers[1]}
        />
      </div>
    </div>
  );
};
