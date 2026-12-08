import { useState } from 'react';
import { AchievementsView } from './components/AchievementsView';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { AudioStudioView } from './components/AudioStudioView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { KeyboardHeatmap } from './components/KeyboardHeatmap';
import { LeaderboardView } from './components/LeaderboardView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AppView, TopNav } from './components/TopNav';
import { TypingArena } from './components/TypingArena';
import { FirebaseProvider, useFirebase } from './contexts/FirebaseContext';
import { SessionMode } from './types/typing';

function AppShell() {
  const { profile } = useFirebase();
  const [activeView, setActiveView] = useState<AppView>('practice');
  const [modeRequest, setModeRequest] = useState<{
    mode: SessionMode;
    nonce: number;
  } | null>(null);

  const launchAdaptiveDrill = () => {
    setModeRequest({ mode: 'adaptive-drill', nonce: Date.now() });
    setActiveView('practice');
  };

  return (
    <div className="min-h-screen neon-grid-bg text-slate-100 flex flex-col">
      <TopNav activeView={activeView} onSelectView={setActiveView} />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {activeView === 'practice' && (
          <>
            <TypingArena
              externalModeRequest={modeRequest}
              onOpenAnalytics={() => setActiveView('analytics')}
              onOpenLeaderboard={() => setActiveView('leaderboard')}
            />
            <KeyboardHeatmap
              keyStats={profile.keyStats}
              onStartAdaptiveDrill={launchAdaptiveDrill}
            />
          </>
        )}

        {activeView === 'analytics' && (
          <AnalyticsDashboard
            onStartAdaptiveDrill={launchAdaptiveDrill}
            onStartPractice={() => setActiveView('practice')}
          />
        )}

        {activeView === 'leaderboard' && (
          <LeaderboardView onGoPractice={() => setActiveView('practice')} />
        )}

        {activeView === 'achievements' && (
          <AchievementsView onGoPractice={() => setActiveView('practice')} />
        )}

        {activeView === 'audio' && <AudioStudioView />}
      </main>

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <AppShell />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
