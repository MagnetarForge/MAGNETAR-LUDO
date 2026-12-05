import React, { useEffect } from 'react';
import { OrbSphere } from './OrbToken';

interface SplashScreenProps {
  onContinue: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onContinue }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onContinue();
    }, 1600);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onContinue]);

  return (
    <main
      className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#0B0F17] px-6 text-center"
      data-testid="splash-screen"
    >
      {/* Subtle radial tabletop illumination */}
      <div
        className="pointer-events-none absolute h-[480px] w-[480px] rounded-full opacity-25 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(251,191,36,0.35) 0%, rgba(15,23,42,0) 70%)',
        }}
      />

      {/* Custom SVG Magnetar Ludo Emblem */}
      <div className="relative z-10 flex flex-col items-center">
        <div className="relative flex h-32 w-32 items-center justify-center rounded-3xl border border-slate-700/80 bg-[#131B2B] shadow-2xl">
          <svg viewBox="0 0 120 120" className="h-24 w-24" aria-hidden="true">
            <polygon
              points="16,16 60,60 16,104"
              fill="#E11D48"
              opacity="0.92"
            />
            <polygon
              points="16,16 104,16 60,60"
              fill="#059669"
              opacity="0.92"
            />
            <polygon
              points="104,16 104,104 60,60"
              fill="#D97706"
              opacity="0.92"
            />
            <polygon
              points="16,104 60,60 104,104"
              fill="#2563EB"
              opacity="0.92"
            />
            <circle
              cx="60"
              cy="60"
              r="18"
              fill="#0B0F17"
              stroke="#F8FAFC"
              strokeWidth="3"
            />
            <circle
              cx="60"
              cy="60"
              r="10"
              fill="none"
              stroke="#FBBF24"
              strokeWidth="2"
            />
          </svg>
          {/* Four corner mini 3D orbs */}
          <div className="absolute -top-2.5 -left-2.5">
            <OrbSphere color="red" sizePx={20} highlight />
          </div>
          <div className="absolute -top-2.5 -right-2.5">
            <OrbSphere color="green" sizePx={20} highlight />
          </div>
          <div className="absolute -bottom-2.5 -right-2.5">
            <OrbSphere color="yellow" sizePx={20} highlight />
          </div>
          <div className="absolute -bottom-2.5 -left-2.5">
            <OrbSphere color="blue" sizePx={20} highlight />
          </div>
        </div>

        <h1 className="mt-8 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
          MAGNETAR LUDO
        </h1>
        <p className="mt-2.5 text-sm font-medium text-slate-400">
          Offline Pass &amp; Play · 2–4 Players
        </p>

        <button
          type="button"
          onClick={onContinue}
          className="mt-8 cursor-pointer rounded-xl border border-slate-700 bg-slate-800/80 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-700"
        >
          Enter Studio
        </button>
      </div>
    </main>
  );
};
