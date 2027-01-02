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
    assert.match(home, /<h1 class="hero-hl">A Great Place to Hang Your Hat<\/h1>/);
    assert.equal(home.includes('hero-facts'), false);
    assert.equal(home.includes('hat-t'), false);
    assert.equal(home.includes('hat-on-t'), false);
    assert.equal(home.includes('18-hole golf course surrounding the RV park'), false);
    assert.equal(read('public/styles/global.css').includes('.hat-t'), false);
    assert.equal(read('public/styles/global.css').includes('.hat-word'), false);
    assert.equal(read('public/styles/global.css').includes('.hero-facts'), false);
    assert.equal(read('public/styles/global.css').includes('.hat-slot'), false);
    assert.equal(fs.existsSync(path.join(root, 'public/images/hat-on-t.svg')), false);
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
    assert.match(home, /class="btn-p" href=\{FIREFLY_RESERVE_URL\} data-cta="home_reviews_ready_to_book">Book on Firefly/);
    assert.match(home, /class="btn-g" href="\/park-policies" data-cta="home_reviews_ready_to_policies">Read &amp; Sign Park Policies/);
    assert.equal(home.includes('fb-rules'), false);
    assert.match(read('src/components/Footer.astro'), /!isHome && <a href="\/park-policies" class="fb-rules">/);
    assert.match(read('src/components/Footer.astro'), /href="\/park-policies">Park Rules<\/a>/);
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
    assert.equal(fs.existsSync(path.join(root, 'src/pages/golf-stays.astro')), false);
    assert.equal(fs.existsSync(path.join(root, 'src/pages/book-now.astro')), false);
    assert.match(read('src/lib/site.ts'), /'book-now'/);
    assert.match(read('src/lib/site.ts'), /'golf-stays'/);
    assert.match(read('src/lib/seo-copy.ts'), /Golf RV Stays in Terrebonne, Oregon/);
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
