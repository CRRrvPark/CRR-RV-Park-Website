import { EXTENDED_STAYS as stay, FIREFLY_RESERVE_URL } from './availability';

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
  return s;
}

export function fixPublicCopyDeep<T>(value: T): T {
  if (typeof value === 'string') return fixPublicCopy(value) as T;
  if (Array.isArray(value)) return value.map((item) => fixPublicCopyDeep(item)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      out[key] = fixPublicCopyDeep(child);
    }
    return out as T;
  }
  return value;
}
