import React from 'react';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import { PLAYER_PALETTES } from '../game/boardGeometry';
import { GameState } from '../game/types';
import { OrbSphere } from './OrbToken';

interface WinnerScreenProps {
  gameState: GameState;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const WinnerScreen: React.FC<WinnerScreenProps> = ({
  gameState,
  onPlayAgain,
  onMainMenu,
}) => {
  const winnerColor = gameState.winner ?? gameState.rankings[0] ?? 'red';
  const winnerPlayer = gameState.players.find((p) => p.color === winnerColor)!;
  const winnerPalette = PLAYER_PALETTES[winnerColor];

  return (
    <main
      className="flex min-h-screen w-full items-center justify-center bg-[#0B0F17] px-4 py-10"
      data-testid="winner-screen"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-700 bg-[#121927] p-6 shadow-2xl sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div
            className="flex h-16 w-16 items-center justify-center rounded-2xl border shadow-lg"
            style={{
              backgroundColor: winnerPalette.softBg,
              borderColor: winnerPalette.rimHex,
            }}
          >
            <Trophy className="h-8 w-8" style={{ color: winnerPalette.lightHex }} />
          </div>

          <h1 className="mt-5 font-display text-3xl font-extrabold text-white sm:text-4xl">
            {winnerPlayer.name} Wins!
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            All four {winnerPalette.name} orbs reached the central Magnetar core
            in {gameState.turnCount} turns.
          </p>

          <div className="mt-5 flex items-center gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <OrbSphere key={idx} color={winnerColor} sizePx={30} highlight />
            ))}
          </div>
        </div>

        {/* Standings & Match Telemetry */}
        <div className="mt-7 space-y-2.5">
          {gameState.rankings.map((color, rankIdx) => {
            const player = gameState.players.find((p) => p.color === color)!;
            const st = gameState.stats[color];
            const finished = Object.values(gameState.tokens).filter(
              (t) => t.color === color && t.progress === 56
            ).length;

            return (
              <div
                key={color}
                className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3 ${
                  rankIdx === 0
                    ? 'border-amber-500/45 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-900/70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 font-mono-tabular text-sm font-bold text-slate-400">
                    #{rankIdx + 1}
                  </span>
                  <OrbSphere color={color} sizePx={22} highlight={rankIdx === 0} />
                  <span className="truncate font-display text-sm font-semibold text-white">
                    {player.name}
                  </span>
                </div>

                <div className="flex items-center gap-4 text-xs text-slate-300 font-mono-tabular shrink-0">
                  <span>{finished}/4 Home</span>
                  <span>{st.capturesMade} Cap</span>
                  <span>{st.pairsFormed} Pairs</span>
                  <span>{st.sixesRolled} Sixes</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-7 grid grid-cols-2 gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 font-display text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Play Again</span>
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 font-display text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800"
          >
            <Home className="h-4 w-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </main>
  );
};
