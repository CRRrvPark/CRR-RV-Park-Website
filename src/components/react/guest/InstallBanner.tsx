import { useEffect, useState } from 'react';
import { trackGuestMetric } from '@lib/guest-metrics-client';
import { IconClose, IconDownload } from './icons';

const DISMISS_KEY = 'crr-guest-install-dismissed';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

function isIosDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const iOS = /iPhone|iPad|iPod/i.test(ua);
  const iPadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return iOS || iPadOs;
}

function isStandalone() {
  if (typeof window === 'undefined') return false;
  const media = window.matchMedia?.('(display-mode: standalone)')?.matches;
  const ios = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(media || ios);
}

export function InstallBanner() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    try {
      if (localStorage.getItem(DISMISS_KEY) === '1') return;
    } catch {
      /* private mode */
    }
    if (isStandalone()) return;

    const iosDevice = isIosDevice();
    setIos(iosDevice);
    setHidden(false);
    if (iosDevice) trackGuestMetric('ios_install_help_viewed');

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      setHidden(false);
      trackGuestMetric('install_prompt_shown');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  function dismiss() {
    setHidden(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
  }

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    try {
      const choice = await deferred.userChoice;
      trackGuestMetric(choice.outcome === 'accepted' ? 'install_prompt_accepted' : 'install_prompt_dismissed');
    } catch {
      /* ignore */
    }
    setDeferred(null);
    dismiss();
  }

  if (hidden) return null;

  return (
    <aside className="gp-install" role="note">
      <div className="gp-install-icon" aria-hidden="true">
        <IconDownload />
      </div>
      <div className="gp-install-copy">
        <p className="gp-install-title">Add to Home Screen</p>
        {deferred ? (
          <p>Install the Guest Portal for one-tap access from your phone.</p>
        ) : ios ? (
          <p>
            In Safari, tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
          </p>
        ) : (
          <p>Install this page as an app from your browser menu for one-tap access.</p>
        )}
      </div>
      <div className="gp-install-actions">
        {deferred && (
          <button type="button" className="gp-install-go" onClick={() => void install()}>
            Install
          </button>
        )}
        <button type="button" className="gp-icon-btn gp-install-close" onClick={dismiss} aria-label="Dismiss install tip">
          <IconClose size={18} />
        </button>
      </div>
    </aside>
  );
}
