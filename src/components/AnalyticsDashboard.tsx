import React, { useMemo, useState } from 'react';
import { Crosshair } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { TypingSession } from '../types/typing';
import { KeyboardHeatmap } from './KeyboardHeatmap';

interface AnalyticsDashboardProps {
  onStartAdaptiveDrill: () => void;
  onStartPractice: () => void;
}

type HistoryFilter = 'all' | 'timed' | 'words' | 'drill';

const MODE_LABELS: Record<string, string> = {
  'timed-15': '15s Sprint',
  'timed-30': '30s Sprint',
  'timed-60': '60s Sprint',
  'words-25': '25 Words',
  'words-50': '50 Words',
  'adaptive-drill': 'Mistake Drill',
};

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  onStartAdaptiveDrill,
  onStartPractice,
}) => {
  const { profile, sessions } = useFirebase();
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chronologicalSessions = useMemo(
    () => [...sessions].sort((a, b) => a.createdAtMs - b.createdAtMs).slice(-25),
    [sessions]
  );

  const filteredSessions = useMemo(() => {
    if (historyFilter === 'all') return sessions;
    if (historyFilter === 'timed') return sessions.filter((s) => s.mode.startsWith('timed-'));
    if (historyFilter === 'words') return sessions.filter((s) => s.mode.startsWith('words-'));
    return sessions.filter((s) => s.mode === 'adaptive-drill');
  }, [historyFilter, sessions]);

  const activePoint =
    hoveredIdx !== null && chronologicalSessions[hoveredIdx]
      ? chronologicalSessions[hoveredIdx]
      : chronologicalSessions[chronologicalSessions.length - 1] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Performance Analytics
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Track speed progression, accuracy consistency, and error-prone key patterns over time.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartAdaptiveDrill}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
          }}
        >
          <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
          Generate Mistake Drill
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Personal Peak</div>
          <div
            className="font-mono text-3xl font-bold tabular-nums mt-1"
            style={{ color: 'var(--accent)' }}
          >
            {Math.round(profile.bestWpm)}{' '}
            <span className="text-sm font-medium text-slate-400">WPM</span>
          </div>
        </div>
        <div className="surface-card rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Average Accuracy</div>
          <div className="font-mono text-3xl font-bold text-white tabular-nums mt-1">
            {profile.avgAccuracy}
            <span className="text-sm font-medium text-slate-400">%</span>
          </div>
        </div>
        <div className="surface-card rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Completed Sessions</div>
          <div className="font-mono text-3xl font-bold text-white tabular-nums mt-1">
            {profile.totalSessions}
          </div>
        </div>
        <div className="surface-card rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Words Typed</div>
          <div className="font-mono text-3xl font-bold text-white tabular-nums mt-1">
            {profile.totalWordsTyped.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Progress Over Time Chart */}
      <div className="surface-card rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              WPM &amp; Accuracy Trend
            </h2>
            <p className="text-xs text-slate-400">
              Chronological progress across your last {chronologicalSessions.length} sessions
            </p>
          </div>

          {activePoint && (
            <div className="flex flex-wrap items-center gap-4 text-xs bg-[#070A12] border border-slate-800 rounded-lg px-3.5 py-2 tabular-nums">
              <span className="text-slate-400">
                {new Date(activePoint.createdAtMs).toLocaleDateString()} ·{' '}
                {MODE_LABELS[activePoint.mode] || activePoint.mode}
              </span>
              <span className="font-mono font-semibold" style={{ color: 'var(--accent)' }}>
                {activePoint.wpm} WPM
              </span>
              <span className="font-mono font-semibold text-emerald-400">
                {activePoint.accuracy}% Acc
              </span>
            </div>
          )}
        </div>

        {chronologicalSessions.length === 0 ? (
          <div className="h-52 flex flex-col items-center justify-center gap-3 text-center border border-dashed border-slate-800 rounded-xl">
            <p className="text-sm text-slate-400">
              Complete your first typing session to plot your velocity and accuracy trendline.
            </p>
            <button
              type="button"
              onClick={onStartPractice}
              className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              Start Practice Session
            </button>
          </div>
        ) : (
          <ProgressTrendChart
            sessions={chronologicalSessions}
            hoveredIdx={hoveredIdx}
            onHover={setHoveredIdx}
          />
        )}
      </div>

      {/* Interactive QWERTY Error Heatmap */}
      <KeyboardHeatmap
        keyStats={profile.keyStats}
        onStartAdaptiveDrill={onStartAdaptiveDrill}
      />

      {/* Session History Log */}
      <div className="surface-card rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-white">
            Session History
          </h2>

          <div className="flex items-center gap-1 p-1 bg-[#070A12] border border-slate-800 rounded-lg">
            {(
              [
                ['all', 'All'],
                ['timed', 'Timed'],
                ['words', 'Word Runs'],
                ['drill', 'Mistake Drills'],
              ] as Array<[HistoryFilter, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setHistoryFilter(id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  historyFilter === id
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">
            No sessions recorded for this filter yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Date</th>
                  <th className="py-2.5 pr-4 font-medium">Mode</th>
                  <th className="py-2.5 pr-4 font-medium text-right">WPM</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Raw</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Accuracy</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Errors</th>
                  <th className="py-2.5 font-medium text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {filteredSessions.slice(0, 20).map((s) => (
                  <tr key={s.id} className="hover:bg-slate-900/50 transition-colors">
                    <td className="py-3 pr-4 text-xs text-slate-300 whitespace-nowrap">
                      {new Date(s.createdAtMs).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 pr-4 text-xs text-white font-medium whitespace-nowrap">
                      {MODE_LABELS[s.mode] || s.mode}
                    </td>
                    <td
                      className="py-3 pr-4 text-right font-mono font-semibold tabular-nums"
                      style={{ color: 'var(--accent)' }}
                    >
                      {s.wpm}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-slate-400 tabular-nums">
                      {s.rawWpm}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-slate-100 tabular-nums">
                      {s.accuracy}%
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-rose-300 tabular-nums">
                      {s.errorCount}
                    </td>
                    <td className="py-3 text-right font-mono text-slate-400 tabular-nums">
                      {s.durationSec}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const ProgressTrendChart: React.FC<{
  sessions: TypingSession[];
  hoveredIdx: number | null;
  onHover: (idx: number | null) => void;
}> = ({ sessions, hoveredIdx, onHover }) => {
  const width = 900;
  const height = 220;
  const padX = 40;
  const padY = 24;

  const maxWpm = Math.max(80, ...sessions.map((s) => Math.ceil(s.wpm / 20) * 20));
  const count = sessions.length;

  const toX = (i: number) =>
    count === 1 ? width / 2 : padX + (i / (count - 1)) * (width - padX * 2);
  const toY = (wpm: number) =>
    height - padY - (wpm / maxWpm) * (height - padY * 2);
  const toAccY = (acc: number) =>
    height - padY - (Math.max(50, acc) - 50) / 50 * (height - padY * 2);

  const wpmPath = sessions
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(s.wpm).toFixed(1)}`)
    .join(' ');
  const accPath = sessions
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toAccY(s.accuracy).toFixed(1)}`)
    .join(' ');
  const areaPath =
    sessions.length > 1
      ? `${wpmPath} L ${toX(count - 1).toFixed(1)} ${(height - padY).toFixed(
          1
        )} L ${toX(0).toFixed(1)} ${(height - padY).toFixed(1)} Z`
      : '';

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-56 overflow-visible"
        onMouseLeave={() => onHover(null)}
      >
        <defs>
          <linearGradient id="trendAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.25" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
          const y = height - padY - t * (height - padY * 2);
          const val = Math.round(t * maxWpm);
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
                x={4}
                y={y + 3}
                fill="#64748b"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
              >
                {val}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#trendAreaFill)" />}
        {sessions.length > 1 && (
          <path
            d={accPath}
            fill="none"
            stroke="#34d399"
            strokeWidth="1.75"
            strokeDasharray="4 4"
            strokeOpacity="0.7"
          />
        )}
        {sessions.length > 1 && (
          <path
            d={wpmPath}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {sessions.map((s, i) => {
          const cx = toX(i);
          const cy = toY(s.wpm);
          const isHovered = hoveredIdx === i;
          return (
            <g key={s.id} onMouseEnter={() => onHover(i)} className="cursor-pointer">
              <circle cx={cx} cy={cy} r={14} fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 5.5 : 3.5}
                fill={isHovered ? '#ffffff' : 'var(--accent)'}
                stroke="#070A12"
                strokeWidth="2"
              />
            </g>
          );
        })}
      </svg>

      <div className="flex items-center gap-6 text-xs text-slate-400 pt-1">
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-0.5 rounded" style={{ backgroundColor: 'var(--accent)' }} />
          Net WPM
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-0.5 rounded bg-emerald-400" />
          Accuracy % (50–100% scale)
        </span>
      </div>
    </div>
  );
};
