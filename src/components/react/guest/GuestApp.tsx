import { useCallback, useEffect, useState } from 'react';
import { LOGO_LIGHT_PATH, PARK_NAME, PHONE_DISPLAY, PHONE_TEL } from '@lib/park-facts';
import {
  classifyGuestTap,
  isStandaloneDisplay,
  markInstallSeen,
  trackGuestMetric,
} from '@lib/guest-metrics-client';
import { browserClient } from '@lib/supabase';
import { guestBrowserClient } from '@lib/guest-supabase';
import { readStaffSession, signOutStaffSession, type StaffSession } from '@lib/guest-staff-client';
import { ExploreTab } from './ExploreTab';
import { FeedbackTab } from './FeedbackTab';
import { HomeTab } from './HomeTab';
import { InstallBanner } from './InstallBanner';
import { PoliciesTab } from './PoliciesTab';
import { RequestsTab } from './RequestsTab';
import { StaffSignInSheet } from './StaffSignInSheet';
import { IconCompass, IconHome, IconMessage, IconPhone, IconPolicy, IconWrench } from './icons';

export type GuestTab = 'home' | 'explore' | 'policies' | 'requests' | 'feedback';

const TABS: { id: GuestTab; label: string; icon: typeof IconHome }[] = [
  { id: 'home', label: 'Home', icon: IconHome },
  { id: 'explore', label: 'Explore', icon: IconCompass },
  { id: 'policies', label: 'Rules', icon: IconPolicy },
  { id: 'requests', label: 'Requests', icon: IconWrench },
  { id: 'feedback', label: 'Feedback', icon: IconMessage },
];

const TAB_EVENTS = {
  home: 'tab_home',
  explore: 'tab_explore',
  policies: 'tab_policies',
  requests: 'tab_requests',
  feedback: 'tab_feedback',
} as const;

function parseTab(raw: string | null | undefined): GuestTab {
  const value = (raw || '').replace(/^#/, '').toLowerCase();
  if (value === 'explore' || value === 'policies' || value === 'requests' || value === 'feedback') return value;
  return 'home';
}

function tabFromLocation(): GuestTab {
  if (typeof window === 'undefined') return 'home';
  const hash = parseTab(window.location.hash);
  if (hash !== 'home') return hash;
  return parseTab(new URLSearchParams(window.location.search).get('tab'));
}

let portalViewSent = false;

export function GuestApp() {
  const [tab, setTab] = useState<GuestTab>('home');
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [staffSheetOpen, setStaffSheetOpen] = useState(false);

  useEffect(() => {
    const initial = tabFromLocation();
    setTab(initial);
    if (!portalViewSent) {
      portalViewSent = true;
      trackGuestMetric('portal_view');
      trackGuestMetric(TAB_EVENTS[initial]);
      if (isStandaloneDisplay() && markInstallSeen()) {
        trackGuestMetric('standalone_open');
      }
    }
    const onHash = () => {
      const next = tabFromLocation();
      setTab((current) => {
        if (current !== next) trackGuestMetric(TAB_EVENTS[next]);
        return next;
      });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onInstalled = () => {
      markInstallSeen();
      trackGuestMetric('app_installed');
    };
    window.addEventListener('appinstalled', onInstalled);
    return () => window.removeEventListener('appinstalled', onInstalled);
  }, []);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest('a');
      if (!link) return;
      const metric = classifyGuestTap(link.getAttribute('href'));
      if (metric) trackGuestMetric(metric);
    };
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    void (async () => {
      try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          registrations.map(async (registration) => {
            const scopePath = new URL(registration.scope).pathname;
            if (scopePath === '/' || scopePath === '') {
              await registration.unregister();
            }
          }),
        );
        await navigator.serviceWorker.register('/sw.js', { scope: '/guest' });
      } catch {
        /* installability still works on later visits */
      }
    })();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      void readStaffSession().then((session) => {
        if (!cancelled) setStaff(session);
      });
    };
    refresh();
    const unsubscribers: Array<() => void> = [];
    try {
      const admin = browserClient().auth.onAuthStateChange(() => {
        setTimeout(refresh, 0);
      });
      unsubscribers.push(() => admin.data.subscription.unsubscribe());
    } catch {
      /* admin client may be unavailable */
    }
    try {
      const guest = guestBrowserClient().auth.onAuthStateChange(() => {
        setTimeout(refresh, 0);
      });
      unsubscribers.push(() => guest.data.subscription.unsubscribe());
    } catch {
      /* guest client may be unavailable */
    }
    return () => {
      cancelled = true;
      unsubscribers.forEach((stop) => stop());
    };
  }, []);

  const go = useCallback((next: GuestTab) => {
    setTab((current) => {
      if (current !== next) trackGuestMetric(TAB_EVENTS[next]);
      return next;
    });
    const url = next === 'home' ? '/guest' : `/guest#${next}`;
    window.history.replaceState(null, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="gp-shell">
      <header className="gp-top">
        <a className="gp-brand" href="/guest" onClick={(e) => { e.preventDefault(); go('home'); }}>
          <img src={LOGO_LIGHT_PATH} alt="" width="48" height="41" />
          <span>
            <strong>Guest Portal</strong>
            <em>{PARK_NAME}</em>
          </span>
        </a>
        <a className="gp-web" href="/">Park website</a>
        <a className="gp-call" href={PHONE_TEL} aria-label={`Call the office at ${PHONE_DISPLAY}`}>
          <IconPhone />
          <span>{PHONE_DISPLAY}</span>
        </a>
      </header>

      <nav className="gp-rail" aria-label="Guest portal">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={tab === id ? 'is-on' : undefined}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => go(id)}
          >
            <Icon />
            {label}
          </button>
        ))}
        <a className="gp-rail-site" href="/">Main website</a>
      </nav>

      <div className="gp-main">
        <div className="gp-install-entry">
          <InstallBanner />
        </div>
        {staff && (
          <div className="gp-staff-bar" role="status">
            <span>Staff mode ·</span>
            <button
              type="button"
              onClick={() => {
                setStaff(null);
                void signOutStaffSession();
              }}
            >
              Sign out
            </button>
          </div>
        )}
        <nav className="gp-pills" aria-label="Guest portal">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={tab === id ? 'is-on' : undefined}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => go(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <main id="guest-main" className="gp-content" tabIndex={-1}>
          {tab === 'home' && <HomeTab onTab={go} staffToken={staff?.token ?? null} />}
          {tab === 'explore' && <ExploreTab />}
          {tab === 'policies' && <PoliciesTab />}
          {tab === 'requests' && <RequestsTab />}
          {tab === 'feedback' && <FeedbackTab />}
          {!staff && (
            <p className="gp-staff-link-wrap">
              <button type="button" className="gp-staff-link" onClick={() => setStaffSheetOpen(true)}>
                Staff sign in
              </button>
            </p>
          )}
        </main>
      </div>

      <StaffSignInSheet
        open={staffSheetOpen}
        onClose={() => setStaffSheetOpen(false)}
        onSignedIn={(token) => {
          setStaff({ token, source: 'admin' });
          setStaffSheetOpen(false);
        }}
      />

      <nav className="gp-tabbar" aria-label="Guest portal">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={tab === id ? 'is-on' : undefined}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => go(id)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
