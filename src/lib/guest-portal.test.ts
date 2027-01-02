import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  clientIp,
  createRateLimiter,
  formatFeedbackEmail,
  formatRequestEmail,
  formRecord,
  HONEYPOT_FIELD,
  isHoneypotFilled,
  isMissingRelationError,
  isReferenceId,
  looksLikeEmail,
  makeReferenceId,
  parseGuestFeedback,
  parseGuestRequest,
  replyToFromContact,
  safePhotoFilename,
  validateGuestPhoto,
} from './guest-portal.ts';
import { FULL_ADDRESS, GOOGLE_REVIEWS_URL, STREET_ADDRESS } from './park-facts.ts';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('parseGuestRequest', () => {
  it('accepts a complete request and maps labels', () => {
    const parsed = parseGuestRequest({
      category: 'utilities',
      urgency: 'today',
      siteNumber: 'A12',
      guestName: 'Jane Doe',
      contact: 'jane@example.com',
      description: 'No power at the pedestal this afternoon.',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.honeypot, false);
    assert.equal(parsed.value.categoryLabel, 'Power / Water / Sewer');
    assert.equal(parsed.value.urgencyLabel, 'Today');
    assert.equal(parsed.value.siteNumber, 'A12');
  });

  it('rejects missing category, urgency, and short descriptions', () => {
    assert.equal(parseGuestRequest({ urgency: 'routine', description: 'Outlet is dead now.' }).ok, false);
    assert.equal(parseGuestRequest({ category: 'wifi', description: 'Outlet is dead now.' }).ok, false);
    assert.equal(parseGuestRequest({ category: 'wifi', urgency: 'routine', description: 'hi' }).ok, false);
  });

  it('flags the honeypot without failing validation', () => {
    const parsed = parseGuestRequest({
      category: 'other',
      urgency: 'routine',
      description: 'Something needs a look when you have time.',
      [HONEYPOT_FIELD]: 'http://spam.example',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.honeypot, true);
  });
});

describe('parseGuestFeedback', () => {
  it('accepts a compliment with optional contact', () => {
    const parsed = parseGuestFeedback({
      topic: 'compliment',
      message: 'The bathhouse was spotless this morning. Thank you.',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.value.topicLabel, 'Compliment');
    assert.equal(parsed.value.guestName, '');
  });

  it('rejects unknown topics and short messages', () => {
    assert.equal(parseGuestFeedback({ topic: 'stars', message: 'Great stay overall.' }).ok, false);
    assert.equal(parseGuestFeedback({ topic: 'question', message: 'Hi' }).ok, false);
  });
});

describe('photo, email, and reference helpers', () => {
  it('enforces 5 MB image-only photos', () => {
    assert.equal(validateGuestPhoto(null), null);
    assert.equal(
      validateGuestPhoto({ name: 'note.pdf', type: 'application/pdf', size: 100 })?.status,
      415,
    );
    assert.equal(
      validateGuestPhoto({ name: 'site.jpg', type: 'image/jpeg', size: 5 * 1024 * 1024 + 1 })?.status,
      413,
    );
    assert.equal(validateGuestPhoto({ name: 'site.jpg', type: 'image/jpeg', size: 2048 }), null);
  });

  it('sanitizes photo filenames and keeps a real extension', () => {
    assert.equal(safePhotoFilename('My Photo!.JPG', 'image/jpeg'), 'My_Photo_.JPG');
    assert.equal(safePhotoFilename('shot', 'image/png'), 'shot.png');
  });

  it('sets Reply-To only for email-shaped contact values', () => {
    assert.equal(looksLikeEmail('guest@park.com'), true);
    assert.equal(looksLikeEmail('541-923-1441'), false);
    assert.equal(replyToFromContact('guest@park.com'), 'guest@park.com');
    assert.equal(replyToFromContact('541-923-1441'), undefined);
  });

  it('formats request and feedback emails with the reference id', () => {
    const req = parseGuestRequest({
      category: 'wifi',
      urgency: 'urgent',
      siteNumber: 'T3',
      guestName: 'Pat',
      contact: 'pat@example.com',
      description: 'Wi-Fi dropped around the bathhouse.',
    });
    assert.equal(req.ok, true);
    if (!req.ok) return;
    const letter = formatRequestEmail(req.value, 'CRR-R-ABC123', true, new Date('2026-12-28T21:00:00Z'));
    assert.match(letter.subject, /URGENT/);
    assert.match(letter.subject, /CRR-R-ABC123/);
    assert.match(letter.text, /Wi-Fi dropped/);
    assert.match(letter.html, /Attached/);
    assert.equal(letter.html.includes('<script'), false);

    const fb = parseGuestFeedback({
      topic: 'concern',
      message: 'The dump station line was confusing after dark.',
    });
    assert.equal(fb.ok, true);
    if (!fb.ok) return;
    const note = formatFeedbackEmail(fb.value, 'CRR-F-DEF456', new Date('2026-12-28T21:00:00Z'));
    assert.match(note.subject, /Concern/);
    assert.match(note.text, /dump station/);
  });

  it('mints reference ids in CRR-R / CRR-F form', () => {
    const r = makeReferenceId('request');
    const f = makeReferenceId('feedback');
    assert.equal(isReferenceId(r, 'request'), true);
    assert.equal(isReferenceId(f, 'feedback'), true);
    assert.equal(isReferenceId(r, 'feedback'), false);
  });

  it('rate-limits a key after the configured max', () => {
    const limiter = createRateLimiter(60_000, 2);
    assert.equal(limiter.allow('ip-1', 1_000), true);
    assert.equal(limiter.allow('ip-1', 1_100), true);
    assert.equal(limiter.allow('ip-1', 1_200), false);
    assert.equal(limiter.allow('ip-1', 62_000), true);
  });

  it('treats missing-table PostgREST errors as a graceful skip', () => {
    assert.equal(isMissingRelationError({ code: 'PGRST205', message: 'Could not find the table' }), true);
    assert.equal(isMissingRelationError({ code: '42P01' }), true);
    assert.equal(isMissingRelationError({ code: '23505', message: 'duplicate' }), false);
  });

  it('reads string fields out of FormData and ignores files', () => {
    const form = new FormData();
    form.set('category', 'wifi');
    form.set('photo', new Blob(['x'], { type: 'image/jpeg' }), 'x.jpg');
    const rec = formRecord(form);
    assert.equal(rec.category, 'wifi');
    assert.equal('photo' in rec, false);
  });

  it('detects a filled honeypot', () => {
    assert.equal(isHoneypotFilled(''), false);
    assert.equal(isHoneypotFilled('   '), false);
    assert.equal(isHoneypotFilled('bot'), true);
  });
});

describe('guest portal review integrity and address', () => {
  it('keeps Hays Rd and the unfiltered Google reviews URL in park facts', () => {
    assert.equal(STREET_ADDRESS, '14875 Hays Rd');
    assert.match(FULL_ADDRESS, /14875 Hays Rd, Terrebonne, OR 97760/);
    assert.equal(FULL_ADDRESS.includes('SW Hays'), false);
    const facts = read('src/lib/park-facts.ts');
    assert.match(facts, /destination=14875\+Hays\+Rd/);
    assert.equal(facts.includes('SW+Hays'), false);
    assert.match(GOOGLE_REVIEWS_URL, /google\.com\/search\?q=crooked\+river\+ranch\+rv\+park/);
    assert.equal(GOOGLE_REVIEWS_URL.includes('Hays Lane'), false);
  });

  it('never asks for stars before the Google review link', () => {
    const files = [
      'src/components/react/guest/FeedbackTab.tsx',
      'src/components/react/guest/HomeTab.tsx',
      'src/components/react/guest/GuestApp.tsx',
      'src/lib/park-facts.ts',
    ];
    for (const rel of files) {
      const src = read(rel);
      assert.equal(/how many stars/i.test(src), false, rel);
      assert.equal(/star rating/i.test(src), false, rel);
      assert.equal(/Hays\s+Lane/.test(src), false, rel);
    }
    const feedback = read('src/components/react/guest/FeedbackTab.tsx');
    assert.match(feedback, /GOOGLE_REVIEWS_URL/);
    assert.match(feedback, /Leave a Google Review/);
    assert.match(feedback, /data-clarity-mask="true"/);
  });

  it('floats the Privacy Choices banner above the mobile tab bar', () => {
    const css = read('public/styles/guest.css');
    assert.match(css, /\.gp-tabbar\{[^}]*bottom:\s*0/);
    assert.match(
      css,
      /\.gp-body \.cookie-banner\{[^}]*bottom:\s*calc\(var\(--gp-tab-h\) \+ env\(safe-area-inset-bottom/,
    );
    assert.doesNotMatch(css, /\.gp-tabbar\{[^}]*bottom:\s*var\(--cookie-banner-h/);
    const global = read('public/styles/global.css');
    assert.match(global, /\.cookie-banner\{[^}]*bottom:\s*0/);
  });

  it('keeps the service worker from caching API or booking-confirmed', () => {
    const sw = read('public/sw.js');
    assert.match(sw, /\/api\//);
    assert.match(sw, /booking-confirmed/);
    assert.match(sw, /request\.mode === 'navigate'/);
    assert.match(sw, /PRECACHE/);
    assert.match(sw, /\/guest/);
    assert.match(sw, /firefly/);
    assert.match(sw, /pathname\.startsWith\('\/api\/'\)/);
  });

  it('scopes the guest PWA to /guest and keeps marketing pages off that manifest', () => {
    const manifest = JSON.parse(read('public/manifest.webmanifest')) as {
      name: string;
      short_name: string;
      start_url: string;
      scope: string;
      display: string;
      icons: Array<{ src: string; sizes: string; purpose?: string }>;
    };
    assert.equal(manifest.name, 'Crooked River Ranch RV Park');
    assert.equal(manifest.short_name, 'CRR RV Park');
    assert.equal(manifest.start_url, '/guest');
    assert.equal(manifest.scope, '/guest');
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.icons.some((icon) => icon.sizes === '192x192' && icon.purpose !== 'maskable'), true);
    assert.equal(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose !== 'maskable'), true);
    assert.equal(manifest.icons.some((icon) => icon.purpose === 'maskable'), true);

    const guestBase = read('src/layouts/GuestBase.astro');
    assert.match(guestBase, /rel="manifest" href="\/manifest\.webmanifest"/);
    assert.match(guestBase, /apple-touch-icon/);
    assert.match(guestBase, /apple-mobile-web-app-capable/);

    const headMeta = read('src/components/HeadMeta.astro');
    assert.equal(headMeta.includes('/manifest.webmanifest'), false);
    assert.match(headMeta, /rel="manifest" href="\/site\.webmanifest"/);

    const guestApp = read('src/components/react/guest/GuestApp.tsx');
    assert.match(guestApp, /register\('\/sw\.js', \{ scope: '\/guest' \}\)/);
    assert.match(guestApp, /How to install|InstallBanner/);

    const install = read('src/components/react/guest/InstallBanner.tsx');
    assert.match(install, /How to install/);
    assert.match(install, /Add to Home Screen/);
    assert.match(install, /Install app/);
    assert.match(install, /crookedriverranchrv.com\/guest/);
    assert.match(install, /isStandaloneDisplay/);
    assert.match(install, /aria-modal="true"/);
  });

  it('uses the Netlify client IP and ignores spoofable forwarded headers', () => {
    const spoofed = new Request('https://preview.example/api/guest/reservation-lookup', {
      headers: {
        'x-forwarded-for': '198.51.100.10',
        'x-real-ip': '198.51.100.11',
      },
    });
    assert.equal(clientIp(spoofed), 'unknown');
    const netlify = new Request('https://preview.example/api/guest/policies/sign', {
      headers: {
        'x-nf-client-connection-ip': '203.0.113.50',
        'x-forwarded-for': '198.51.100.10',
      },
    });
    assert.equal(clientIp(netlify), '203.0.113.50');
  });

  it('opens Guest Portal Firefly links outside the PWA shell', () => {
    const home = read('src/components/react/guest/HomeTab.tsx');
    assert.match(home, /FIREFLY_GUEST_PORTAL_URL/);
    assert.match(home, /FIREFLY_RESERVE_URL/);
    assert.match(home, /Manage your stay/);
    assert.match(home, /Book or extend on Firefly/);
    const stay = home.slice(home.indexOf('href={FIREFLY_GUEST_PORTAL_URL}'), home.indexOf('Manage your stay'));
    const book = home.slice(home.indexOf('href={FIREFLY_RESERVE_URL}'), home.indexOf('Book or extend on Firefly'));
    assert.match(stay, /target="_blank"/);
    assert.match(stay, /rel="noopener noreferrer"/);
    assert.match(book, /target="_blank"/);
    assert.match(book, /rel="noopener noreferrer"/);
  });

  it('puts Read and sign park rules on the reservation card and not again in Stay essentials', () => {
    const home = read('src/components/react/guest/HomeTab.tsx');
    const reservation = home.slice(home.indexOf('Reservation &amp; stay'), home.indexOf('Quick actions'));
    const essentials = home.slice(home.indexOf('Stay essentials'));
    assert.match(reservation, /Read &amp; sign park rules/);
    assert.match(reservation, /href="\/guest#policies"/);
    assert.match(reservation, /data-cta="guest_home_read_sign_rules"/);
    assert.match(reservation, /onTab\('policies'\)/);
    assert.equal(reservation.includes('IconExternal'), true);
    const rulesButton = reservation.slice(reservation.indexOf('guest_home_read_sign_rules'));
    assert.equal(rulesButton.includes('IconExternal'), false);
    assert.equal(essentials.includes('Read and sign park rules'), false);
    assert.match(essentials, /Office hours &amp; check-in/);
    assert.match(essentials, /Full park rules page/);
    assert.match(essentials, /Call the office/);
    assert.match(read('public/styles/guest.css'), /\.gp-card > \.gp-btn\{width:100%;\}/);
    assert.match(read('src/layouts/GuestBase.astro'), /const CSS_VERSION = 11/);
  });
});
