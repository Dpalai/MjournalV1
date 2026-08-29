import React from 'react';
import { X, Sliders, MapPin, Volume2, Shield, Sun, Moon, Laptop, Check, Info } from 'lucide-react';
import { UserSettings, ThemePreference } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: UserSettings;
  onUpdateSettings: (newSettings: Partial<UserSettings>) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
}) => {
  if (!isOpen) return null;

  const currentTheme = settings.themePreference || 'system';

  const themeOptions: {
    id: ThemePreference;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'light',
      label: 'Light',
      description: 'Crisp, high-contrast warm parchment theme',
      icon: Sun,
    },
    {
      id: 'dark',
      label: 'Dark',
      description: 'Deep twilight atmosphere with calm contrast',
      icon: Moon,
    },
    {
      id: 'system',
      label: 'System',
      description: 'Automatically follows your OS & browser theme in real time',
      icon: Laptop,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 dark:bg-black/80 backdrop-blur-xs">
      <div 
        id="settings-modal-card"
        className="bg-white dark:bg-[#0c0c0c] border border-neutral-200 dark:border-[#1f1f1f] rounded-2xl w-full max-w-lg flex flex-col shadow-[0_10px_40px_rgba(0,0,0,0.15)] dark:shadow-[0_10px_40px_rgba(0,0,0,0.7)] overflow-hidden transition-colors"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-[#1c1c1c] flex items-center justify-between bg-neutral-50 dark:bg-[#080808]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 dark:border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-editorial font-medium text-neutral-900 dark:text-neutral-100">
                Atmosphere & Preferences
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Configure theme appearance, location capture, and ambient audio
              </p>
            </div>
          </div>

          <button
            id="btn-close-settings"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#1c1c1c] transition-colors"
            title="Close Settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 bg-white dark:bg-[#0c0c0c] max-h-[calc(85vh-8rem)] overflow-y-auto">
          {/* 1. Theme Preference Setting (Light, Dark, System) */}
          <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#080808] border border-neutral-200 dark:border-[#1c1c1c] space-y-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-neutral-900 dark:text-neutral-200">Theme Appearance</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 font-medium capitalize">
                  {currentTheme}
                </span>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed font-light">
                Choose your preferred interface color scheme. System mode listens to your operating system in real time.
              </p>
            </div>

            {/* 3-Option Theme Selector */}
            <div className="grid grid-cols-3 gap-2.5 pt-1">
              {themeOptions.map((option) => {
                const Icon = option.icon;
                const isSelected = currentTheme === option.id;
                return (
                  <button
                    key={option.id}
                    id={`theme-opt-${option.id}`}
                    type="button"
                    onClick={() => onUpdateSettings({ themePreference: option.id })}
                    className={`flex flex-col items-center text-center p-3 rounded-xl border transition-all duration-200 cursor-pointer relative ${
                      isSelected
                        ? 'bg-amber-500/10 border-amber-500/60 dark:border-amber-500/50 text-amber-700 dark:text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.12)] ring-1 ring-amber-500/30'
                        : 'bg-white dark:bg-[#111111] border-neutral-200 dark:border-[#222222] text-neutral-700 dark:text-neutral-300 hover:border-neutral-300 dark:hover:border-[#333333] hover:bg-neutral-100/60 dark:hover:bg-[#161616]'
                    }`}
                  >
                    {isSelected && (
                      <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </div>
                    )}
                    <Icon className={`w-5 h-5 mb-1.5 ${isSelected ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-500 dark:text-neutral-400'}`} />
                    <span className="text-xs font-medium tracking-tight">{option.label}</span>
                    <span className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-1 hidden sm:block line-clamp-2 leading-tight">
                      {option.id === 'system' ? 'Real-time OS sync' : option.id === 'light' ? 'Parchment light' : 'Twilight dark'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Location Capture Toggle */}
          <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#080808] border border-neutral-200 dark:border-[#1c1c1c] space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span className="text-sm font-medium text-neutral-900 dark:text-neutral-200">Location Tagging</span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed font-light">
                  When enabled, requests coordinates to tag entries with place names (via Google Maps Geocoding) and power weather-reactive atmospheric backgrounds.
                </p>
              </div>

              {/* Toggle Switch */}
              <button
                id="toggle-location-capture"
                onClick={() => onUpdateSettings({ locationCaptureEnabled: !settings.locationCaptureEnabled })}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.locationCaptureEnabled ? 'bg-amber-600' : 'bg-neutral-300 dark:bg-neutral-800'
                }`}
                role="switch"
                aria-checked={settings.locationCaptureEnabled}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    settings.locationCaptureEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="text-[11px] text-neutral-500 dark:text-neutral-500 flex items-center gap-1.5 pt-2 border-t border-neutral-200 dark:border-[#141414]">
              <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400/80" />
              <span>If disabled, entries are stored with zero location metadata. Never blocks journaling.</span>
            </div>
          </div>

          {/* 3. Ambient Sound Settings */}
          <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#080808] border border-neutral-200 dark:border-[#1c1c1c] space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span className="text-sm font-medium text-neutral-900 dark:text-neutral-200">Ambient Weather Audio</span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed font-light">
                  Web Audio soundscape featuring Rain.mp3, Thunderstorm.mp3, Snow.mp3, and Sunny.mp3 with click-free looping and cloudy synthesizer fallback.
                </p>
              </div>

              <button
                id="toggle-ambient-sound"
                onClick={() => onUpdateSettings({ ambientSoundEnabled: !settings.ambientSoundEnabled })}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.ambientSoundEnabled ? 'bg-sky-600' : 'bg-neutral-300 dark:bg-neutral-800'
                }`}
                role="switch"
                aria-checked={settings.ambientSoundEnabled}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    settings.ambientSoundEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {settings.ambientSoundEnabled && (
              <div className="space-y-2 pt-2 border-t border-neutral-200 dark:border-[#141414]">
                <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
                  <span>Soundscape Volume</span>
                  <span className="text-amber-600 dark:text-amber-400 font-mono font-medium">{Math.round(settings.ambientVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="1.0"
                  step="0.05"
                  value={settings.ambientVolume}
                  onChange={(e) => onUpdateSettings({ ambientVolume: parseFloat(e.target.value) })}
                  className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                />
              </div>
            )}
          </div>

          {/* Privacy & Security Guarantee */}
          <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-[#090b0e] border border-sky-200 dark:border-sky-950/60 text-xs text-neutral-600 dark:text-neutral-400 space-y-1.5">
            <div className="flex items-center gap-1.5 text-sky-700 dark:text-sky-400 font-medium">
              <Info className="w-3.5 h-3.5" />
              <span>Theme & Cloud Sync Guarantee</span>
            </div>
            <p className="text-[11px] leading-relaxed text-neutral-600 dark:text-neutral-400">
              Preferences are automatically persisted across your sessions and synchronized with your personal Firestore document (<code className="text-sky-700 dark:text-sky-300">/users/{'{userId}'}/settings/preferences</code>).
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-neutral-200 dark:border-[#1c1c1c] bg-neutral-50 dark:bg-[#080808] flex justify-end">
          <button
            id="btn-settings-done"
            onClick={onClose}
            className="px-5 py-2 rounded-lg text-xs font-medium bg-amber-600 hover:bg-amber-500 text-white transition-colors cursor-pointer shadow-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
