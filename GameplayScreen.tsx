import React, { useEffect, useState } from 'react';
import { BookOpen, Pause, Settings, Volume2, VolumeX } from 'lucide-react';
import { PLAYER_PALETTES } from '../game/boardGeometry';
import {
  MOVEMENT_TIMING,
  applyDiceRoll,
  applyMove,
  computeMoveStepPath,
  getActivePlayer,
  isRollUsableNow,
  selectPendingRoll,
} from '../game/rules';
import {
  ActiveMoveAnimation,
  GameSettings,
  GameState,
  PlayerColor,
} from '../game/types';
import { soundEngine } from '../utils/sound';
import { Dice3D } from './Dice3D';
import { LudoBoard } from './LudoBoard';
import { OrbSphere } from './OrbToken';

interface GameplayScreenProps {
  gameState: GameState;
  settings: GameSettings;
  isPaused: boolean;
  onUpdateGameState: (next: GameState) => void;
  onToggleSound: () => void;
  onOpenPause: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
}

export const GameplayScreen: React.FC<GameplayScreenProps> = ({
  gameState,
  settings,
  isPaused,
  onUpdateGameState,
  onToggleSound,
  onOpenPause,
  onOpenRules,
  onOpenSettings,
}) => {
  const [rollingColor, setRollingColor] = useState<PlayerColor | null>(null);
  const [rolledColorPulse, setRolledColorPulse] = useState<PlayerColor | null>(null);
  const [activeAnimation, setActiveAnimation] =
    useState<ActiveMoveAnimation | null>(null);
  const activePlayer = getActivePlayer(gameState);
  const activePalette = PLAYER_PALETTES[activePlayer.color];

  const isAnimating = activeAnimation !== null;

  const stepDurationMs =
    activeAnimation?.move.kind === 'release'
      ? MOVEMENT_TIMING.releaseDurationMs
      : settings.fastAnimations
      ? MOVEMENT_TIMING.fastStepDurationMs
      : MOVEMENT_TIMING.stepDurationMs;

  const triggerHaptic = (ms: number) => {
    if (settings.hapticsEnabled && typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(ms);
    }
  };

  const commitAnimatedMove = (chosenMoveId: string) => {
    const chosen = gameState.legalMoves.find((m) => m.id === chosenMoveId);
    const next = applyMove(gameState, chosenMoveId);

    if (next.phase === 'game_over') {
      soundEngine.playVictory();
      triggerHaptic(60);
    } else if (chosen && chosen.willFinish) {
      soundEngine.playHomeFinish();
      triggerHaptic(30);
    } else if (chosen && chosen.willFormPair) {
      soundEngine.playPairFormed();
      triggerHaptic(22);
    }

    setActiveAnimation(null);
    onUpdateGameState(next);
  };

  // Sequential square-by-square animation driver (pauses cleanly if Pause modal opens)
  useEffect(() => {
    if (!activeAnimation || isPaused) return;
    const { move, stepPath, stepIndex, stage } = activeAnimation;

    if (stage === 'capturing') {
      const timer = window.setTimeout(() => {
        commitAnimatedMove(move.id);
      }, MOVEMENT_TIMING.captureReturnDurationMs);
      return () => window.clearTimeout(timer);
    }

    // Still stepping through individual squares
    if (stepIndex < stepPath.length) {
      const delay = stepIndex === 0 ? 24 : stepDurationMs;
      const timer = window.setTimeout(() => {
        const nextIndex = stepIndex + 1;
        if (move.kind === 'release') {
          soundEngine.playRelease();
          triggerHaptic(18);
        } else {
          soundEngine.playStep(nextIndex - 1, stepPath.length);
          triggerHaptic(8);
        }
        setActiveAnimation((prev) =>
          prev ? { ...prev, stepIndex: nextIndex } : null
        );
      }, delay);
      return () => window.clearTimeout(timer);
    }

    // Arrived at destination square: brief settle, then handle capture or finalize move
    const settleTimer = window.setTimeout(() => {
      if (move.willCaptureIds.length > 0) {
        soundEngine.playCapture(move.willCapturePair);
        soundEngine.playCaptureReturn();
        triggerHaptic(40);
        setActiveAnimation((prev) =>
          prev ? { ...prev, stage: 'capturing' } : null
        );
      } else {
        commitAnimatedMove(move.id);
      }
    }, stepDurationMs + MOVEMENT_TIMING.postMoveSettleMs);

    return () => window.clearTimeout(settleTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAnimation, isPaused, stepDurationMs]);

  // Brief luminous neon pulse when dice result lands before returning to steady active glow
  useEffect(() => {
    if (!rolledColorPulse) return;
    const timer = window.setTimeout(() => {
      setRolledColorPulse(null);
    }, 480);
    return () => window.clearTimeout(timer);
  }, [rolledColorPulse]);

  const handleRoll = (color: PlayerColor) => {
    if (isPaused) return;
    if (rollingColor !== null || isAnimating) return;
    if (gameState.phase !== 'awaiting_roll') return;
    if (activePlayer.color !== color) return;

    setRolledColorPulse(null);
    soundEngine.playDiceRoll();
    triggerHaptic(18);
    setRollingColor(color);

    const delay = settings.fastAnimations ? 260 : 520;
    window.setTimeout(() => {
      const next = applyDiceRoll(gameState);
      setRollingColor(null);
      if (next.lastEvent?.type === 'three_sixes') {
        soundEngine.playThreeSixesPenalty();
        triggerHaptic(45);
      } else if (next.phase === 'awaiting_move' || next.consecutiveSixes > 0) {
        setRolledColorPulse(color);
      }
      onUpdateGameState(next);
    }, delay);
  };

  const handleSelectPendingRoll = (rollId: string) => {
    if (isPaused || rollingColor !== null || isAnimating) return;
    if (gameState.phase !== 'awaiting_move') return;
    const next = selectPendingRoll(gameState, rollId);
    if (next !== gameState) {
      onUpdateGameState(next);
    }
  };

  const handleSelectMove = (moveId: string) => {
    if (isPaused || rollingColor !== null || isAnimating) return;
    setRolledColorPulse(null);
    const chosen = gameState.legalMoves.find((m) => m.id === moveId);
    if (!chosen) return;

    const stepPath = computeMoveStepPath(chosen);
    setActiveAnimation({
      move: chosen,
      stepPath,
      stepIndex: 0,
      stage: 'stepping',
    });
  };

  // Optional auto-move when there is exactly 1 legal move and setting is enabled
  useEffect(() => {
    if (
      isPaused ||
      rollingColor !== null ||
      isAnimating ||
      !settings.autoMoveSingle ||
      gameState.phase !== 'awaiting_move' ||
      gameState.legalMoves.length !== 1
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      handleSelectMove(gameState.legalMoves[0].id);
    }, 280);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.phase, gameState.legalMoves, isPaused, rollingColor, isAnimating, settings.autoMoveSingle]);

  // Keyboard accessibility: Space/Enter rolls active player's die, Escape/P opens pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPaused) return;
      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        e.preventDefault();
        onOpenPause();
        return;
      }
      if (
        (e.key === ' ' || e.key === 'Enter') &&
        gameState.phase === 'awaiting_roll' &&
        !isAnimating
      ) {
        // Only trigger if focus is not already on another button
        const tag = (document.activeElement?.tagName ?? '').toLowerCase();
        if (tag !== 'button') {
          e.preventDefault();
          handleRoll(activePlayer.color);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPaused, isAnimating, gameState.phase, activePlayer.color, rollingColor]);

  const finishedCountFor = (color: PlayerColor) =>
    Object.values(gameState.tokens).filter(
      (t) => t.color === color && t.progress === 56
    ).length;

  const activeBoardCountFor = (color: PlayerColor) =>
    Object.values(gameState.tokens).filter(
      (t) => t.color === color && t.progress >= 0 && t.progress < 56
    ).length;

  const usableRollIds = gameState.turnRolls
    .filter((r) => isRollUsableNow(gameState, r.id))
    .map((r) => r.id);

  const renderDiceStation = (color: PlayerColor) => {
    const player = gameState.players.find((p) => p.color === color)!;
    const isTurn = player.active && activePlayer.color === color;
    const canRoll =
      isTurn &&
      gameState.phase === 'awaiting_roll' &&
      rollingColor === null &&
      !isAnimating &&
      !isPaused;

    return (
      <Dice3D
        key={`dice-${color}`}
        color={color}
        value={gameState.diceValues[color]}
        isActive={isTurn}
        canRoll={canRoll}
        isRolling={rollingColor === color}
        isMoving={isTurn && isAnimating}
        isResultPulse={isTurn && rolledColorPulse === color && gameState.phase === 'awaiting_move'}
        playerName={player.name}
        consecutiveSixes={isTurn ? gameState.consecutiveSixes : 0}
        turnRolls={isTurn ? gameState.turnRolls : []}
        selectedRollId={isTurn ? gameState.selectedRollId : null}
        activeMoveValue={isTurn ? gameState.currentRoll : null}
        usableRollIds={isTurn ? usableRollIds : []}
        pendingBonusRoll={isTurn && gameState.pendingBonusRoll}
        activeCount={activeBoardCountFor(color)}
        finishedCount={finishedCountFor(color)}
        participating={player.active}
        onRoll={() => handleRoll(color)}
        onSelectRoll={handleSelectPendingRoll}
      />
    );
  };

  // Keep the turn bar concise: never announce routine token movement or player move counts.
  const statusText =
    gameState.lastEvent?.type === 'three_sixes'
      ? 'THREE CONSECUTIVE SIXES — ALL MOVES CANCELLED'
      : gameState.phase === 'awaiting_move' && gameState.currentRoll !== null
      ? `Select a token for ${gameState.currentRoll} square${gameState.currentRoll === 1 ? '' : 's'}`
      : gameState.phase === 'awaiting_roll' && gameState.consecutiveSixes > 0
      ? 'Extra roll available — roll again'
      : `${activePlayer.name} — YOUR TURN`;

  return (
    <main
      className="flex min-h-screen w-full flex-col bg-[#0B0F17] text-slate-100"
      data-testid="gameplay-screen"
    >
      {/* Compact Game Utility Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0F1522] px-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <span className="truncate font-display text-[13px] font-extrabold tracking-tight text-white sm:text-base">
            MAGNETAR LUDO
          </span>
          <span className="hidden text-slate-600 sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden text-xs font-medium text-slate-400 sm:inline font-mono-tabular">
            Turn {gameState.turnCount}
          </span>
        </div>

        {/* Live Turn Readout */}
        <div className="hidden items-center gap-2.5 md:flex">
          <OrbSphere color={activePlayer.color} sizePx={16} highlight />
          <span className="text-sm font-semibold text-white">
            {activePlayer.name}
          </span>
          <span className="text-slate-500" aria-hidden="true">
            ·
          </span>
          <span className="max-w-[320px] truncate text-xs text-slate-300">
            {statusText}
          </span>
        </div>

        {/* Utility Action Buttons */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white sm:h-9 sm:w-9"
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-500" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenRules}
            aria-label="Open rules"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white sm:h-9 sm:w-9"
          >
            <BookOpen className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white sm:h-9 sm:w-9"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenPause}
            aria-label="Pause match"
            className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-xs font-semibold text-white hover:bg-slate-700 sm:h-9 sm:gap-1.5 sm:px-3"
          >
            <Pause className="h-3.5 w-3.5" />
            <span>Pause</span>
          </button>
        </div>
      </header>

      {/* Unified Fixed-Height Turn Command & Available Moves Strip */}
      <div
        className={`flex min-h-[42px] shrink-0 items-center justify-between gap-2 border-b px-3 py-1.5 sm:px-6 ${
          gameState.lastEvent?.type === 'three_sixes'
            ? 'border-rose-500/40 bg-rose-950/40'
            : 'border-slate-800/60 bg-slate-900/55'
        }`}
        data-testid="turn-command-bar"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <OrbSphere color={activePlayer.color} sizePx={14} highlight />
          <span
            className="shrink-0 text-xs font-bold"
            style={{ color: activePalette.lightHex }}
          >
            {activePlayer.name}
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span
            className={`truncate text-xs ${
              gameState.lastEvent?.type === 'three_sixes'
                ? 'font-bold text-rose-300'
                : 'text-slate-200'
            }`}
            data-testid="turn-status-text"
          >
            {statusText}
          </span>
        </div>

        {gameState.turnRolls.length > 0 && (
          <div
            className="flex shrink-0 items-center gap-1.5"
            data-testid="available-moves-bar"
          >
            <span className="hidden text-[10px] font-bold tracking-wider text-slate-400 uppercase sm:inline">
              AVAILABLE MOVES
            </span>
            <div className="flex items-center gap-1">
              {gameState.turnRolls.map((entry) => {
                const isSelected = entry.id === gameState.selectedRollId;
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
                    disabled={!isUsable || isAnimating || rollingColor !== null}
                    onClick={() => handleSelectPendingRoll(entry.id)}
                    data-roll-chip-id={entry.id}
                    data-roll-value={entry.value}
                    data-roll-status={chipStatus}
                    className={`flex h-6 min-w-[24px] items-center justify-center rounded-md border px-1.5 font-mono-tabular text-xs font-extrabold transition-all ${
                      isSelected
                        ? 'scale-105 bg-white/15 text-white shadow-sm'
                        : isUsed
                        ? 'border-slate-700/60 bg-slate-900/60 text-slate-500 line-through opacity-45'
                        : isUnavailable
                        ? 'border-rose-800/50 bg-rose-950/35 text-rose-400 line-through opacity-55'
                        : isUsable
                        ? 'cursor-pointer border-slate-600 bg-slate-800 text-slate-200 hover:border-slate-400'
                        : 'border-slate-700/60 bg-slate-900/60 text-slate-400 opacity-60'
                    }`}
                    style={
                      isSelected
                        ? {
                            borderColor: activePalette.rimHex,
                            boxShadow: `0 0 10px ${activePalette.rimHex}66`,
                          }
                        : undefined
                    }
                  >
                    {entry.value}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Arena: Strictly 4 Dedicated Dice Stations Flanking the 15x15 Board */}
      <div className="mx-auto grid w-full max-w-[1220px] flex-1 grid-cols-2 items-center gap-2.5 px-3 py-3 lg:grid-cols-[248px_minmax(0,1fr)_248px] lg:grid-rows-[auto_1fr_auto] lg:gap-x-5 lg:gap-y-3 lg:px-6 lg:py-4">
        {/* Red (Top-Left) */}
        <div className="col-start-1 row-start-1 lg:col-start-1 lg:row-start-1 lg:self-start">
          {renderDiceStation('red')}
        </div>

        {/* Green (Top-Right) */}
        <div className="col-start-2 row-start-1 lg:col-start-3 lg:row-start-1 lg:self-start">
          {renderDiceStation('green')}
        </div>

        {/* Desktop Left Info Card */}
        <div className="hidden rounded-xl border border-slate-800/70 bg-slate-900/40 px-3.5 py-3 text-xs text-slate-400 lg:col-start-1 lg:row-start-2 lg:block">
          <p className="font-display font-semibold text-slate-200">
            Double Pair Rules
          </p>
          <p className="mt-1 leading-relaxed">
            2 stacked orbs form a blockade on ordinary path squares only. Even
            rolls (2, 4, 6) move a pair half distance; odd rolls lock pairs.
            Stopping on Star ★ or Arrow squares dissolves the pair; passing
            over keeps it intact.
          </p>
        </div>

        {/* Center 15x15 Traditional Ludo Board */}
        <div className="col-span-2 row-start-2 flex items-center justify-center lg:col-span-1 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <LudoBoard
            gameState={gameState}
            showMoveHints={settings.showMoveHints}
            activeAnimation={activeAnimation}
            stepDurationMs={stepDurationMs}
            captureReturnDurationMs={MOVEMENT_TIMING.captureReturnDurationMs}
            onSelectMove={handleSelectMove}
          />
        </div>

        {/* Desktop Right Info Card */}
        <div className="hidden rounded-xl border border-slate-800/70 bg-slate-900/40 px-3.5 py-3 text-xs text-slate-400 lg:col-start-3 lg:row-start-2 lg:block">
          <p className="font-display font-semibold text-slate-200">
            Turn &amp; Roll Guide
          </p>
          <ul className="mt-1 space-y-1 text-[11px] leading-relaxed">
            <li>· 6 saves roll &amp; grants extra roll</li>
            <li>· Assign all saved dice separately</li>
            <li>· 3 consecutive 6s cancel all moves</li>
          </ul>
        </div>

        {/* Blue (Bottom-Left) */}
        <div className="col-start-1 row-start-3 lg:col-start-1 lg:row-start-3 lg:self-end">
          {renderDiceStation('blue')}
        </div>

        {/* Yellow (Bottom-Right) */}
        <div className="col-start-2 row-start-3 lg:col-start-3 lg:row-start-3 lg:self-end">
          {renderDiceStation('yellow')}
        </div>
      </div>
    </main>
  );
};
