import React from 'react';
import { Volume2 } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { SoundProfileId, ThemeId } from '../types/typing';
import { SOUND_PROFILES, soundEngine } from '../utils/soundEngine';
import { PWAInstallButton } from './PWAInstallButton';

const TEST_KEYS = ['A', 'S', 'D', 'F', 'J', 'K', 'L', 'SPACE', 'ENTER', 'ERR'];

const THEMES: Array<{ id: ThemeId; name: string; hex: string; desc: string }> = [
  {
    id: 'cyan',
    name: 'Hyperion Cyan',
    hex: '#00E5FF',
    desc: 'Cool obsidian canvas with crisp electric cyan telemetry',
  },
  {
    id: 'amber',
    name: 'Solaris Amber',
    hex: '#FFB020',
    desc: 'Warm dark phosphor surface with high-contrast amber highlights',
  },
  {
    id: 'emerald',
    name: 'Plasma Emerald',
    hex: '#00F59B',
    desc: 'Deep carbon backdrop with razor-sharp emerald indicators',
  },
  {
    id: 'violet',
    name: 'Ultraviolet Pulse',
    hex: '#C084FC',
    desc: 'Midnight indigo canvas accented with luminous ultraviolet',
  },
];

export const AudioStudioView: React.FC = () => {
  const { audioSettings, themeId, updateAudioSettings, setThemeId } = useFirebase();

  const handleSelectProfile = (id: SoundProfileId) => {
    void updateAudioSettings({ profileId: id });
    soundEngine.playKeystroke('k', true, { ...audioSettings, profileId: id });
  };

  const handleAuditionKey = (label: string) => {
    if (label === 'ERR') {
      soundEngine.playKeystroke('x', false, audioSettings);
      return;
    }
    const keyVal = label === 'SPACE' ? ' ' : label === 'ENTER' ? 'Enter' : label.toLowerCase();
    soundEngine.playKeystroke(keyVal, true, audioSettings);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
          Sound Studio &amp; Neon Themes
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Synthesize mechanical switch acoustics in real time and tune your studio neon palette.
        </p>
      </div>

      {/* Sound Profiles Library */}
      <div className="surface-card rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">
            Switch Sound Library
          </h2>
          <span className="text-xs text-slate-400">
            Web Audio Synthesis · Zero latency
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {SOUND_PROFILES.map((prof) => {
            const active = audioSettings.profileId === prof.id;
            return (
              <button
                key={prof.id}
                type="button"
                onClick={() => handleSelectProfile(prof.id)}
                className={`text-left rounded-xl p-4 border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#070A12]'
                    : 'bg-[#070A12]/60 border-slate-800 hover:border-slate-700'
                }`}
                style={
                  active
                    ? {
                        borderColor: 'var(--accent)',
                        boxShadow: '0 0 18px -8px var(--accent-glow)',
                      }
                    : undefined
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-semibold text-white">
                    {prof.name}
                  </span>
                  <Volume2
                    className="w-4 h-4 shrink-0"
                    style={{ color: active ? 'var(--accent)' : '#64748b' }}
                    aria-hidden="true"
                  />
                </div>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                  {prof.subtitle}
                </p>
                <div className="font-mono text-xs text-slate-400 mt-3">
                  {prof.character}
                </div>
              </button>
            );
          })}
        </div>

        {/* Customizable Audio Sliders & Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-800/80">
          <div className="space-y-4">
            <label className="block space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-200">Master Volume</span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {Math.round(audioSettings.volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audioSettings.volume * 100)}
                onChange={(e) =>
                  void updateAudioSettings({ volume: Number(e.target.value) / 100 })
                }
                className="w-full accent-current cursor-pointer"
                style={{ color: 'var(--accent)' }}
              />
            </label>

            <label className="block space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-200">Switch Pitch Shift</span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {audioSettings.pitchOffset > 0
                    ? `+${audioSettings.pitchOffset}`
                    : audioSettings.pitchOffset}{' '}
                  semitones
                </span>
              </div>
              <input
                type="range"
                min={-6}
                max={6}
                step={1}
                value={audioSettings.pitchOffset}
                onChange={(e) =>
                  void updateAudioSettings({ pitchOffset: Number(e.target.value) })
                }
                className="w-full accent-current cursor-pointer"
                style={{ color: 'var(--accent)' }}
              />
            </label>
          </div>

          <div className="space-y-3">
            <label className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[#070A12] border border-slate-800 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-white">
                  Mistake Error Tone
                </div>
                <div className="text-xs text-slate-400">
                  Play a distinct low-frequency cue when a wrong key is pressed
                </div>
              </div>
              <input
                type="checkbox"
                checked={audioSettings.errorSoundEnabled}
                onChange={(e) =>
                  void updateAudioSettings({ errorSoundEnabled: e.target.checked })
                }
                className="w-4 h-4 cursor-pointer"
                style={{ accentColor: 'var(--accent)' }}
              />
            </label>

            <label className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[#070A12] border border-slate-800 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-white">
                  Heavy Spacebar &amp; Enter Stabilizers
                </div>
                <div className="text-xs text-slate-400">
                  Add deeper bottom-out resonance and typewriter return chimes
                </div>
              </div>
              <input
                type="checkbox"
                checked={audioSettings.stabilizerSoundEnabled}
                onChange={(e) =>
                  void updateAudioSettings({ stabilizerSoundEnabled: e.target.checked })
                }
                className="w-4 h-4 cursor-pointer"
                style={{ accentColor: 'var(--accent)' }}
              />
            </label>
          </div>
        </div>

        {/* Audition Pad */}
        <div className="pt-4 border-t border-slate-800/80 space-y-3">
          <div className="text-xs font-medium text-slate-300">
            Audition Key Pad — tap keys to test your current acoustic profile
          </div>
          <div className="flex flex-wrap gap-2">
            {TEST_KEYS.map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => handleAuditionKey(label)}
                className={`h-11 px-4 rounded-lg border font-mono text-xs font-semibold active:translate-y-0.5 transition-transform cursor-pointer ${
                  label === 'ERR'
                    ? 'bg-rose-950/40 border-rose-500/50 text-rose-200'
                    : 'bg-[#070A12] border-slate-700 text-slate-100 hover:border-slate-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Futuristic Neon Themes */}
      <div className="surface-card rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-white">
          Futuristic Neon Theme
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {THEMES.map((t) => {
            const active = themeId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => void setThemeId(t.id)}
                className="text-left rounded-xl p-4 bg-[#070A12] border transition-all cursor-pointer"
                style={
                  active
                    ? {
                        borderColor: t.hex,
                        boxShadow: `0 0 20px -8px ${t.hex}`,
                      }
                    : { borderColor: 'rgba(148, 163, 184, 0.16)' }
                }
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-semibold text-white">
                    {t.name}
                  </span>
                  <span
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: t.hex }}
                  />
                </div>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  {t.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Standalone Desktop App */}
      <div className="surface-card rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Standalone Desktop App
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Install KeyPulse as a dedicated desktop window with offline practice and sound synthesis.
          </p>
        </div>
        <PWAInstallButton />
      </div>
    </div>
  );
};
