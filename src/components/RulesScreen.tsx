import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { OrbSphere } from './OrbToken';

interface RulesScreenProps {
  onBack: () => void;
}

export const RulesScreen: React.FC<RulesScreenProps> = ({ onBack }) => {
  return (
    <main
      className="min-h-screen w-full bg-[#0B0F17] px-4 py-8 sm:px-6"
      data-testid="rules-screen"
    >
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Rules of MAGNETAR LUDO
          </h1>
          <div className="w-20" aria-hidden="true" />
        </div>

        <div className="mt-8 space-y-6">
          {/* Core Traditional Rules */}
          <section className="rounded-2xl border border-slate-800 bg-[#121927] p-6">
            <h2 className="font-display text-lg font-bold text-white">
              01. Core Turn &amp; Finish Rules
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-300">
              <li>
                <strong className="text-white">Dedicated Dice:</strong> Each
                participating player has their own 3D die. Only the active
                player&apos;s die can be rolled; waiting dice remain dimmed.
              </li>
              <li>
                <strong className="text-white">Six to Release:</strong> Roll a 6
                to deploy an orb from your corner yard onto your colored start
                square.
              </li>
              <li>
                <strong className="text-white">Extra Rolls &amp; Separate Moves:</strong>{' '}
                Rolling a 6 saves the 6 and grants an immediate extra roll. When
                the roll sequence ends on a non-six (e.g. 6 → 2 or 6 → 6 → 2), all
                accumulated dice stay available so you can assign each value
                separately to legal orb moves. Capturing or reaching Home grants a
                bonus roll after all saved dice in the sequence are resolved.
              </li>
              <li>
                <strong className="text-white">Three-Sixes Penalty:</strong>{' '}
                Two consecutive 6s allow a third roll; rolling a third consecutive
                6 automatically cancels all accumulated dice from that sequence and
                passes the turn with no movement.
              </li>
              <li>
                <strong className="text-white">Exact Roll to Win:</strong> Orbs
                travel the 52-square perimeter, enter their 5-cell colored home
                lane, and require an exact roll to enter the central finishing
                triangle. First player to finish all 4 orbs wins.
              </li>
            </ul>
          </section>

          {/* Custom Two-Token Blockade & Capture Rules */}
          <section className="rounded-2xl border border-amber-500/35 bg-[#121927] p-6">
            <h2 className="font-display text-lg font-bold text-amber-300">
              02. Magnetar Double Pair &amp; Blockade Rules
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Landing a second friendly orb onto an <strong className="text-white">ordinary path square</strong>{' '}
              automatically stacks them vertically into a <strong className="text-white">Double Pair</strong>.
              On <strong className="text-white">even dice (2, 4, 6)</strong>, tap the pair directly
              to move both orbs together at half distance (1, 2, or 3 squares).
              Odd dice disable double pairs without splitting them.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex flex-col items-center">
                    <div className="-mb-3 relative z-10">
                      <OrbSphere color="red" sizePx={24} highlight tokenNumber={1} />
                    </div>
                    <OrbSphere color="red" sizePx={24} tokenNumber={2} />
                  </div>
                  <h3 className="font-display text-sm font-bold text-white">
                    Half-Distance on Even Rolls
                  </h3>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                  Combined pair movement works strictly on even rolls (2 → 1,
                  4 → 2, 6 → 3 squares). Odd rolls (1, 3, 5) keep double pairs
                  locked and allow eligible single orbs only.
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <OrbSphere color="blue" sizePx={22} tokenNumber={1} />
                    <span className="text-xs font-bold text-rose-400">✕</span>
                    <div className="flex flex-col items-center">
                      <div className="-mb-3 relative z-10">
                        <OrbSphere color="green" sizePx={22} tokenNumber={1} />
                      </div>
                      <OrbSphere color="green" sizePx={22} tokenNumber={2} />
                    </div>
                  </div>
                  <h3 className="font-display text-sm font-bold text-white">
                    Enemy Blockade Wall
                  </h3>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                  Max 2 same-color orbs per square. Active double pairs block
                  enemy single orbs; only an enemy double pair can capture another
                  double pair.
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center gap-3">
                  <OrbSphere color="yellow" sizePx={24} tokenNumber={3} />
                  <h3 className="font-display text-sm font-bold text-white">
                    No Pairs on Star &amp; Arrow Squares
                  </h3>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                  Star (★) and Arrow starting squares never form double pairs or
                  blockades. Same-color orbs meeting there remain independent.
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    <OrbSphere color="yellow" sizePx={20} highlight tokenNumber={1} />
                    <OrbSphere color="yellow" sizePx={20} highlight tokenNumber={2} />
                  </div>
                  <h3 className="font-display text-sm font-bold text-white">
                    Break on Special Squares Only
                  </h3>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                  Stopping directly on a Star (★) or Arrow square dissolves the
                  pair into independent orbs. Passing over them keeps the pair
                  intact.
                </p>
              </div>
            </div>
          </section>

          {/* Safe Squares */}
          <section className="rounded-2xl border border-slate-800 bg-[#121927] p-6">
            <h2 className="font-display text-lg font-bold text-white">
              03. Safe Squares (★ &amp; Arrow Tiles)
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              The 4 colored Arrow starting squares and 4 Star (★) squares on the
              perimeter are sanctuaries. No captures, blockades, or double pairs
              can form on these squares, and all orbs keep their 1–4 numeric
              identities throughout the match.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
};
