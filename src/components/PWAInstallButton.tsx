import React, { useState } from 'react';
import { Download, ExternalLink, Monitor, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '/';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
        style={{
          backgroundColor: 'var(--accent)',
          color: 'var(--accent-contrast)',
        }}
        title="Install KeyPulse as a standalone desktop app"
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span>{isInstallable ? 'Install App' : 'Install Desktop App'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="surface-card max-w-md w-full rounded-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="install-guide-title"
                  className="font-display text-lg font-bold text-white"
                >
                  {isIOS ? 'Install on iPhone or iPad' : 'Install as a Windows App'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Run KeyPulse in its own standalone window with offline practice support and taskbar pinning.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-slate-300 list-decimal list-inside">
                <li>Tap the <strong>Share</strong> button in Safari.</li>
                <li>Scroll down and choose <strong>Add to Home Screen</strong>.</li>
              </ol>
            ) : (
              <div className="space-y-4">
                <ol className="space-y-2.5 text-sm text-slate-300 list-decimal list-inside leading-relaxed">
                  {isInIframe && (
                    <li>
                      Open KeyPulse in its own browser tab first (browsers only enable desktop installation outside an embedded preview frame).
                    </li>
                  )}
                  <li>
                    In <strong>Microsoft Edge</strong> or <strong>Google Chrome</strong> on Windows, click the <strong>Install</strong> icon on the right side of the address bar (or open the browser menu and select <strong>Apps → Install KeyPulse</strong>).
                  </li>
                  <li>
                    Pin it to your Windows Start Menu or Taskbar to launch KeyPulse as a dedicated window app.
                  </li>
                </ol>

                {isInIframe && (
                  <a
                    href={currentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    Open Standalone Tab to Install
                  </a>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};
