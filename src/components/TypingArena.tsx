import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Crosshair,
  Gauge,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  BadgeDefinition,
  KeyStatsMap,
  PromptCategory,
  RunTelemetryPoint,
  SessionMode,
  ThemeId,
} from '../types/typing';
import {
  generateAdaptiveDrill,
  generateStandardPrompt,
  getTopErrorProneKeys,
} from '../utils/drillGenerator';
import { soundEngine } from '../utils/soundEngine';
import { BadgeIcon } from './BadgeIcon';

interface TypingArenaProps {
  externalModeRequest?: { mode: SessionMode; nonce: number } | null;
  onOpenAnalytics: () => void;
  onOpenLeaderboard: () => void;
}

const MODE_OPTIONS: Array<{ id: SessionMode; label: string }> = [
  { id: 'timed-15', label: '15s' },
  { id: 'timed-30', label: '30s' },
  { id: 'timed-60', label: '60s' },
  { id: 'words-25', label: '25 Words' },
  { id: 'words-50', label: '50 Words' },
  { id: 'adaptive-drill', label: 'Mistake Drill' },
];

const CATEGORY_OPTIONS: Array<{ id: PromptCategory; label: string }> = [
  { id: 'prose', label: 'Flow Prose' },
  { id: 'code', label: 'Tech & Code' },
  { id: 'quotes', label: 'Quotes' },
  { id: 'symbols', label: 'Numbers & Symbols' },
];

const THEME_OPTIONS: Array<{ id: ThemeId; label: string; color: string }> = [
  { id: 'cyan', label: 'Hyperion Cyan', color: '#00E5FF' },
  { id: 'amber', label: 'Solaris Amber', color: '#FFB020' },
  { id: 'emerald', label: 'Plasma Emerald', color: '#00F59B' },
  { id: 'violet', label: 'Ultraviolet Pulse', color: '#C084FC' },
];

type GhostTarget = 'off' | '60' | '90' | 'pb' | 'leader';

function getDurationLimit(mode: SessionMode): number | null {
  if (mode === 'timed-15') return 15;
  if (mode === 'timed-30') return 30;
  if (mode === 'timed-60') return 60;
  return null;
}

