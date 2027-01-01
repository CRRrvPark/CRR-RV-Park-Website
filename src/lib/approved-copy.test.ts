import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('approved January 2027 website copy', () => {
  it('ships the homepage hero, golf section, reviews line, and FAQ link', () => {
    const home = read('src/pages/index.astro');
    assert.match(home, /A Great Place to Hang Your <span class="hat-word">Ha<span class="hat-t">t<img src="\/images\/hat-on-t\.svg" alt="" aria-hidden="true" width="120" height="66"><\/span><\/span><\/h1>/);
    assert.equal(home.includes('hero-facts'), false);
    assert.equal(home.includes('18-hole golf course surrounding the RV park'), false);
    assert.match(read('public/styles/global.css'), /\.hat-t\{position:relative;display:inline-block;overflow:visible;\}/);
    assert.match(read('public/styles/global.css'), /\.hat-t img\{position:absolute;width:1\.1em;height:auto;max-width:none;left:-.436em;top:-.053em;transform:rotate\(30deg\);transform-origin:50% 71%;/);
    assert.match(read('public/styles/global.css'), /\.home-hero\.page-hero,\n\.home-hero\.page-hero\.full\{overflow:visible;\}/);
    assert.match(read('public/styles/global.css'), /\.hat-word\{white-space:nowrap;overflow:visible;\}/);
    assert.match(read('public/styles/global.css'), /\.home-hero h1\.hero-hl\{[^}]*overflow:visible;\}/);
    assert.equal(read('public/styles/global.css').includes('.hero-facts'), false);
    assert.equal(read('public/styles/global.css').includes('.hat-slot'), false);
    assert.match(read('public/images/hat-on-t.svg'), /viewBox="0 0 120 66"/);
    assert.match(home, /Crooked River Ranch RV Park · Terrebonne, Oregon/);
    assert.match(home, /Come for a round of golf/);
    assert.match(home, /Walk to the first tee\./);
    assert.match(home, /Guest discounts:<\/strong> \$10 off 18 holes · \$5 off 9 holes, including for monthly guests\./);
    assert.equal(home.includes('The course is independently managed'), false);
    assert.equal(home.includes("Nightly rates don't include tax"), false);
    assert.equal(home.includes('Pull-through sites take RVs up to 65 feet'), false);
    assert.match(read('src/components/DiscountDeadline.astro'), /Things to know/);
    assert.match(read('src/components/HomeBentoCard.astro'), /image\?: string/);
    assert.match(home, /bathhouse-card-800\.webp 800w, \/images\/bathhouse-card-1600\.webp 1600w/);
    assert.match(home, /camp-store-card-800\.webp 800w, \/images\/camp-store-card-1600\.webp 1600w/);
    assert.match(home, /title="Tennis & pickleball"/);
    assert.match(home, /One court lined for both, with equipment to rent\./);
    assert.equal(home.includes('Courts for both sports'), false);
    assert.equal(home.includes('tennis-pickleball'), false);
    assert.match(read('src/components/CampStore.astro'), /data-image-slot="camp-store"/);
    assert.match(read('src/components/CampStore.astro'), /camp-store-amenities-800\.webp/);
    assert.match(read('src/components/sections/PuckRenderer.astro'), /golf-on-the-gorge-800\.webp 800w/);
    assert.match(read('src/components/sections/PuckRenderer.astro'), /twoColumnHeadingText\(p, twoColChromeZone\)/);
    assert.match(read('src/components/sections/PuckRenderer.astro'), /object-position:center 70%/);
    assert.equal(read('src/components/sections/PuckRenderer.astro').includes('height:1404px'), false);
    assert.match(home, /A multi-generational family tradition. First time here\? Make yourself at home./);
    assert.match(home, /href="\/faq"/);
    assert.equal(home.includes('ParkFaq'), false);
    assert.equal(home.includes('faqPageSchema'), false);
    assert.equal(home.includes('Pets welcome, 2 max'), false);
    assert.match(home, /href="\/trails"/);
    assert.equal(home.includes('crookedriverranch.com/activities-and-attractions'), false);
  });

  it('uses the confirmed busy-season hours and leaves no Matt placeholders', () => {
    const files = [
      'src/lib/park-facts.ts',
      'src/components/Footer.astro',
      'src/components/GazeboRental.astro',
      'src/lib/faq.ts',
      'src/pages/extended-stays.astro',
      'src/pages/park-policies.astro',
      'src/content/park-policies-page-source.astro',
      'src/lib/park-policies-published.ts',
      'public/llms.txt',
      'src/pages/book-now.astro',
      'src/pages/faq.astro',
      'src/pages/index.astro',
    ];
    for (const file of files) {
      const text = read(file);
      assert.equal(text.includes('[Matt to'), false, file);
      assert.equal(text.includes('Monday–Friday, 9:00 AM – 3:00 PM'), false, file);
    }
    assert.match(read('src/lib/park-facts.ts'), /May 1 – Oct 1/);
    assert.match(read('src/components/Footer.astro'), /href="\/faq"/);
  });

  it('updates golf-stays booking copy and keeps the Firefly button', () => {
    const page = read('src/pages/golf-stays.astro');
    assert.match(page, /Book a site/);
    assert.match(page, /Book your site today. Call the pro shop for tee times./);
    assert.match(page, /Book on Firefly/);
    assert.equal(page.includes('reserve your tee times'), false);
    assert.equal(page.includes('200 feet'), false);
    assert.match(read('src/lib/area-guide.ts'), /-foot gain/);
    assert.equal(read('src/lib/area-guide.ts').includes('ft gain'), false);
  });

  it('adds /faq to the sitemap and points llms.txt at it', () => {
    assert.match(read('public/sitemap.xml'), /https:\/\/crookedriverranchrv.com\/faq/);
    assert.match(read('public/llms.txt'), /https:\/\/crookedriverranchrv.com\/faq/);
    assert.equal(read('public/llms.txt').includes('/#faq'), false);
  });

  it('keeps the FAQ hero image prioritized and the dark-band text light', () => {
    const faq = read('src/pages/faq.astro');
    assert.match(faq, /heroImagePreload="\/images\/canyon_day\.webp"/);
    assert.match(faq, /canyon_day-mobile\.webp/);
    assert.match(faq, /fetchpriority="high"/);
    assert.equal(faq.includes('loading="lazy"'), false);
    const css = read('public/styles/global.css');
    assert.match(css, /\.book-band \.rates-foot\{color:rgba\(255,255,255,\.86\);\}/);
    assert.match(css, /\.hero-sub a\{color:#F0C9A0;/);
  });
});
