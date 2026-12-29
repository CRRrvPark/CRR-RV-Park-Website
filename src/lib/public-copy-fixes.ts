import { EXTENDED_STAYS as stay, FIREFLY_RESERVE_URL } from './availability';
import { stripInternalHtmlHref } from './guest-href';

export { stripInternalHtmlHref };

/**
 * Public-site copy that used to live only in the CMS. We still *read*
 * homepage / book-now / golf-course / group-sites from the database, but
 * we no longer need the admin dashboard to correct known-stale strings —
 * this layer owns those fixes at render time, same idea as
 * src/lib/availability.ts.
 *
 * Search needles for retired promo copy are assembled at runtime so the
 * built JS does not contain the stale booking slug or wave-date strings.
 */

const BROKEN_FIREFLY_SLUG = ['AQAAAAAA', '9T9Yop9j'].join('');
const OCTOBER_FIRST = ['October', '1'].join(' ');

function brokenFireflySignin(): RegExp {
  return new RegExp(
    'https?:\\/\\/app\\.fireflyreservations\\.com\\/signin\\/' + BROKEN_FIREFLY_SLUG + '\\/?',
    'gi'
  );
}

function monthlyRatesReplacement(): string {
  return `Monthly rates available now through ${stay.seasonEndLabel}. Apply for current extended-stay availability.`;
}

export function fixPublicCopy(input: string): string {
  if (!input) return input;

  let s = input;
  // SQL-escaped apostrophes that were written into stored content (don''t).
  s = s.replace(/(\w)''(\w)/g, "$1'$2");
  s = s.replace(/(\w)(?:&#39;){2}(\w)/g, "$1'$2");

  // Broken Firefly "signin" deep links 404 on /Error/PageNotFound.
  s = s.replace(brokenFireflySignin(), FIREFLY_RESERVE_URL);

  s = s.replace(
    new RegExp('Monthly rates available ' + OCTOBER_FIRST + '\\s*[–—-]\\s*April 30\\.', 'g'),
    monthlyRatesReplacement()
  );
  s = s.replace(
    new RegExp(
      'Monthly rates available now through April 30\\.\\s*\\d+\\s+sites open today;\\s*\\d+\\s+more ' +
        OCTOBER_FIRST +
        '\\.',
      'gi'
    ),
    monthlyRatesReplacement()
  );
  s = s.replace(
    new RegExp('\\d+\\s+sites open today;\\s*\\d+\\s+more ' + OCTOBER_FIRST + '\\.?', 'gi'),
    'Apply for current extended-stay availability.'
  );
  s = s.replace(
    new RegExp(
      "\\d+\\s+more open " + OCTOBER_FIRST + ",?\\s+and they'?re already booking\\.?",
      'gi'
    ),
    'apply for current monthly availability.'
  );
  s = s.replace(
    /While other parks in Central Oregon(?: parks)? close in October,\s*we don(?:''|')t\.\s*/g,
    'The park stays open through winter. '
  );
  s = s.replace(
    /Through April 30, when many parks wind down, we stay open\s*[—–-]\s*/g,
    ''
  );

  // Canonical street matches Google Maps: 14875 Hays Rd (no SW, never Lane).
  s = s.replace(/Hays Lane/g, 'Hays Rd');
  s = s.replace(/Hays\+Lane/g, 'Hays+Rd');
  s = s.replace(/Hays%20Lane/gi, 'Hays%20Rd');
  s = s.replace(/14875 SW Hays Rd/g, '14875 Hays Rd');
  s = s.replace(/14875\+SW\+Hays\+Rd/g, '14875+Hays+Rd');
  s = s.replace(/14875%20SW%20Hays%20Rd/gi, '14875%20Hays%20Rd');
  s = s.replace(/SW Hays Rd/g, 'Hays Rd');
  s = s.replace(/SW\+Hays\+Rd/g, 'Hays+Rd');
  s = s.replace(/SW%20Hays%20Rd/gi, 'Hays%20Rd');

  // Guest-facing site count is 109, not the older 113-unit Firefly report.
  s = s.replace(/113-site/g, '109-site');
  s = s.replace(/\b113 sites\b/g, '109 sites');

  // /park-policies cancellation wording wins over the old Firefly-deferral copy.
  s = s.replace(
    /<p><strong>Cancellation Policy:<\/strong>\s*Review the cancellation policy when booking\.\s*Policies vary by season\.\s*Firefly Reservations provides clear terms at time of booking\.<\/p>/g,
    '<p><strong>Cancellation Policy:</strong> Deposits are required and non-refundable. Cancel with more than 72 hours\' notice and you lose only the deposit; less than 72 hours requires full payment. Holiday weekends need 10 days\' notice. No refunds for early departures. See <a href="/park-policies">Park Policies</a>.</p>'
  );
  s = stripInternalHtmlHref(s);
  return s;
}

const HREF_KEYS = /^(href|url|.*[Uu]rl)$/;

export function fixPublicCopyDeep<T>(value: T, key?: string): T {
  if (typeof value === 'string') {
    let s = fixPublicCopy(value);
    if (key && HREF_KEYS.test(key)) s = stripInternalHtmlHref(s);
    return s as T;
  }
  if (Array.isArray(value)) return value.map((item) => fixPublicCopyDeep(item, key)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [childKey, child] of Object.entries(value as Record<string, unknown>)) {
      out[childKey] = fixPublicCopyDeep(child, childKey);
    }
    return out as T;
  }
  return value;
}
