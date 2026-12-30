import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { isStandaloneDisplay, trackGuestMetric } from '@lib/guest-metrics-client';
import { IconClose, IconDownload } from './icons';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

type Guide = 'ios' | 'android';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function isIosDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const iOS = /iPhone|iPad|iPod/i.test(ua);
  const iPadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return iOS || iPadOs;
}

function isAndroidDevice() {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent || '');
}

function defaultGuide(): Guide {
  if (isIosDevice()) return 'ios';
  return 'android';
}

function isDesktopLike() {
  return !isIosDevice() && !isAndroidDevice();
}

export function InstallBanner() {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [standalone, setStandalone] = useState(false);
  const [open, setOpen] = useState(false);
  const [guide, setGuide] = useState<Guide>('ios');
  const [desktop, setDesktop] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    setStandalone(isStandaloneDisplay());
    setGuide(defaultGuide());
    setDesktop(isDesktopLike());

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      trackGuestMetric('install_prompt_shown');
    };
    const onInstalled = () => {
      setDeferred(null);
      setStandalone(true);
      setOpen(false);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : triggerRef.current;
    const dialog = dialogRef.current;
    closeRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const nodes = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (node) => node.offsetParent !== null || node === document.activeElement,
      );
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [open]);

  function openSheet() {
    setGuide(defaultGuide());
    setDesktop(isDesktopLike());
    setOpen(true);
    if (isIosDevice()) trackGuestMetric('ios_install_help_viewed');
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
  }

  if (standalone) return null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="gp-install-btn"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={openSheet}
      >
        <IconDownload size={16} />
        How to install
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div className="gp-sheet-backdrop" role="presentation" onClick={() => setOpen(false)}>
          <div
            ref={dialogRef}
            className="gp-sheet gp-install-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="gp-install-sheet-head">
              <h2 id={titleId}>How to install</h2>
              <button
                ref={closeRef}
                type="button"
                className="gp-icon-btn gp-install-sheet-close"
                onClick={() => setOpen(false)}
                aria-label="Close install instructions"
              >
                <IconClose size={18} />
              </button>
            </div>
            <p>Add the Guest Portal to your home screen so you can open it like an app.</p>

            {desktop && (
              <p className="gp-install-desktop">
                This works best on your phone. Open{' '}
                <strong>crookedriverranchrv.com/guest</strong> there, then follow the iPhone or
                Android steps below.
              </p>
            )}

            <div className="gp-install-switch" role="tablist" aria-label="Phone type">
              <button
                type="button"
                role="tab"
                id="gp-install-tab-ios"
                aria-controls="gp-install-panel"
                aria-selected={guide === 'ios'}
                className={guide === 'ios' ? 'is-on' : undefined}
                onClick={() => setGuide('ios')}
              >
                iPhone
              </button>
              <button
                type="button"
                role="tab"
                id="gp-install-tab-android"
                aria-controls="gp-install-panel"
                aria-selected={guide === 'android'}
                className={guide === 'android' ? 'is-on' : undefined}
                onClick={() => setGuide('android')}
              >
                Android
              </button>
            </div>

            <div
              id="gp-install-panel"
              role="tabpanel"
              aria-labelledby={guide === 'ios' ? 'gp-install-tab-ios' : 'gp-install-tab-android'}
            >
              {guide === 'ios' ? (
                <ol className="gp-install-steps">
                  <li>
                    Open this page in <strong>Safari</strong>. On iPhone, Add to Home Screen only
                    works from Safari.
                  </li>
                  <li>
                    Tap the <strong>Share</strong> button — the square with an arrow pointing up.
                  </li>
                  <li>
                    Tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                  </li>
                </ol>
              ) : (
                <>
                  {deferred ? (
                    <p className="gp-install-android-ready">
                      Chrome can install it for you. Tap Install app, then confirm.
                    </p>
                  ) : (
                    <ol className="gp-install-steps">
                      <li>
                        Tap the <strong>⋮</strong> menu in Chrome.
                      </li>
                      <li>
                        Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                      </li>
                      <li>Confirm, and the Guest Portal icon will land on your home screen.</li>
                    </ol>
                  )}
                  {deferred && (
                    <button type="button" className="gp-btn gp-btn-primary" onClick={() => void install()}>
                      Install app
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
