import React from 'react';
import { BookOpen, Home, Play, RotateCcw, Settings } from 'lucide-react';

interface PauseModalProps {
  onResume: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onExitMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onOpenRules,
  onOpenSettings,
  onRestart,
  onExitMenu,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4"
      data-testid="pause-modal"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#121927] p-6 shadow-2xl">
        <h2
          id="pause-title"
          className="text-center font-display text-2xl font-bold text-white"
        >
          Match Paused
        </h2>
        <p className="mt-1 text-center text-sm text-slate-400">
          Your board progress is preserved offline.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 font-display text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Resume Match</span>
          </button>

          <button
            type="button"
            onClick={onOpenRules}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
          >
            <BookOpen className="h-4 w-4 text-slate-400" />
            <span>Game Rules</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
          >
            <Settings className="h-4 w-4 text-slate-400" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4 text-slate-400" />
            <span>Restart Match</span>
          </button>

          <button
            type="button"
            onClick={onExitMenu}
            className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-950/35 px-4 py-2.5 text-sm font-semibold text-rose-200 hover:bg-rose-950/60"
          >
            <Home className="h-4 w-4" />
            <span>Exit to Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
