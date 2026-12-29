/**
 * Browser beacons for Guest Portal aggregate metrics.
 * Sends `{ event }` only. Never attaches IDs, form fields, or URLs.
 */

import type { GuestMetricEvent } from './guest-metrics';

export type { GuestMetricEvent };

const INSTALLED_SEEN_KEY = 'crr_installed_seen';

declare global {
  interface Window {
    crrHasAnalyticsConsent?: () => boolean;
    CRR_CONSENT?: { analytics?: boolean };
    dataLayer?: unknown[];
  }
}

function analyticsConsentGranted(): boolean {
  try {
    if (typeof window.crrHasAnalyticsConsent === 'function') {
      return window.crrHasAnalyticsConsent();
    }
    return window.CRR_CONSENT?.analytics === true;
  } catch {
    return false;
  }
}

function pushDataLayer(event: GuestMetricEvent) {
  if (!analyticsConsentGranted()) return;
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event });
  } catch {
    /* never block the portal */
  }
}

export function trackGuestMetric(event: GuestMetricEvent): void {
  try {
    const payload = JSON.stringify({ event });
    const blob = new Blob([payload], { type: 'application/json' });
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon('/api/guest/metrics', blob);
    } else if (typeof fetch === 'function') {
      void fetch('/api/guest/metrics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {
        /* fire and forget */
      });
    }
    pushDataLayer(event);
  } catch {
    /* never block the portal */
  }
}

export function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  const media = window.matchMedia?.('(display-mode: standalone)')?.matches;
  const ios = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(media || ios);
}

export function markInstallSeen(): boolean {
  try {
    if (localStorage.getItem(INSTALLED_SEEN_KEY) === '1') return false;
    localStorage.setItem(INSTALLED_SEEN_KEY, '1');
    return true;
  } catch {
    return true;
  }
}

export function classifyGuestTap(href: string | null): GuestMetricEvent | null {
  if (!href) return null;
  if (href.startsWith('tel:')) return 'call_tap';
  try {
    const url = new URL(href, typeof window !== 'undefined' ? window.location.origin : 'https://crookedriverranchrv.com');
    const host = url.hostname.replace(/^www\./, '');
    if (
      host === 'maps.apple.com' ||
      ((host === 'maps.google.com' || host === 'google.com') && url.pathname.includes('/maps'))
    ) {
      return 'directions_tap';
    }
    if (host.endsWith('fireflyreservations.com')) return 'firefly_tap';
    if (
      (host === 'google.com' || host === 'maps.google.com') &&
      (url.searchParams.get('q') || '').toLowerCase().includes('crooked river ranch rv park')
    ) {
      return 'review_tap';
    }
  } catch {
    return null;
  }
  return null;
}
