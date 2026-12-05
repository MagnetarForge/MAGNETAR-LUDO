import React from 'react';
import { BookOpen, Play, RotateCcw, Settings } from 'lucide-react';
import { OrbSphere } from './OrbToken';

interface MainMenuProps {
  hasSavedMatch: boolean;
  onPlaySetup: () => void;
  onResumeMatch: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  hasSavedMatch,
  onPlaySetup,
  onResumeMatch,
  onOpenRules,
  onOpenSettings,
}) => {
  return (
    <main
      className="relative flex min-h-screen w-full items-center justify-center bg-[#0B0F17] px-6 py-10"
      data-testid="main-menu"
    >
      <div className="mx-auto grid w-full max-w-5xl items-center gap-10 lg:grid-cols-12">
        {/* Left column: Hero Lockup & Primary Actions */}
        <div className="flex flex-col items-start text-left lg:col-span-6">
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-white sm:text-6xl text-balance">
            MAGNETAR LUDO
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-slate-300">
            Tactical offline pass-and-play Ludo for 2 to 4 players on one device.
            Form two-orb blockades, roll dedicated player dice, and race to the
            magnetic core.
          </p>

          <div className="mt-8 flex w-full max-w-sm flex-col gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onPlaySetup}
              className="flex cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-6 py-3.5 font-display text-base font-bold text-slate-950 shadow-lg transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>Play Pass &amp; Play</span>
            </button>

            {hasSavedMatch && (
              <button
                type="button"
                onClick={onResumeMatch}
                className="flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-6 py-3 font-display text-sm font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Resume Saved Match</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenRules}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 whitespace-nowrap"
              >
                <BookOpen className="h-4 w-4 text-slate-400" />
                <span>Rules</span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 whitespace-nowrap"
              >
                <Settings className="h-4 w-4 text-slate-400" />
                <span>Settings</span>
              </button>
            </div>
          </div>

          <p className="mt-6 text-xs text-slate-500">
            100% Offline · No Bots · 4 Dedicated Dice · Two-Orb Blockades
          </p>
        </div>

        {/* Right column: Tabletop Showcase Emblem */}
        <div className="flex items-center justify-center lg:col-span-6">
          <div className="relative aspect-square w-full max-w-[360px] rounded-[28px] border border-slate-700/80 bg-[#141C2B] p-6 shadow-2xl">
            <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-3">
              {/* Red Quarter */}
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/35 bg-rose-950/35 p-4">
                <div className="flex items-center gap-2">
                  <OrbSphere color="red" sizePx={36} highlight />
                  <OrbSphere color="red" sizePx={36} />
                </div>
                <span className="font-display text-xs font-semibold text-rose-200">
                  Crimson
                </span>
              </div>

              {/* Green Quarter */}
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-950/35 p-4">
                <div className="flex items-center gap-2">
                  <OrbSphere color="green" sizePx={36} highlight />
                  <OrbSphere color="green" sizePx={36} />
                </div>
                <span className="font-display text-xs font-semibold text-emerald-200">
                  Emerald
                </span>
              </div>

              {/* Blue Quarter */}
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-blue-500/35 bg-blue-950/35 p-4">
                <div className="flex items-center gap-2">
                  <OrbSphere color="blue" sizePx={36} highlight />
                  <OrbSphere color="blue" sizePx={36} />
                </div>
                <span className="font-display text-xs font-semibold text-blue-200">
                  Cobalt
                </span>
              </div>

              {/* Yellow Quarter */}
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-amber-500/35 bg-amber-950/35 p-4">
                <div className="flex items-center gap-2">
                  <OrbSphere color="yellow" sizePx={36} highlight />
                  <OrbSphere color="yellow" sizePx={36} />
                </div>
                <span className="font-display text-xs font-semibold text-amber-200">
                  Solar
                </span>
              </div>
            </div>

            {/* Central Magnetar Hub */}
            <div className="pointer-events-none absolute top-1/2 left-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-slate-200/90 bg-[#0B0F17] shadow-xl">
              <div className="h-8 w-8 rounded-full border-2 border-dashed border-amber-400" />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
