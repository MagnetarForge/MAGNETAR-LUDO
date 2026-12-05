import React, { useState } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { PLAYER_PALETTES } from '../game/boardGeometry';
import { PlayerColor, PlayerConfig } from '../game/types';
import { OrbSphere } from './OrbToken';

interface PlayerSetupProps {
  initialPlayers: PlayerConfig[];
  onBack: () => void;
  onStartMatch: (players: PlayerConfig[]) => void;
}

const SEAT_LABELS: Record<PlayerColor, string> = {
  red: 'Top-Left · Crimson',
  green: 'Top-Right · Emerald',
  yellow: 'Bottom-Right · Solar',
  blue: 'Bottom-Left · Cobalt',
};

export const PlayerSetup: React.FC<PlayerSetupProps> = ({
  initialPlayers,
  onBack,
  onStartMatch,
}) => {
  const [players, setPlayers] = useState<PlayerConfig[]>(initialPlayers);
  const [error, setError] = useState<string | null>(null);

  const activeCount = players.filter((p) => p.active).length;

  const setPlayerCount = (count: 2 | 3 | 4) => {
    setError(null);
    const activeColors: Record<2 | 3 | 4, PlayerColor[]> = {
      2: ['red', 'yellow'], // Diagonal opposite corners for balanced 2-player Ludo
      3: ['red', 'green', 'yellow'],
      4: ['red', 'green', 'yellow', 'blue'],
    };
    const chosen = new Set(activeColors[count]);
    setPlayers((prev) =>
      prev.map((p) => ({
        ...p,
        active: chosen.has(p.color),
      }))
    );
  };

  const toggleSeat = (color: PlayerColor) => {
    setError(null);
    setPlayers((prev) => {
      const target = prev.find((p) => p.color === color);
      if (!target) return prev;
      const currentlyActive = prev.filter((p) => p.active).length;
      if (target.active && currentlyActive <= 2) {
        setError('At least 2 human players are required.');
        return prev;
      }
      return prev.map((p) =>
        p.color === color ? { ...p, active: !p.active } : p
      );
    });
  };

  const updateName = (color: PlayerColor, name: string) => {
    setError(null);
    setPlayers((prev) =>
      prev.map((p) => (p.color === color ? { ...p, name } : p))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const active = players.filter((p) => p.active);
    if (active.length < 2) {
      setError('Select at least 2 players to start.');
      return;
    }
    const blank = active.find((p) => p.name.trim().length === 0);
    if (blank) {
      setError(`Please enter a name for the ${PLAYER_PALETTES[blank.color].name} player.`);
      return;
    }
    const cleaned = players.map((p) => ({
      ...p,
      name: p.name.trim(),
    }));
    onStartMatch(cleaned);
  };

  return (
    <main
      className="flex min-h-screen w-full items-center justify-center bg-[#0B0F17] px-4 py-8"
      data-testid="player-setup"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#121927] p-6 shadow-2xl sm:p-8"
      >
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <h1 className="font-display text-2xl font-bold text-white">
            Player Setup
          </h1>

          <div className="w-16" aria-hidden="true" />
        </div>

        {/* Player Count Selector */}
        <div className="mt-6">
          <p className="text-xs font-semibold tracking-wide text-slate-400">
            Number of Human Players
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-slate-900/90 p-1.5 border border-slate-800">
            {([2, 3, 4] as const).map((count) => {
              const selected = activeCount === count;
              return (
                <button
                  key={count}
                  type="button"
                  onClick={() => setPlayerCount(count)}
                  className={`cursor-pointer rounded-lg py-2.5 font-display text-sm font-semibold transition-colors ${
                    selected
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {count} Players
                </button>
              );
            })}
          </div>
        </div>

        {/* 4 Corner Seat Cards */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {players.map((player) => {
            const palette = PLAYER_PALETTES[player.color];
            return (
              <div
                key={player.color}
                className={`rounded-xl border p-4 transition-all ${
                  player.active
                    ? 'border-slate-700 bg-slate-900/90'
                    : 'border-slate-800/60 bg-slate-900/35 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <OrbSphere
                      color={player.color}
                      sizePx={26}
                      highlight={player.active}
                      dimmed={!player.active}
                    />
                    <span className="text-xs font-medium text-slate-300">
                      {SEAT_LABELS[player.color]}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleSeat(player.color)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      player.active
                        ? 'bg-slate-800 text-emerald-300 hover:bg-slate-700'
                        : 'bg-slate-800/70 text-slate-400 hover:bg-slate-700 hover:text-white'
                    }`}
                  >
                    {player.active ? 'Active' : 'Off'}
                  </button>
                </div>

                <label className="mt-3 block">
                  <span className="sr-only">{palette.name} player name</span>
                  <input
                    type="text"
                    maxLength={16}
                    disabled={!player.active}
                    value={player.name}
                    onChange={(e) => updateName(player.color, e.target.value)}
                    placeholder={`Enter ${palette.name} name`}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm font-medium text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </label>
              </div>
            );
          })}
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-sm font-medium text-rose-200"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3.5 font-display text-base font-bold text-slate-950 shadow-lg transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>Start Match</span>
        </button>
      </form>
    </main>
  );
};
