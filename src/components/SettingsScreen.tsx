import React from 'react';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { GameSettings } from '../game/types';
import { DEFAULT_SETTINGS } from '../utils/storage';

interface SettingsScreenProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onBack: () => void;
}

interface SettingRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

const SettingRow: React.FC<SettingRowProps> = ({
  id,
  label,
  description,
  checked,
  onToggle,
}) => (
  <div className="flex items-center justify-between gap-4 py-4">
    <div>
      <label htmlFor={id} className="font-display text-sm font-semibold text-white">
        {label}
      </label>
      <p className="mt-0.5 text-xs text-slate-400">{description}</p>
    </div>
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
        checked
          ? 'border-amber-400 bg-amber-500'
          : 'border-slate-700 bg-slate-800'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  </div>
);

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onChange,
  onBack,
}) => {
  const toggle = (key: keyof GameSettings) => {
    onChange({ ...settings, [key]: !settings[key] });
  };

  return (
    <main
      className="flex min-h-screen w-full items-center justify-center bg-[#0B0F17] px-4 py-8"
      data-testid="settings-screen"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-800 bg-[#121927] p-6 shadow-2xl sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <h1 className="font-display text-2xl font-bold text-white">Settings</h1>

          <button
            type="button"
            onClick={() => onChange(DEFAULT_SETTINGS)}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>

        <div className="mt-6 divide-y divide-slate-800/80">
          <SettingRow
            id="setting-sound"
            label="Sound Effects"
            description="Synthesized dice rattles, magnetic orb snaps, and victory chimes."
            checked={settings.soundEnabled}
            onToggle={() => toggle('soundEnabled')}
          />
          <SettingRow
            id="setting-haptics"
            label="Tactile Vibration"
            description="Subtle vibration feedback on dice rolls and captures on supported devices."
            checked={settings.hapticsEnabled}
            onToggle={() => toggle('hapticsEnabled')}
          />
          <SettingRow
            id="setting-fast-anim"
            label="Fast Dice Roll"
            description="Shorten 3D dice tumble duration for rapid pass-and-play sessions."
            checked={settings.fastAnimations}
            onToggle={() => toggle('fastAnimations')}
          />
          <SettingRow
            id="setting-auto-move"
            label="Auto-Move Single Choice"
            description="Automatically execute when only one legal move option exists."
            checked={settings.autoMoveSingle}
            onToggle={() => toggle('autoMoveSingle')}
          />
          <SettingRow
            id="setting-hints"
            label="Destination Preview Rings"
            description="Highlight target board squares when hovering over playable orbs."
            checked={settings.showMoveHints}
            onToggle={() => toggle('showMoveHints')}
          />
        </div>
      </div>
    </main>
  );
};
