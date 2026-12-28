import { useCallback, useEffect, useState } from 'react';
import { LOGO_LIGHT_PATH, PARK_NAME, PHONE_DISPLAY, PHONE_TEL } from '@lib/park-facts';
import { ExploreTab } from './ExploreTab';
import { FeedbackTab } from './FeedbackTab';
import { HomeTab } from './HomeTab';
import { RequestsTab } from './RequestsTab';
import { IconCompass, IconHome, IconMessage, IconPhone, IconWrench } from './icons';

export type GuestTab = 'home' | 'explore' | 'requests' | 'feedback';

const TABS: { id: GuestTab; label: string; icon: typeof IconHome }[] = [
  { id: 'home', label: 'Home', icon: IconHome },
  { id: 'explore', label: 'Explore', icon: IconCompass },
  { id: 'requests', label: 'Requests', icon: IconWrench },
  { id: 'feedback', label: 'Feedback', icon: IconMessage },
];

function parseTab(raw: string | null | undefined): GuestTab {
  const value = (raw || '').replace(/^#/, '').toLowerCase();
  if (value === 'explore' || value === 'requests' || value === 'feedback') return value;
  return 'home';
}

function tabFromLocation(): GuestTab {
  if (typeof window === 'undefined') return 'home';
  const hash = parseTab(window.location.hash);
  if (hash !== 'home') return hash;
  return parseTab(new URLSearchParams(window.location.search).get('tab'));
}

export function GuestApp() {
  const [tab, setTab] = useState<GuestTab>('home');

  useEffect(() => {
    setTab(tabFromLocation());
    const onHash = () => setTab(tabFromLocation());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      /* installability still works on later visits */
    });
  }, []);

  const go = useCallback((next: GuestTab) => {
    setTab(next);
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
          {tab === 'home' && <HomeTab onTab={go} />}
          {tab === 'explore' && <ExploreTab />}
          {tab === 'requests' && <RequestsTab />}
          {tab === 'feedback' && <FeedbackTab />}
        </main>
      </div>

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
