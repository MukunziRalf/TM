import React from 'react';
import { LogOut } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';

export type AppView = 'practice' | 'analytics' | 'leaderboard' | 'achievements' | 'audio';

interface TopNavProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'practice', label: 'Practice' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'achievements', label: 'Badges' },
  { id: 'audio', label: 'Sound Lab' },
];

export const TopNav: React.FC<TopNavProps> = ({ activeView, onSelectView }) => {
  const { user, signIn, signOut } = useFirebase();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#06080E]/90 backdrop-blur-md">
      <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('practice')}
          className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
        >
          KeyPulse
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    className="absolute left-0 right-0 -bottom-[17px] h-[2px] rounded-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-medium text-slate-200 hover:border-slate-700 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Sign out"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account avatar'}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover"
                />
              ) : (
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  {(user.displayName || 'P').slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="max-w-[110px] truncate">
                {user.displayName || 'Account'}
              </span>
              <LogOut className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signIn()}
              className="px-4 py-2 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              Sign in with Google
            </button>
          )}
        </div>
      </div>

      {/* Mobile navigation strip */}
      <div className="md:hidden border-t border-slate-800/70 px-4 py-2 flex items-center gap-2 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive ? 'text-slate-950 font-semibold' : 'text-slate-300 bg-slate-900/60'
              }`}
              style={isActive ? { backgroundColor: 'var(--accent)' } : undefined}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
};
