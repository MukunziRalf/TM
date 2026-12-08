import React, { useMemo } from 'react';
import { Flame } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { BADGE_CATALOG, getLocalDateString } from '../utils/drillGenerator';
import { BadgeIcon } from './BadgeIcon';

export const AchievementsView: React.FC<{ onGoPractice: () => void }> = ({
  onGoPractice,
}) => {
  const { profile, sessions } = useFirebase();

  const unlockedSet = useMemo(
    () => new Set(profile.unlockedBadges),
    [profile.unlockedBadges]
  );

  // Build 28-day activity calendar from recorded session timestamps + lastPracticeDate
  const calendarDays = useMemo(() => {
    const countsByDate: Record<string, number> = {};
    for (const s of sessions) {
      const key = getLocalDateString(new Date(s.createdAtMs));
      countsByDate[key] = (countsByDate[key] || 0) + 1;
    }
    if (profile.lastPracticeDate && !countsByDate[profile.lastPracticeDate]) {
      countsByDate[profile.lastPracticeDate] = 1;
    }

    const days: Array<{ dateKey: string; label: string; count: number; isToday: boolean }> = [];
    const todayKey = getLocalDateString();
    for (let offset = 27; offset >= 0; offset--) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const dateKey = getLocalDateString(d);
      days.push({
        dateKey,
        label: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
        count: countsByDate[dateKey] || 0,
        isToday: dateKey === todayKey,
      });
    }
    return days;
  }, [profile.lastPracticeDate, sessions]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Streaks &amp; Achievement Badges
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Maintain daily typing momentum and unlock milestone emblems across speed, precision, and mastery.
          </p>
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
          Practice Today
        </button>
      </div>

      {/* Daily Streak & 28-Day Calendar */}
      <div className="surface-card rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--accent-soft)' }}
            >
              <Flame className="w-6 h-6" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            </div>
            <div>
              <div className="text-xs text-slate-400">Current Daily Streak</div>
              <div className="font-mono text-3xl font-bold text-white tabular-nums">
                {profile.currentStreak}{' '}
                <span className="text-sm font-medium text-slate-400">
                  {profile.currentStreak === 1 ? 'day' : 'days'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-800/80">
            <div>
              <div className="text-xs text-slate-400">Longest Streak</div>
              <div className="font-mono text-lg font-semibold text-white tabular-nums">
                {profile.longestStreak} days
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Badges Earned</div>
              <div className="font-mono text-lg font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
                {profile.unlockedBadges.length} / {BADGE_CATALOG.length}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 bg-[#070A12] border border-slate-800/80 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>28-Day Practice Cadence</span>
            <span>
              {profile.lastPracticeDate
                ? `Last session: ${profile.lastPracticeDate}`
                : 'No sessions logged yet'}
            </span>
          </div>

          <div className="grid grid-cols-7 sm:grid-cols-14 gap-2">
            {calendarDays.map((day) => {
              const active = day.count > 0;
              return (
                <div
                  key={day.dateKey}
                  title={`${day.label}: ${day.count} ${day.count === 1 ? 'session' : 'sessions'}`}
                  className={`h-9 rounded-md border flex flex-col items-center justify-center text-[10px] font-mono tabular-nums ${
                    day.isToday ? 'ring-1 ring-white/60' : ''
                  } ${
                    active
                      ? 'border-transparent font-semibold'
                      : 'bg-slate-900/70 border-slate-800 text-slate-500'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent)',
                          color: 'var(--accent)',
                        }
                      : undefined
                  }
                >
                  <span>{day.dateKey.slice(8)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Achievement Badges Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {BADGE_CATALOG.map((badge) => {
          const isUnlocked = unlockedSet.has(badge.id);
          return (
            <div
              key={badge.id}
              className={`surface-card rounded-xl p-5 flex items-start gap-4 transition-colors ${
                isUnlocked ? 'border-slate-700' : 'opacity-70'
              }`}
            >
              <BadgeIcon badgeId={badge.id} unlocked={isUnlocked} size={48} />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-white truncate">
                    {badge.title}
                  </h3>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      isUnlocked ? '' : 'text-slate-500'
                    }`}
                    style={isUnlocked ? { color: 'var(--accent)' } : undefined}
                  >
                    {isUnlocked ? 'Unlocked' : 'Locked'}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {badge.description}
                </p>
                <div className="text-xs text-slate-400 pt-1">
                  Goal: {badge.requirementLabel}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