export const TypingArena: React.FC<TypingArenaProps> = ({
  externalModeRequest,
  onOpenAnalytics,
  onOpenLeaderboard,
}) => {
  const {
    user,
    profile,
    leaderboard,
    themeId,
    audioSettings,
    setThemeId,
    updateAudioSettings,
    recordSession,
    signIn,
  } = useFirebase();

  const [mode, setMode] = useState<SessionMode>('timed-30');
  const [category, setCategory] = useState<PromptCategory>('prose');
  const [ghostTarget, setGhostTarget] = useState<GhostTarget>('off');

  const [promptText, setPromptText] = useState<string>(() =>
    generateStandardPrompt('prose', 70)
  );
  const [targetWeakKeys, setTargetWeakKeys] = useState<string[]>([]);
  const [typedChars, setTypedChars] = useState<string[]>([]);
  const [isFocused, setIsFocused] = useState(true);
  const [status, setStatus] = useState<'idle' | 'running' | 'finished'>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);

  // Accurate keystroke counters (independent of backspaces)
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [errorKeysRun, setErrorKeysRun] = useState<Record<string, number>>({});
  const [keyDeltaRun, setKeyDeltaRun] = useState<KeyStatsMap>({});
  const [telemetry, setTelemetry] = useState<RunTelemetryPoint[]>([]);
  const [newlyUnlocked, setNewlyUnlocked] = useState<BadgeDefinition[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const finishingRef = useRef(false);
  const lastTelemetrySecRef = useRef(0);

  // Refs for synchronous access inside timer loop
  const stateRef = useRef({
    typedChars,
    promptText,
    totalKeystrokes,
    correctKeystrokes,
    errorCount,
    errorKeysRun,
    keyDeltaRun,
    mode,
    status,
  });
  stateRef.current = {
    typedChars,
    promptText,
    totalKeystrokes,
    correctKeystrokes,
    errorCount,
    errorKeysRun,
    keyDeltaRun,
    mode,
    status,
  };

  const buildPromptForMode = useCallback(
    (nextMode: SessionMode, nextCategory: PromptCategory) => {
      if (nextMode === 'adaptive-drill') {
        const drill = generateAdaptiveDrill(profile.keyStats, 35);
        setTargetWeakKeys(drill.targetKeys);
        return drill.text;
      }
      setTargetWeakKeys([]);
      const wordGoal =
        nextMode === 'words-25'
          ? 25
          : nextMode === 'words-50'
          ? 50
          : nextMode === 'timed-60'
          ? 120
          : 75;
      return generateStandardPrompt(nextCategory, wordGoal);
    },
    [profile.keyStats]
  );

  const resetSession = useCallback(
    (nextMode = mode, nextCategory = category) => {
      finishingRef.current = false;
      startTimeRef.current = null;
      lastTelemetrySecRef.current = 0;
      setPromptText(buildPromptForMode(nextMode, nextCategory));
      setTypedChars([]);
      setStatus('idle');
      setElapsedMs(0);
      setTotalKeystrokes(0);
      setCorrectKeystrokes(0);
      setErrorCount(0);
      setErrorKeysRun({});
      setKeyDeltaRun({});
      setTelemetry([]);
      setNewlyUnlocked([]);
      setSaveError(null);
      setTimeout(() => inputRef.current?.focus(), 0);
    },
    [buildPromptForMode, category, mode]
  );

  useEffect(() => {
    if (externalModeRequest) {
      setMode(externalModeRequest.mode);
      resetSession(externalModeRequest.mode, category);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalModeRequest]);

  const finishRun = useCallback(
    async (finalElapsedMs: number, finalTyped: string[], finalTotalKeys: number, finalCorrectKeys: number, finalErrors: number, finalErrorKeys: Record<string, number>, finalKeyDelta: KeyStatsMap) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      setStatus('finished');

      const snapshot = stateRef.current;
      const durationSec = Math.max(1, finalElapsedMs / 1000);
      const minutes = durationSec / 60;

      let matchedChars = 0;
      for (let i = 0; i < finalTyped.length; i++) {
        if (finalTyped[i] === snapshot.promptText[i]) {
          matchedChars++;
        }
      }

      const wpm = Math.round(((matchedChars / 5) / minutes) * 10) / 10;
      const rawWpm = Math.round(((finalTotalKeys / 5) / minutes) * 10) / 10;
      const accuracy =
        finalTotalKeys > 0
          ? Math.round((finalCorrectKeys / finalTotalKeys) * 1000) / 10
          : 100;

      setTelemetry((prev) => [
        ...prev,
        {
          second: Math.max(1, Math.round(durationSec)),
          wpm: Math.round(wpm),
          rawWpm: Math.round(rawWpm),
          errors: finalErrors,
        },
      ]);

      try {
        const res = await recordSession({
          mode: snapshot.mode,
          wpm,
          rawWpm,
          accuracy,
          durationSec,
          charsTyped: Math.max(1, finalTyped.length),
          correctChars: matchedChars,
          errorCount: finalErrors,
          errorKeys: finalErrorKeys,
          keyDelta: finalKeyDelta,
        });
        setNewlyUnlocked(res.newlyUnlockedBadges);
      } catch {
        setSaveError('Session completed locally, but cloud sync failed.');
      }
    },
    [recordSession]
  );

  // Live timer loop while running
  useEffect(() => {
    if (status !== 'running') return;
    const limitSec = getDurationLimit(mode);

    const interval = window.setInterval(() => {
      if (!startTimeRef.current) return;
      const nowElapsed = performance.now() - startTimeRef.current;
      setElapsedMs(nowElapsed);

      const sec = Math.floor(nowElapsed / 1000);
      if (sec > lastTelemetrySecRef.current) {
        lastTelemetrySecRef.current = sec;
        const snap = stateRef.current;
        let matched = 0;
        for (let i = 0; i < snap.typedChars.length; i++) {
          if (snap.typedChars[i] === snap.promptText[i]) matched++;
        }
        const mins = Math.max(0.016, nowElapsed / 60000);
        setTelemetry((prev) => [
          ...prev,
          {
            second: sec,
            wpm: Math.round(matched / 5 / mins),
            rawWpm: Math.round(snap.totalKeystrokes / 5 / mins),
            errors: snap.errorCount,
          },
        ]);
      }

      if (limitSec !== null && nowElapsed >= limitSec * 1000) {
        const snap = stateRef.current;
        void finishRun(
          limitSec * 1000,
          snap.typedChars,
          snap.totalKeystrokes,
          snap.correctKeystrokes,
          snap.errorCount,
          snap.errorKeysRun,
          snap.keyDeltaRun
        );
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [finishRun, mode, status]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (status === 'finished') {
      if (e.key === 'Tab' || e.key === 'Enter') {
        e.preventDefault();
        resetSession();
      }
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      resetSession();
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      if (typedChars.length === 0) return;
      soundEngine.playKeystroke('Backspace', true, audioSettings);
      setTypedChars((prev) => prev.slice(0, -1));
      return;
    }

    if (e.key.length !== 1) return;
    e.preventDefault();

    const ch = e.key;
    let nowStart = startTimeRef.current;
    if (status === 'idle' || nowStart === null) {
      nowStart = performance.now();
      startTimeRef.current = nowStart;
      setStatus('running');
    }

    const idx = typedChars.length;
    const expected = promptText[idx] ?? '';
    const isCorrect = ch === expected;

    soundEngine.playKeystroke(ch, isCorrect, audioSettings);

    const nextTyped = [...typedChars, ch];
    const nextTotalKeys = totalKeystrokes + 1;
    const nextCorrectKeys = correctKeystrokes + (isCorrect ? 1 : 0);
    const nextErrorCount = errorCount + (isCorrect ? 0 : 1);

    const normKey = expected.length === 1 ? expected.toLowerCase() : ch.toLowerCase();
    const prevKeyStat = keyDeltaRun[normKey] || { hits: 0, misses: 0 };
    const nextKeyDelta: KeyStatsMap = {
      ...keyDeltaRun,
      [normKey]: {
        hits: prevKeyStat.hits + (isCorrect ? 1 : 0),
        misses: prevKeyStat.misses + (isCorrect ? 0 : 1),
      },
    };

    let nextErrorKeys = errorKeysRun;
    if (!isCorrect && normKey) {
      nextErrorKeys = {
        ...errorKeysRun,
        [normKey]: (errorKeysRun[normKey] || 0) + 1,
      };
      setErrorKeysRun(nextErrorKeys);
    }

    setTypedChars(nextTyped);
    setTotalKeystrokes(nextTotalKeys);
    setCorrectKeystrokes(nextCorrectKeys);
    setErrorCount(nextErrorCount);
    setKeyDeltaRun(nextKeyDelta);

    // If timed mode is nearing end of prompt text, append more words seamlessly
    if (getDurationLimit(mode) !== null && nextTyped.length >= promptText.length - 30) {
      const extra =
        mode === 'adaptive-drill'
          ? generateAdaptiveDrill(profile.keyStats, 35).text
          : generateStandardPrompt(category, 45);
      setPromptText((prev) => `${prev} ${extra}`);
    }

    // Word/Drill completion check
    if (getDurationLimit(mode) === null && nextTyped.length >= promptText.length) {
      const finalElapsed = performance.now() - nowStart;
      void finishRun(
        finalElapsed,
        nextTyped,
        nextTotalKeys,
        nextCorrectKeys,
        nextErrorCount,
        nextErrorKeys,
        nextKeyDelta
      );
    }
  };

  // Live metrics
  const liveMetrics = useMemo(() => {
    const minutes = Math.max(0.015, elapsedMs / 60000);
    let matched = 0;
    for (let i = 0; i < typedChars.length; i++) {
      if (typedChars[i] === promptText[i]) matched++;
    }
    const wpm = status === 'idle' ? 0 : Math.round(matched / 5 / minutes);
    const rawWpm = status === 'idle' ? 0 : Math.round(totalKeystrokes / 5 / minutes);
    const accuracy =
      totalKeystrokes > 0
        ? Math.round((correctKeystrokes / totalKeystrokes) * 1000) / 10
        : 100;
    return { wpm, rawWpm, accuracy, matched };
  }, [correctKeystrokes, elapsedMs, promptText, status, totalKeystrokes, typedChars]);

  const limitSec = getDurationLimit(mode);
  const timeDisplay = useMemo(() => {
    if (limitSec !== null) {
      const remaining = Math.max(0, Math.ceil(limitSec - elapsedMs / 1000));
      return `${remaining}s`;
    }
    return `${(elapsedMs / 1000).toFixed(1)}s`;
  }, [elapsedMs, limitSec]);

  const ghostWpmValue = useMemo(() => {
    if (ghostTarget === '60') return 60;
    if (ghostTarget === '90') return 90;
    if (ghostTarget === 'pb') return Math.max(45, Math.round(profile.bestWpm));
    if (ghostTarget === 'leader') return Math.max(70, Math.round(leaderboard[0]?.bestWpm || 85));
    return 0;
  }, [ghostTarget, leaderboard, profile.bestWpm]);

  const ghostIndex = useMemo(() => {
    if (!ghostWpmValue || status !== 'running') return -1;
    return Math.min(
      promptText.length - 1,
      Math.floor((ghostWpmValue * 5 * elapsedMs) / 60000)
    );
  }, [elapsedMs, ghostWpmValue, promptText.length, status]);

  const topWeakOverall = useMemo(
    () => getTopErrorProneKeys(profile.keyStats, 5),
    [profile.keyStats]
  );

  const runWeakKeys = useMemo(
    () =>
      Object.entries(errorKeysRun)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    [errorKeysRun]
  );

  const isMuted = audioSettings.profileId === 'silent' || audioSettings.volume === 0;

  return (
    <div className="space-y-6">
      {/* Workspace Configuration Bar */}
      <div className="surface-card rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Practice mode"
            className="flex flex-wrap items-center gap-1 bg-[#070A12] p-1 rounded-lg border border-slate-800/80"
          >
            {MODE_OPTIONS.map((opt) => {
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setMode(opt.id);
                    resetSession(opt.id, category);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'font-semibold' : 'text-slate-400 hover:text-slate-100'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent)',
                          color: 'var(--accent-contrast)',
                        }
                      : undefined
                  }
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {mode !== 'adaptive-drill' && (
            <div
              role="group"
              aria-label="Prompt category"
              className="flex flex-wrap items-center gap-1 bg-[#070A12] p-1 rounded-lg border border-slate-800/80"
            >
              {CATEGORY_OPTIONS.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategory(cat.id);
                      resetSession(mode, cat.id);
                    }}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right workspace controls: Ghost Pacer, Mute, Neon Theme */}
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-400">
            <Gauge className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>Pacer</span>
            <select
              value={ghostTarget}
              onChange={(e) => setGhostTarget(e.target.value as GhostTarget)}
              className="bg-[#070A12] border border-slate-800 rounded-md px-2 py-1 text-xs text-slate-200 cursor-pointer"
            >
              <option value="off">Off</option>
              <option value="60">60 WPM</option>
              <option value="90">90 WPM</option>
              <option value="pb">Personal Best ({Math.round(profile.bestWpm) || 45} WPM)</option>
              <option value="leader">
                Global #1 ({Math.round(leaderboard[0]?.bestWpm || 85)} WPM)
              </option>
            </select>
          </label>

          <button
            type="button"
            onClick={() =>
              void updateAudioSettings({
                profileId: isMuted ? 'thock' : 'silent',
              })
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#070A12] border border-slate-800 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Toggle typing sound"
          >
            {isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            )}
            <span>{isMuted ? 'Muted' : 'Audio On'}</span>
          </button>

          <div
            role="group"
            aria-label="Neon accent theme"
            className="flex items-center gap-1.5 pl-2 border-l border-slate-800"
          >
            {THEME_OPTIONS.map((t) => {
              const active = themeId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void setThemeId(t.id)}
                  title={t.label}
                  aria-label={`Theme: ${t.label}`}
                  className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                    active ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#0B101B]' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: t.color }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Telemetry KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="surface-card rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Live Speed</div>
          <div
            className="font-mono text-3xl font-bold tabular-nums mt-1"
            style={{ color: 'var(--accent)' }}
          >
            {liveMetrics.wpm} <span className="text-sm font-medium text-slate-400">WPM</span>
          </div>
        </div>

        <div className="surface-card rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Accuracy</div>
          <div className="font-mono text-3xl font-bold text-white tabular-nums mt-1">
            {liveMetrics.accuracy}
            <span className="text-sm font-medium text-slate-400">%</span>
          </div>
        </div>

        <div className="surface-card rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">
            {limitSec !== null ? 'Time Remaining' : 'Elapsed'}
          </div>
          <div className="font-mono text-3xl font-bold text-white tabular-nums mt-1">
            {timeDisplay}
          </div>
        </div>

        <div className="surface-card rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Daily Streak</div>
          <div className="font-mono text-3xl font-bold text-white tabular-nums mt-1">
            {profile.currentStreak}{' '}
            <span className="text-sm font-medium text-slate-400">
              {profile.currentStreak === 1 ? 'day' : 'days'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Typing Surface or Post-Run Breakdown */}
      {status !== 'finished' ? (
        <div
          onClick={() => inputRef.current?.focus()}
          className={`surface-card rounded-2xl p-6 sm:p-8 cursor-text transition-shadow ${
            isFocused ? 'neon-ring' : ''
          }`}
        >
          {/* Context Sub-bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-800/80 text-xs text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              {mode === 'adaptive-drill' ? (
                <span>
                  Adaptive Mistake Drill · Targeting keys:{' '}
                  <strong className="font-mono text-white">
                    {targetWeakKeys.map((k) => k.toUpperCase()).join(' · ')}
                  </strong>
                </span>
              ) : (
                <span>
                  {MODE_OPTIONS.find((m) => m.id === mode)?.label} ·{' '}
                  {CATEGORY_OPTIONS.find((c) => c.id === category)?.label}
                  {ghostWpmValue > 0 && (
                    <>
                      {' '}
                      · Pacer {ghostWpmValue} WPM
                    </>
                  )}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="tabular-nums">
                {typedChars.length} / {promptText.length} chars · {errorCount} errors
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  resetSession();
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-slate-200 hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Restart
              </button>
            </div>
          </div>

          <input
            ref={inputRef}
            type="text"
            value=""
            onChange={() => undefined}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            aria-label="Typing practice input"
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            className="sr-only"
          />

          {/* Character Stream */}
          <div className="relative font-mono text-xl sm:text-2xl leading-[1.9] tracking-wide select-none break-words min-h-[170px]">
            {promptText.split('').map((char, idx) => {
              const typed = typedChars[idx];
              const isTyped = idx < typedChars.length;
              const isCorrect = isTyped && typed === char;
              const isWrong = isTyped && typed !== char;
              const isCaret = idx === typedChars.length;
              const isGhost = idx === ghostIndex;

              let colorClass = 'text-slate-500';
              if (isCorrect) colorClass = 'text-slate-100';
              if (isWrong) colorClass = 'text-rose-400 bg-rose-500/20 rounded-sm';

              return (
                <span key={idx} className={`relative ${colorClass}`}>
                  {isCaret && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-1 bottom-1 w-[2.5px] rounded-full ${
                        isFocused ? 'caret-pulse' : 'opacity-40'
                      }`}
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                  )}
                  {isGhost && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1 bottom-1 w-[2px] rounded-full bg-amber-400/75"
                    />
                  )}
                  {char === ' ' && isWrong ? '·' : char}
                </span>
              );
            })}
          </div>

          {!isFocused && (
            <div className="mt-5 pt-3 border-t border-slate-800/70 text-xs text-slate-300 flex items-center justify-between">
              <span>Input paused — click anywhere on the text surface to resume typing.</span>
              <span className="font-mono text-slate-400">Shortcut: Tab to restart</span>
            </div>
          )}

          {isFocused && (
            <div className="mt-5 pt-3 border-t border-slate-800/70 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
              <span>
                {status === 'idle'
                  ? 'Begin typing immediately to start the telemetry clock.'
                  : `Raw velocity: ${liveMetrics.rawWpm} WPM`}
              </span>
              {topWeakOverall.length > 0 && mode !== 'adaptive-drill' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMode('adaptive-drill');
                    resetSession('adaptive-drill', category);
                  }}
                  className="text-xs font-medium hover:underline cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  Practice your weak keys ({topWeakOverall.slice(0, 3).map((k) => k.label).join(', ')})
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Post-Run Summary View */
        <div className="surface-card rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Session Complete
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                {MODE_OPTIONS.find((m) => m.id === mode)?.label} ·{' '}
                {(elapsedMs / 1000).toFixed(1)}s elapsed · {typedChars.length} characters typed
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => resetSession()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs font-semibold text-white hover:border-slate-500 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Run Again
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('adaptive-drill');
                  resetSession('adaptive-drill', category);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                Drill Mistake Keys
              </button>
            </div>
          </div>

          {saveError && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-200">
              {saveError}
            </div>
          )}

          {/* Newly Unlocked Badges Banner */}
          {newlyUnlocked.length > 0 && (
            <div className="rounded-xl border border-slate-700 bg-[#070A12] p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <BadgeIcon badgeId={newlyUnlocked[0].id} unlocked size={46} />
                <div>
                  <div className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                    Achievement Unlocked
                  </div>
                  <div className="font-display text-base font-semibold text-white">
                    {newlyUnlocked.map((b) => b.title).join(' · ')}
                  </div>
                  <div className="text-xs text-slate-400">
                    {newlyUnlocked[0].description}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Metrics & Run Velocity Curve */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-4 bg-[#070A12] border border-slate-800/80 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-slate-400">Net Speed</div>
                  <div
                    className="font-mono text-3xl font-bold tabular-nums"
                    style={{ color: 'var(--accent)' }}
                  >
                    {liveMetrics.wpm}
                  </div>
                  <div className="text-xs text-slate-400">WPM</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Accuracy</div>
                  <div className="font-mono text-3xl font-bold text-white tabular-nums">
                    {liveMetrics.accuracy}%
                  </div>
                  <div className="text-xs text-slate-400">{errorCount} mistakes</div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800/80 space-y-2">
                <div className="text-xs font-medium text-slate-300">
                  Mistakes This Run
                </div>
                {runWeakKeys.length === 0 ? (
                  <p className="text-xs text-emerald-400">
                    Zero errors recorded — clean execution.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {runWeakKeys.map(([key, count]) => (
                      <span
                        key={key}
                        className="font-mono text-xs px-2.5 py-1 rounded bg-rose-950/50 border border-rose-500/40 text-rose-200 tabular-nums"
                      >
                        {key === ' ' ? 'SPACE' : key.toUpperCase()} · {count}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-8 bg-[#070A12] border border-slate-800/80 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">
                  Run Velocity Curve (WPM by Second)
                </h3>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  Raw peak: {Math.max(liveMetrics.rawWpm, ...telemetry.map((t) => t.rawWpm), 0)} WPM
                </span>
              </div>
              <RunVelocityChart points={telemetry} />
            </div>
          </div>

          {/* Bottom links */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs">
            {!user ? (
              <button
                type="button"
                onClick={() => void signIn()}
                className="text-slate-300 hover:text-white underline cursor-pointer"
              >
                Sign in with Google to save cloud analytics & compete on the Global Leaderboard
              </button>
            ) : (
              <span className="text-slate-400">
                Synced to your cloud profile and global leaderboard rankings.
              </span>
            )}

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={onOpenAnalytics}
                className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                Full Analytics
              </button>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                View Leaderboard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const RunVelocityChart: React.FC<{ points: RunTelemetryPoint[] }> = ({ points }) => {
  if (points.length < 2) {
    return (
      <div className="h-36 flex items-center justify-center text-xs text-slate-500">
        Complete at least 2 seconds of typing to render velocity curve.
      </div>
    );
  }

  const width = 620;
  const height = 150;
  const padX = 28;
  const padY = 18;
  const maxWpm = Math.max(40, ...points.map((p) => Math.max(p.wpm, p.rawWpm)));

  const toX = (i: number) =>
    padX + (i / Math.max(1, points.length - 1)) * (width - padX * 2);
  const toY = (val: number) =>
    height - padY - (val / maxWpm) * (height - padY * 2);

  const wpmLine = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.wpm).toFixed(1)}`)
    .join(' ');
  const rawLine = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.rawWpm).toFixed(1)}`)
    .join(' ');
  const areaPath = `${wpmLine} L ${toX(points.length - 1).toFixed(1)} ${(
    height - padY
  ).toFixed(1)} L ${toX(0).toFixed(1)} ${(height - padY).toFixed(1)} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 overflow-visible">
      <defs>
        <linearGradient id="runVelocityFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
        </linearGradient>
      </defs>

      {[0, 0.5, 1].map((t, idx) => {
        const y = height - padY - t * (height - padY * 2);
        const label = Math.round(t * maxWpm);
        return (
          <g key={idx}>
            <line
              x1={padX}
              y1={y}
              x2={width - padX}
              y2={y}
              stroke="rgba(148,163,184,0.12)"
              strokeDasharray="3 3"
            />
            <text
              x={0}
              y={y + 3}
              fill="#64748b"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {label}
            </text>
          </g>
        );
      })}

      <path d={areaPath} fill="url(#runVelocityFill)" />
      <path
        d={rawLine}
        fill="none"
        stroke="#64748b"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      <path
        d={wpmLine}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
