import React, { useMemo, useState } from 'react';
import { RefreshCw, Search, Trophy } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { LeaderboardEntry } from '../types/typing';

type LeaderboardCategory = 'bestWpm' | 'sprint60Wpm' | 'sprint30Wpm' | 'drillWpm';

const TABS: Array<{ id: LeaderboardCategory; label: string }> = [
  { id: 'bestWpm', label: 'Overall Peak' },
  { id: 'sprint60Wpm', label: '60s Sprint' },
  { id: 'sprint30Wpm', label: '30s Blitz' },
  { id: 'drillWpm', label: 'Mistake Drills' },
];

export const LeaderboardView: React.FC<{ onGoPractice: () => void }> = ({
  onGoPractice,
}) => {
  const {
    user,
    leaderboard,
    leaderboardLoading,
    leaderboardError,
    refreshLeaderboard,
    signIn,
  } = useFirebase();

  const [category, setCategory] = useState<LeaderboardCategory>('bestWpm');
  const [searchQuery, setSearchQuery] = useState('');

  const rankedEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return [...leaderboard]
      .filter((entry) => {
        if (category !== 'bestWpm' && entry[category] <= 0) return false;
        if (!query) return true;
        return entry.displayName.toLowerCase().includes(query);
      })
      .sort((a, b) => {
        const diff = b[category] - a[category];
        if (diff !== 0) return diff;
        return b.bestAccuracy - a.bestAccuracy;
      });
  }, [category, leaderboard, searchQuery]);

  const myRank = useMemo(() => {
    if (!user) return null;
    const idx = rankedEntries.findIndex((e) => e.uid === user.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [rankedEntries, user]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Global Leaderboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Live competitive rankings synced across all verified KeyPulse players.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshLeaderboard()}
          disabled={leaderboardLoading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${leaderboardLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Refresh Rankings
        </button>
      </div>

      {/* Player Standing Banner */}
      <div className="surface-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        {user ? (
          <>
            <div className="flex items-center gap-3.5">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: 'var(--accent-soft)' }}
              >
                <Trophy className="w-5 h-5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">
                  {myRank
                    ? `Your Rank: #${myRank} of ${rankedEntries.length}`
                    : 'Unranked in this category'}
                </div>
                <div className="text-xs text-slate-400">
                  {myRank
                    ? 'Complete a faster run in Practice to climb higher.'
                    : 'Complete a session in this mode to post your official score.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onGoPractice}
              className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              Launch Sprint
            </button>
          </>
        ) : (
          <>
            <div>
              <div className="text-sm font-semibold text-white">
                Compete on the Global Leaderboard
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Sign in with Google to publish your peak WPM, accuracy, streaks, and badge count.
              </div>
            </div>
            <button
              type="button"
              onClick={() => void signIn()}
              className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              Sign in with Google
            </button>
          </>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="surface-card rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#070A12] border border-slate-800 rounded-lg">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategory(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  category === t.id
                    ? 'font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                style={
                  category === t.id
                    ? {
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }
                    : undefined
                }
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search player name..."
              aria-label="Search leaderboard players"
              className="w-full bg-[#070A12] border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>
        </div>

        {leaderboardError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
            {leaderboardError}
          </div>
        )}

        {leaderboardLoading && leaderboard.length === 0 ? (
          <div className="space-y-2 py-4">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-12 rounded-lg bg-slate-900/70 animate-pulse"
              />
            ))}
          </div>
        ) : rankedEntries.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm text-slate-400">
              No leaderboard scores recorded in this category yet.
            </p>
            <button
              type="button"
              onClick={onGoPractice}
              className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              Claim #1 Spot
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="py-2.5 pr-4 font-medium w-16">Rank</th>
                  <th className="py-2.5 pr-4 font-medium">Player</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Speed</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Best Acc</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Streak</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Badges</th>
                  <th className="py-2.5 font-medium text-right">Sessions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {rankedEntries.map((entry: LeaderboardEntry, idx: number) => {
                  const isMe = user?.uid === entry.uid;
                  const rank = idx + 1;
                  return (
                    <tr
                      key={entry.uid}
                      className={`transition-colors ${
                        isMe ? 'bg-slate-900/90' : 'hover:bg-slate-900/45'
                      }`}
                    >
                      <td className="py-3 pr-4 font-mono text-xs font-bold tabular-nums">
                        <span
                          className={
                            rank <= 3 ? 'text-white' : 'text-slate-400'
                          }
                          style={rank === 1 ? { color: 'var(--accent)' } : undefined}
                        >
                          #{rank}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          {entry.photoURL ? (
                            <img
                              src={entry.photoURL}
                              alt={entry.displayName}
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 rounded-full object-cover border border-slate-700"
                            />
                          ) : (
                            <span className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-semibold text-slate-200">
                              {entry.displayName.slice(0, 1).toUpperCase()}
                            </span>
                          )}
                          <span className="font-medium text-white truncate max-w-[180px]">
                            {entry.displayName}
                            {isMe && (
                              <span
                                className="ml-2 text-xs font-normal"
                                style={{ color: 'var(--accent)' }}
                              >
                                (You)
                              </span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td
                        className="py-3 pr-4 text-right font-mono font-bold tabular-nums"
                        style={{ color: 'var(--accent)' }}
                      >
                        {entry[category]} WPM
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-slate-200 tabular-nums">
                        {entry.bestAccuracy}%
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-slate-300 tabular-nums">
                        {entry.currentStreak}d
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-slate-300 tabular-nums">
                        {entry.badgeCount}
                      </td>
                      <td className="py-3 text-right font-mono text-slate-400 tabular-nums">
                        {entry.totalSessions}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
