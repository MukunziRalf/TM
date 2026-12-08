import React, { useMemo, useState } from 'react';
import { Crosshair } from 'lucide-react';
import { KeyStatsMap } from '../types/typing';
import { getTopErrorProneKeys } from '../utils/drillGenerator';

interface KeyboardHeatmapProps {
  keyStats: KeyStatsMap;
  onStartAdaptiveDrill?: () => void;
}

const KEY_ROWS: Array<Array<{ key: string; label: string; width?: string }>> = [
  [
    { key: '1', label: '1' },
    { key: '2', label: '2' },
    { key: '3', label: '3' },
    { key: '4', label: '4' },
    { key: '5', label: '5' },
    { key: '6', label: '6' },
    { key: '7', label: '7' },
    { key: '8', label: '8' },
    { key: '9', label: '9' },
    { key: '0', label: '0' },
    { key: '-', label: '-' },
    { key: '=', label: '=' },
  ],
  [
    { key: 'q', label: 'Q' },
    { key: 'w', label: 'W' },
    { key: 'e', label: 'E' },
    { key: 'r', label: 'R' },
    { key: 't', label: 'T' },
    { key: 'y', label: 'Y' },
    { key: 'u', label: 'U' },
    { key: 'i', label: 'I' },
    { key: 'o', label: 'O' },
    { key: 'p', label: 'P' },
    { key: '[', label: '[' },
    { key: ']', label: ']' },
  ],
  [
    { key: 'a', label: 'A' },
    { key: 's', label: 'S' },
    { key: 'd', label: 'D' },
    { key: 'f', label: 'F' },
    { key: 'g', label: 'G' },
    { key: 'h', label: 'H' },
    { key: 'j', label: 'J' },
    { key: 'k', label: 'K' },
    { key: 'l', label: 'L' },
    { key: ';', label: ';' },
    { key: "'", label: "'" },
  ],
  [
    { key: 'z', label: 'Z' },
    { key: 'x', label: 'X' },
    { key: 'c', label: 'C' },
    { key: 'v', label: 'V' },
    { key: 'b', label: 'B' },
    { key: 'n', label: 'N' },
    { key: 'm', label: 'M' },
    { key: ',', label: ',' },
    { key: '.', label: '.' },
    { key: '/', label: '/' },
  ],
];

