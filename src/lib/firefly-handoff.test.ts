import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('Firefly handoff overlay', () => {
  const src = read('src/components/FireflyHandoff.astro');

  it('keeps the branded splash copy and a visible escape link', () => {
    assert.match(src, /Continuing to Firefly Reservations/);
    assert.match(src, /Back to Guest Portal/);
    assert.match(src, /Back to Park Site/);
    assert.match(src, /crr-firefly-handoff-back/);
  });

  it('does not hijack Guest Portal, PWA, or new-tab Firefly links', () => {
    assert.match(src, /shouldSkipOverlay/);
    assert.match(src, /opensOutsideThisWindow/);
    assert.match(src, /isGuestPath/);
    assert.match(src, /isStandaloneDisplay/);
    assert.match(src, /display-mode: standalone/);
    assert.match(src, /target="_blank"|opensOutsideThisWindow/);
  });

  it('dismisses the splash when the guest returns from Firefly', () => {
    assert.match(src, /pageshow/);
    assert.match(src, /event\.persisted|ev\.persisted/);
    assert.match(src, /back_forward/);
    assert.match(src, /visibilitychange/);
    assert.match(src, /visibilityState === 'visible'/);
    assert.match(src, /hideOverlay/);
  });

  it('reads the decorated href at navigation time for the GTM linker', () => {
    assert.match(src, /window\.location\.href = link\.href/);
    assert.match(src, /_gl/);
    assert.match(read('src/components/ConversionTracker.astro'), /fireflyreservations\.com/);
    assert.match(read('src/components/GoogleTagManager.astro'), /GTM-P6VT2RXS/);
  });

  it('is mounted on both the marketing site and the Guest Portal shell', () => {
    assert.match(read('src/layouts/Base.astro'), /FireflyHandoff/);
    assert.match(read('src/layouts/GuestBase.astro'), /FireflyHandoff/);
  });
});
