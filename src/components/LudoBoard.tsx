import React, { useMemo, useState } from 'react';
import {
  HOME_LANE_COORDS,
  MAIN_TRACK_COORDS,
  PLAYER_PALETTES,
  STAR_TRACK_INDICES,
  START_TRACK_COLOR,
  YARD_TOKEN_CENTERS,
  getTokenBoardPosition,
} from '../game/boardGeometry';
import {
  ActiveMoveAnimation,
  GameState,
  MoveOption,
  PlayerColor,
  TokenState,
} from '../game/types';
import { isActiveDoublePairGroup } from '../game/rules';
import { OrbPairStack, OrbTokenButton } from './OrbToken';

interface LudoBoardProps {
  gameState: GameState;
  showMoveHints: boolean;
  activeAnimation: ActiveMoveAnimation | null;
  stepDurationMs: number;
  captureReturnDurationMs: number;
  onSelectMove: (moveId: string) => void;
}

interface CellCluster {
  key: string;
  x: number;
  y: number;
  groups: {
    color: PlayerColor;
    tokens: TokenState[];
    isActivePair: boolean;
    isUnpairedShared: boolean;
    movesByTokenId: Map<string, MoveOption>;
    pairMove?: MoveOption;
  }[];
}

export const LudoBoard: React.FC<LudoBoardProps> = ({
  gameState,
  showMoveHints,
  activeAnimation,
  stepDurationMs,
  captureReturnDurationMs,
  onSelectMove,
}) => {
  const [hoveredMove, setHoveredMove] = useState<MoveOption | null>(null);
  const [captureReturnLaunched, setCaptureReturnLaunched] = useState(false);

  React.useEffect(() => {
    if (activeAnimation?.stage === 'capturing') {
      setCaptureReturnLaunched(false);
      const raf = window.requestAnimationFrame(() => {
        setCaptureReturnLaunched(true);
      });
      return () => window.cancelAnimationFrame(raf);
    }
    setCaptureReturnLaunched(false);
  }, [activeAnimation?.stage]);

  React.useEffect(() => {
    setHoveredMove(null);
  }, [gameState.phase, gameState.currentRoll, gameState.currentTurnIndex]);

  const activePlayerColor = gameState.players[gameState.currentTurnIndex].color;

  const cellLookup = useMemo(() => {
    const map = new Map<
      string,
      {
        trackIndex?: number;
        startColor?: PlayerColor;
        isStar?: boolean;
        homeColor?: PlayerColor;
      }
    >();

    MAIN_TRACK_COORDS.forEach((coord, index) => {
      map.set(`${coord.row},${coord.col}`, {
        trackIndex: index,
        startColor: START_TRACK_COLOR[index],
        isStar: STAR_TRACK_INDICES.has(index),
      });
    });

    (Object.keys(HOME_LANE_COORDS) as PlayerColor[]).forEach((color) => {
      HOME_LANE_COORDS[color].forEach((coord) => {
        map.set(`${coord.row},${coord.col}`, { homeColor: color });
      });
    });

    return map;
  }, []);

  const hiddenTokenIds = useMemo(() => {
    const hidden = new Set<string>();
    if (!activeAnimation) return hidden;
    activeAnimation.move.tokenIds.forEach((id) => hidden.add(id));
    if (activeAnimation.stage === 'capturing') {
      activeAnimation.move.willCaptureIds.forEach((id) => hidden.add(id));
    }
    return hidden;
  }, [activeAnimation]);

  // Group static tokens by board coordinate and distinguish active double pairs vs unpaired shared-square tokens
  const clusters = useMemo<CellCluster[]>(() => {
    const byPos = new Map<string, TokenState[]>();
    for (const token of Object.values(gameState.tokens)) {
      if (hiddenTokenIds.has(token.id)) continue;
      const pos = getTokenBoardPosition(token.color, token.index, token.progress);
      const key = `${pos.x.toFixed(2)},${pos.y.toFixed(2)}`;
      const arr = byPos.get(key) ?? [];
      arr.push(token);
      byPos.set(key, arr);
    }

    const isLocked = Boolean(activeAnimation);
    const result: CellCluster[] = [];

    for (const [key, tokens] of byPos.entries()) {
      const first = tokens[0];
      const pos = getTokenBoardPosition(first.color, first.index, first.progress);

      const byColor = new Map<PlayerColor, TokenState[]>();
      for (const t of tokens) {
        const list = byColor.get(t.color) ?? [];
        list.push(t);
        byColor.set(t.color, list);
      }

      const groups = Array.from(byColor.entries()).map(([color, groupTokens]) => {
        const sortedTokens = [...groupTokens].sort((a, b) => a.index - b.index);
        const isActivePair = isActiveDoublePairGroup(sortedTokens);
        const isUnpairedShared = !isActivePair && sortedTokens.length >= 2;
        const movesByTokenId = new Map<string, MoveOption>();
        let pairMove: MoveOption | undefined;

        if (!isLocked) {
          if (isActivePair) {
            const ids = new Set(sortedTokens.map((t) => t.id));
            pairMove = gameState.legalMoves.find(
              (m) =>
                m.color === color &&
                m.kind === 'pair' &&
                m.tokenIds.every((id) => ids.has(id))
            );
          } else {
            for (const tok of sortedTokens) {
              const found = gameState.legalMoves.find(
                (m) =>
                  m.color === color &&
                  (m.kind === 'single' || m.kind === 'release') &&
                  m.tokenIds.includes(tok.id)
              );
              if (found) {
                movesByTokenId.set(tok.id, found);
              }
            }
          }
        }

        return {
          color,
          tokens: sortedTokens,
          isActivePair,
          isUnpairedShared,
          movesByTokenId,
          pairMove,
        };
      });

      result.push({ key, x: pos.x, y: pos.y, groups });
    }
    return result;
  }, [gameState.tokens, gameState.legalMoves, hiddenTokenIds, activeAnimation]);

  // Compute current position and trail for active step-by-step moving orb or stacked pair
  const movingOrbRender = useMemo(() => {
    if (!activeAnimation) return null;
    const { move, stepPath, stepIndex, stage } = activeAnimation;
    const movingTokens = move.tokenIds
      .map((id) => gameState.tokens[id])
      .filter(Boolean)
      .sort((a, b) => a.index - b.index);
    const leadToken = movingTokens[0];
    if (!leadToken) return null;

    const currentProgress =
      stepIndex <= 0
        ? move.fromProgress
        : stepPath[Math.min(stepIndex - 1, stepPath.length - 1)];

    const pos = getTokenBoardPosition(
      move.color,
      leadToken.index,
      currentProgress
    );

    const visitedCoords =
      stage === 'stepping'
        ? stepPath.slice(0, stepIndex).map((p) =>
            getTokenBoardPosition(move.color, leadToken.index, p)
          )
        : [];

    const capturingTokens =
      stage === 'capturing'
        ? move.willCaptureIds
            .map((id) => gameState.tokens[id])
            .filter(Boolean)
            .map((enemy) => ({
              token: enemy,
              fromPos: getTokenBoardPosition(enemy.color, enemy.index, enemy.progress),
              yardPos: getTokenBoardPosition(enemy.color, enemy.index, -1),
            }))
        : [];

    return {
      move,
      movingTokens,
      leadToken,
      pos,
      currentProgress,
      stepIndex,
      stage,
      visitedCoords,
      capturingTokens,
    };
  }, [activeAnimation, gameState.tokens]);

  const previewDestination = useMemo(() => {
    if (!showMoveHints || !hoveredMove) return null;
    const sampleToken = gameState.tokens[hoveredMove.tokenIds[0]];
    if (!sampleToken) return null;
    return getTokenBoardPosition(
      hoveredMove.color,
      sampleToken.index,
      hoveredMove.toProgress
    );
  }, [hoveredMove, showMoveHints, gameState.tokens]);

  const renderYard = (
    color: PlayerColor,
    gridArea: string,
    playerName: string,
    active: boolean
  ) => {
    const palette = PLAYER_PALETTES[color];
    const isTurn = active && activePlayerColor === color;

    return (
      <div
        key={`yard-${color}`}
        style={{
          gridArea,
          backgroundColor: palette.hex,
        }}
        className={`relative flex items-center justify-center p-[14%] transition-all duration-200 ${
          !active ? 'opacity-50 saturate-50' : ''
        }`}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: isTurn
              ? `inset 0 0 0 3px rgba(255,255,255,0.55), inset 0 0 22px rgba(255,255,255,0.22)`
              : 'inset 0 0 0 1px rgba(0,0,0,0.2)',
          }}
        />
        <div
          className="relative h-full w-full rounded-[18%] bg-[#F7F4EC] shadow-inner"
          style={{
            boxShadow: 'inset 0 2px 6px rgba(15,23,42,0.18), 0 4px 12px rgba(0,0,0,0.22)',
          }}
        />
        <span className="pointer-events-none absolute bottom-1 left-2 max-w-[85%] truncate font-display text-[9px] font-bold tracking-wide text-white/95 drop-shadow sm:bottom-1.5 sm:left-2.5 sm:text-[11px]">
          {active ? playerName : `${palette.name} (Off)`}
        </span>
      </div>
    );
  };

  const renderTrackAndLaneCells = () => {
    const cells: React.ReactNode[] = [];
    for (let row = 0; row < 15; row++) {
      for (let col = 0; col < 15; col++) {
        const inTopLeft = row < 6 && col < 6;
        const inTopRight = row < 6 && col > 8;
        const inBottomLeft = row > 8 && col < 6;
        const inBottomRight = row > 8 && col > 8;
        const inCenter = row >= 6 && row <= 8 && col >= 6 && col <= 8;
        if (inTopLeft || inTopRight || inBottomLeft || inBottomRight || inCenter) {
          continue;
        }

        const info = cellLookup.get(`${row},${col}`);
        let bg = '#F4F1EA';
        let textColor = '#334155';

        if (info?.homeColor) {
          bg = PLAYER_PALETTES[info.homeColor].hex;
          textColor = '#FFFFFF';
        } else if (info?.startColor) {
          bg = PLAYER_PALETTES[info.startColor].hex;
          textColor = '#FFFFFF';
        }

        const arrowChar =
          info?.startColor === 'red'
            ? '→'
            : info?.startColor === 'green'
            ? '↓'
            : info?.startColor === 'yellow'
            ? '←'
            : info?.startColor === 'blue'
            ? '↑'
            : null;

        cells.push(
          <div
            key={`cell-${row}-${col}`}
            style={{
              gridRow: row + 1,
              gridColumn: col + 1,
              backgroundColor: bg,
              color: textColor,
            }}
            className="relative flex items-center justify-center border-[0.5px] border-slate-400/55 select-none"
          >
            {info?.isStar && (
              <svg
                viewBox="0 0 24 24"
                className="h-[62%] w-[62%] text-slate-500/80"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2.2l2.6 6.4 6.9.6-5.2 4.5 1.6 6.8L12 16.9 6.1 20.5l1.6-6.8-5.2-4.5 6.9-.6L12 2.2z" />
              </svg>
            )}
            {arrowChar && (
              <span className="text-[13px] font-extrabold leading-none text-white/95 drop-shadow-sm">
                {arrowChar}
              </span>
            )}
          </div>
        );
      }
    }
    return cells;
  };

  const renderYardSockets = () => {
    return (Object.keys(YARD_TOKEN_CENTERS) as PlayerColor[]).flatMap((color) => {
      const palette = PLAYER_PALETTES[color];
      return YARD_TOKEN_CENTERS[color].map((pt, idx) => (
        <div
          key={`socket-${color}-${idx}`}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            left: `${(pt.x / 15) * 100}%`,
            top: `${(pt.y / 15) * 100}%`,
            width: '5.3%',
            height: '5.3%',
            backgroundColor: palette.softBg,
            border: `1.5px solid ${palette.hex}66`,
            boxShadow: 'inset 0 2px 4px rgba(15,23,42,0.2)',
          }}
        />
      ));
    });
  };

  return (
    <div
      className="relative aspect-square w-full max-w-[min(640px,94vw)] rounded-[20px] border border-slate-700/80 bg-[#182132] p-2 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.8)] sm:rounded-[22px] sm:p-3.5 lg:max-w-[min(620px,calc(100vh-164px))]"
      data-testid="ludo-board"
    >
      <div className="relative h-full w-full overflow-hidden rounded-[14px] border border-slate-300/60 bg-[#F4F1EA]">
        <div
          className="grid h-full w-full"
          style={{
            gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
            gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
          }}
        >
          {renderYard('red', '1 / 1 / 7 / 7', gameState.players[0].name, gameState.players[0].active)}
          {renderYard('green', '1 / 10 / 7 / 16', gameState.players[1].name, gameState.players[1].active)}
          {renderYard('yellow', '10 / 10 / 16 / 16', gameState.players[2].name, gameState.players[2].active)}
          {renderYard('blue', '10 / 1 / 16 / 7', gameState.players[3].name, gameState.players[3].active)}

          {renderTrackAndLaneCells()}

          <div
            style={{ gridArea: '7 / 7 / 10 / 10' }}
            className="relative border border-slate-400/70"
          >
            <svg viewBox="0 0 300 300" className="h-full w-full" aria-label="Home Finish Center">
              <polygon points="0,0 150,150 0,300" fill={PLAYER_PALETTES.red.hex} stroke="#F4F1EA" strokeWidth="3" />
              <polygon points="0,0 300,0 150,150" fill={PLAYER_PALETTES.green.hex} stroke="#F4F1EA" strokeWidth="3" />
              <polygon points="300,0 300,300 150,150" fill={PLAYER_PALETTES.yellow.hex} stroke="#F4F1EA" strokeWidth="3" />
              <polygon points="0,300 150,150 300,300" fill={PLAYER_PALETTES.blue.hex} stroke="#F4F1EA" strokeWidth="3" />
              <circle cx="150" cy="150" r="34" fill="#0F172A" stroke="#F8FAFC" strokeWidth="4" />
              <circle cx="150" cy="150" r="22" fill="none" stroke="#FBBF24" strokeWidth="2.5" strokeDasharray="6 4" />
              <circle cx="150" cy="150" r="8" fill="#F8FAFC" />
            </svg>
          </div>
        </div>

        {renderYardSockets()}

        {previewDestination && (
          <div
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-slate-900 bg-white/45 shadow-md"
            style={{
              left: `${(previewDestination.x / 15) * 100}%`,
              top: `${(previewDestination.y / 15) * 100}%`,
              width: '5.8%',
              height: '5.8%',
            }}
          />
        )}

        {movingOrbRender?.visitedCoords.map((pt, idx) => {
          const isCurrent = idx === movingOrbRender.visitedCoords.length - 1;
          return (
            <div
              key={`trail-${idx}`}
              className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-150"
              style={{
                left: `${(pt.x / 15) * 100}%`,
                top: `${(pt.y / 15) * 100}%`,
                width: '5.1%',
                height: '5.1%',
                border: `2px solid ${PLAYER_PALETTES[movingOrbRender.move.color].rimHex}`,
                backgroundColor: isCurrent
                  ? `${PLAYER_PALETTES[movingOrbRender.move.color].hex}30`
                  : `${PLAYER_PALETTES[movingOrbRender.move.color].hex}14`,
                opacity: isCurrent ? 1 : 0.55,
              }}
            />
          );
        })}

        {/* Active Tokens, Double Pairs & Broken Unpaired Shared-Square Orbs */}
        {clusters.map((cluster) => {
          const multiGroup = cluster.groups.length > 1;
          return (
            <div
              key={cluster.key}
              className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
              style={{
                left: `${(cluster.x / 15) * 100}%`,
                top: `${(cluster.y / 15) * 100}%`,
                width: multiGroup ? '8.2%' : '5.2%',
                height: '5.2%',
              }}
            >
              <div className="pointer-events-auto flex h-full w-full items-center justify-center gap-0.5">
                {cluster.groups.map((grp) => {
                  const palette = PLAYER_PALETTES[grp.color];
                  const pairHovered = Boolean(
                    grp.pairMove && hoveredMove?.id === grp.pairMove.id
                  );
                  const isActivePlayerGroup = grp.color === activePlayerColor && gameState.phase === 'awaiting_move';
                  const pairUnavailableOnTurn =
                    grp.isActivePair && isActivePlayerGroup && !grp.pairMove;
                  const pairSteps = grp.pairMove
                    ? grp.pairMove.toProgress - grp.pairMove.fromProgress
                    : 0;

                  return (
                    <div
                      key={`${cluster.key}-${grp.color}`}
                      data-double-stack={grp.isActivePair ? grp.color : undefined}
                      data-unpaired-shared={grp.isUnpairedShared ? grp.color : undefined}
                      data-pair-disabled={pairUnavailableOnTurn ? 'true' : undefined}
                      className={`relative ${multiGroup ? 'h-[82%] w-[48%]' : 'h-full w-full'}`}
                    >
                      {grp.isActivePair ? (
                        (() => {
                          const bottomTok = grp.tokens[0];
                          const topTok = grp.tokens[1];
                          const canMovePair = Boolean(grp.pairMove);

                          const stackVisual = (
                            <div
                              className={`relative h-full w-full ${
                                canMovePair ? 'animate-orb-legal' : ''
                              }`}
                            >
                              <div className="absolute inset-0 z-10 translate-y-[30%] scale-[0.84]">
                                <OrbTokenButton
                                  tokenId={bottomTok.id}
                                  tokenNumber={bottomTok.index + 1}
                                  color={grp.color}
                                  isLegal={false}
                                  isSelected={canMovePair || pairHovered}
                                  dimmed={pairUnavailableOnTurn}
                                  compact={multiGroup}
                                  stackPosition="bottom"
                                  label={`${grp.color} orb ${bottomTok.index + 1} (pair base)`}
                                />
                              </div>
                              <div className="absolute inset-0 z-20 -translate-y-[30%] scale-[0.84]">
                                <OrbTokenButton
                                  tokenId={topTok.id}
                                  tokenNumber={topTok.index + 1}
                                  color={grp.color}
                                  isLegal={false}
                                  isSelected={canMovePair || pairHovered}
                                  dimmed={pairUnavailableOnTurn}
                                  compact={multiGroup}
                                  stackPosition="top"
                                  label={`${grp.color} orb ${topTok.index + 1} (pair top)`}
                                />
                              </div>
                              {canMovePair && (
                                <span
                                  className={`pointer-events-none absolute ${
                                    cluster.y < 1.2 ? '-bottom-[44%]' : '-top-[34%]'
                                  } left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded px-1 py-[1px] font-mono-tabular text-[8px] font-extrabold leading-none text-white shadow-md`}
                                  style={{
                                    backgroundColor: '#0B1120',
                                    border: `1px solid ${palette.rimHex}`,
                                  }}
                                >
                                  2× +{pairSteps}
                                </span>
                              )}
                            </div>
                          );

                          if (canMovePair && grp.pairMove) {
                            return (
                              <button
                                type="button"
                                data-pair-move={grp.pairMove.id}
                                data-orb-color={grp.color}
                                data-legal-move="true"
                                aria-label={`${grp.color} double pair (${pairSteps} squares)`}
                                onClick={() => {
                                  setHoveredMove(null);
                                  onSelectMove(grp.pairMove!.id);
                                }}
                                onMouseEnter={() => setHoveredMove(grp.pairMove!)}
                                onMouseLeave={() => setHoveredMove(null)}
                                className="group relative flex h-full w-full cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                              >
                                {stackVisual}
                              </button>
                            );
                          }

                          return (
                            <div
                              className="relative flex h-full w-full cursor-not-allowed items-center justify-center select-none"
                              aria-label={`${grp.color} double pair (unavailable)`}
                            >
                              {stackVisual}
                            </div>
                          );
                        })()
                      ) : grp.isUnpairedShared ? (
                        <>
                          {/* Broken / unpaired shared-square tokens displayed as two distinct slightly offset orbs */}
                          {grp.tokens.slice(0, 2).map((tok, offsetIdx) => {
                            const move = grp.movesByTokenId.get(tok.id);
                            const offsetClass =
                              offsetIdx === 0
                                ? '-translate-x-[24%] -translate-y-[10%] scale-[0.76]'
                                : 'translate-x-[24%] translate-y-[10%] scale-[0.76]';
                            const dist = move
                              ? move.toProgress - move.fromProgress
                              : undefined;
                            return (
                              <div
                                key={tok.id}
                                className={`absolute inset-0 ${
                                  offsetIdx === 0 ? 'z-10' : 'z-20'
                                } ${offsetClass} transition-transform hover:z-30`}
                              >
                                <OrbTokenButton
                                  tokenId={tok.id}
                                  tokenNumber={tok.index + 1}
                                  color={grp.color}
                                  isLegal={Boolean(move)}
                                  distanceBadge={dist !== undefined ? `+${dist}` : undefined}
                                  badgeBelow={cluster.y < 1.2}
                                  compact={multiGroup}
                                  stackPosition={offsetIdx === 0 ? 'bottom' : 'top'}
                                  badgeCorner={offsetIdx === 0 ? 'bottom-left' : 'bottom-right'}
                                  label={`${grp.color} independent orb ${tok.index + 1}${move ? ' playable' : ''}`}
                                  onClick={
                                    move
                                      ? () => {
                                          setHoveredMove(null);
                                          onSelectMove(move.id);
                                        }
                                      : undefined
                                  }
                                  onMouseEnter={() => {
                                    if (move) setHoveredMove(move);
                                  }}
                                  onMouseLeave={() => setHoveredMove(null)}
                                />
                              </div>
                            );
                          })}
                        </>
                      ) : (
                        (() => {
                          const singleTok = grp.tokens[0];
                          const move = grp.movesByTokenId.get(singleTok.id);
                          const badge =
                            move && move.kind !== 'release'
                              ? `+${move.toProgress - move.fromProgress}`
                              : undefined;
                          return (
                            <div className="h-full w-full">
                              <OrbTokenButton
                                tokenId={singleTok.id}
                                tokenNumber={singleTok.index + 1}
                                color={grp.color}
                                isLegal={Boolean(move)}
                                distanceBadge={badge}
                                badgeBelow={cluster.y < 1.2}
                                compact={multiGroup}
                                label={`${grp.color} orb ${singleTok.index + 1}${move ? ' playable' : ''}`}
                                onClick={
                                  move
                                    ? () => {
                                        setHoveredMove(null);
                                        onSelectMove(move.id);
                                      }
                                    : undefined
                                }
                                onMouseEnter={() => {
                                  if (move) setHoveredMove(move);
                                }}
                                onMouseLeave={() => setHoveredMove(null)}
                              />
                            </div>
                          );
                        })()
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Captured Enemy Token(s) Gliding Back to Yard */}
        {movingOrbRender?.capturingTokens.map(({ token, fromPos, yardPos }) => {
          const targetPos = captureReturnLaunched ? yardPos : fromPos;
          return (
            <div
              key={`capture-return-${token.id}`}
              className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${(targetPos.x / 15) * 100}%`,
                top: `${(targetPos.y / 15) * 100}%`,
                width: '5.2%',
                height: '5.2%',
                transition: `left ${captureReturnDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), top ${captureReturnDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                opacity: captureReturnLaunched ? 0.85 : 1,
              }}
            >
              <OrbTokenButton
                tokenId={token.id}
                tokenNumber={token.index + 1}
                color={token.color}
                isLegal={false}
                label={`${token.color} captured orb ${token.index + 1} returning to yard`}
              />
            </div>
          );
        })}

        {/* Dedicated Step-by-Step Animated Moving Orb / Stacked Pair Layer */}
        {movingOrbRender && (
          <div
            data-testid="moving-orb-layer"
            data-anim-step={movingOrbRender.stepIndex}
            data-anim-progress={movingOrbRender.currentProgress}
            data-moving-token-id={movingOrbRender.move.tokenIds.join('+')}
            data-moving-kind={movingOrbRender.move.kind}
            className="pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${(movingOrbRender.pos.x / 15) * 100}%`,
              top: `${(movingOrbRender.pos.y / 15) * 100}%`,
              width: '5.4%',
              height: '5.4%',
              transition: `left ${stepDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), top ${stepDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
            }}
          >
            <div
              key={`hop-${movingOrbRender.stepIndex}`}
              className={`h-full w-full ${
                movingOrbRender.stepIndex > 0 && movingOrbRender.stage === 'stepping'
                  ? 'animate-orb-hop'
                  : ''
              }`}
              style={{
                animationDuration: `${stepDurationMs}ms`,
              }}
            >
              {movingOrbRender.move.kind === 'pair' && movingOrbRender.movingTokens.length >= 2 ? (
                <OrbPairStack
                  color={movingOrbRender.move.color}
                  tokenNumbers={[
                    movingOrbRender.movingTokens[0].index + 1,
                    movingOrbRender.movingTokens[1].index + 1,
                  ]}
                  isSelected
                />
              ) : (
                <OrbTokenButton
                  tokenId={movingOrbRender.leadToken.id}
                  tokenNumber={movingOrbRender.leadToken.index + 1}
                  color={movingOrbRender.move.color}
                  isLegal={false}
                  isSelected
                  label={`${movingOrbRender.move.color} moving orb ${movingOrbRender.leadToken.index + 1}`}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