export const KeyboardHeatmap: React.FC<KeyboardHeatmapProps> = ({
  keyStats,
  onStartAdaptiveDrill,
}) => {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const topWeakKeys = useMemo(() => getTopErrorProneKeys(keyStats, 8), [keyStats]);

  const activeKeyInfo = useMemo(() => {
    const target = selectedKey || topWeakKeys[0]?.key || 'e';
    const stat = keyStats[target] || { hits: 0, misses: 0 };
    const total = stat.hits + stat.misses;
    const accuracy = total > 0 ? Math.round((stat.hits / total) * 1000) / 10 : 100;
    const errorRate = total > 0 ? Math.round((stat.misses / total) * 1000) / 10 : 0;
    return {
      key: target,
      label: target === ' ' ? 'SPACE' : target.toUpperCase(),
      hits: stat.hits,
      misses: stat.misses,
      total,
      accuracy,
      errorRate,
    };
  }, [keyStats, selectedKey, topWeakKeys]);

  const getKeyVisualClass = (keyId: string) => {
    const stat = keyStats[keyId];
    if (!stat || stat.hits + stat.misses === 0) {
      return 'bg-slate-900/80 border-slate-800 text-slate-400';
    }
    const errRate = stat.misses / (stat.hits + stat.misses);
    if (stat.misses === 0) {
      return 'bg-emerald-950/35 border-emerald-500/35 text-emerald-200';
    }
    if (errRate < 0.06) {
      return 'bg-amber-950/40 border-amber-500/45 text-amber-200';
    }
    return 'bg-rose-950/55 border-rose-500/60 text-rose-200';
  };

  return (
    <div className="surface-card rounded-xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-semibold text-white">
            Error-Prone Key Heatmap
          </h3>
          <p className="text-sm text-slate-400">
            Select any key to inspect hit accuracy or launch a drill targeting your highest-error keys.
          </p>
        </div>

        {onStartAdaptiveDrill && (
          <button
            type="button"
            onClick={onStartAdaptiveDrill}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            Practice Mistake Drill
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Visual QWERTY Keyboard */}
        <div className="lg:col-span-8 bg-[#070A12] border border-slate-800/80 rounded-xl p-4 sm:p-5 overflow-x-auto">
          <div className="min-w-[540px] space-y-2">
            {KEY_ROWS.map((row, rowIdx) => (
              <div
                key={rowIdx}
                className="flex items-center gap-1.5"
                style={{ paddingLeft: `${rowIdx * 14}px` }}
              >
                {row.map((item) => {
                  const stat = keyStats[item.key];
                  const total = stat ? stat.hits + stat.misses : 0;
                  const errPct =
                    stat && total > 0 ? Math.round((stat.misses / total) * 100) : 0;
                  const isSelected = activeKeyInfo.key === item.key;

                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setSelectedKey(item.key)}
                      className={`relative h-12 flex-1 min-w-[38px] rounded-lg border flex flex-col items-center justify-center transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer ${getKeyVisualClass(
                        item.key
                      )}`}
                      style={
                        isSelected
                          ? { boxShadow: '0 0 0 2px var(--accent)' }
                          : undefined
                      }
                      aria-label={`Key ${item.label}: ${
                        stat ? `${stat.misses} misses out of ${total}` : 'no data yet'
                      }`}
                    >
                      <span className="font-mono text-xs font-semibold leading-none">
                        {item.label}
                      </span>
                      {stat && stat.misses > 0 && (
                        <span className="font-mono text-[10px] leading-none mt-1 opacity-90">
                          {errPct}%
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}

            {/* Spacebar row */}
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setSelectedKey(' ')}
                className={`h-11 w-64 rounded-lg border font-mono text-xs font-medium flex items-center justify-center gap-2 transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer ${getKeyVisualClass(
                  ' '
                )}`}
                style={
                  activeKeyInfo.key === ' '
                    ? { boxShadow: '0 0 0 2px var(--accent)' }
                    : undefined
                }
              >
                <span>SPACE</span>
                {keyStats[' '] && keyStats[' '].misses > 0 && (
                  <span className="text-[11px] opacity-80">
                    ({keyStats[' '].misses} err)
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Explicit text legend (no color-only signaling) */}
          <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-5 text-xs text-slate-400">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-slate-900 border border-slate-700" />
              Untested
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-emerald-950/60 border border-emerald-500/50" />
              Clean (0% error)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-amber-950/60 border border-amber-500/60" />
              Moderate (&lt;6% error)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-rose-950/70 border border-rose-500/70" />
              High Error (&ge;6% error)
            </span>
          </div>
        </div>

        {/* Selected Key Inspector & Weak Key Breakdown */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-[#070A12] border border-slate-800/80 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">
                Key Telemetry
              </span>
              <span
                className="font-mono text-sm font-bold px-2.5 py-1 rounded border border-slate-700 bg-slate-900 text-white"
              >
                {activeKeyInfo.label}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div>
                <div className="text-xs text-slate-400">Accuracy</div>
                <div className="font-mono text-lg font-semibold text-white tabular-nums">
                  {activeKeyInfo.accuracy}%
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Hits</div>
                <div className="font-mono text-lg font-semibold text-emerald-400 tabular-nums">
                  {activeKeyInfo.hits}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Misses</div>
                <div className="font-mono text-lg font-semibold text-rose-400 tabular-nums">
                  {activeKeyInfo.misses}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#070A12] border border-slate-800/80 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-semibold text-slate-300">
              Most Error-Prone Keys
            </h4>
            {topWeakKeys.length === 0 ? (
              <p className="text-xs text-slate-400 leading-relaxed">
                No keystroke mistakes recorded yet. Complete a practice session to populate your error breakdown.
              </p>
            ) : (
              <div className="space-y-2">
                {topWeakKeys.slice(0, 5).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelectedKey(item.key)}
                    className="w-full flex items-center justify-between text-left px-2.5 py-2 rounded-lg hover:bg-slate-900/90 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-bold w-8 h-7 rounded border border-slate-700 bg-slate-900 text-white flex items-center justify-center">
                        {item.label}
                      </span>
                      <span className="text-xs text-slate-300 tabular-nums">
                        {item.misses} misses · {item.total} total
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-rose-400 tabular-nums">
                      {item.errorRate}% err
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
