import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectFileRouteSlugs, slugsFromPageFiles } from '../../scripts/collect-file-route-slugs.mjs';
import { stripInternalHtmlHref } from './guest-href.ts';

const pagesDir = path.resolve(fileURLToPath(new URL('../pages', import.meta.url)));

describe('file-route slugs', () => {
  it('derives trails and things-to-do from the pages tree without globbing .astro modules', () => {
    const slugs = collectFileRouteSlugs(pagesDir);
    assert.ok(slugs.includes('trails'), slugs.join(','));
    assert.ok(slugs.includes('things-to-do'), slugs.join(','));
    assert.ok(slugs.includes('booking-confirmed'), slugs.join(','));
    assert.ok(slugs.includes('park-map'), slugs.join(','));
    assert.ok(slugs.includes('guest'), slugs.join(','));
    assert.ok(slugs.includes('faq'), slugs.join(','));
    assert.ok(slugs.includes('park-policies'), slugs.join(','));
    assert.equal(slugs.includes('book-now'), false, slugs.join(','));
    assert.equal(slugs.includes('golf-stays'), false, slugs.join(','));
    assert.equal(slugs.includes('[slug]'), false);
    assert.equal(slugs.includes('admin'), false);
    assert.equal(slugs.includes('api'), false);
  });

  it('skips admin, api, and the CMS catch-all', () => {
    const slugs = slugsFromPageFiles([
      'index.astro',
      '[slug].astro',
      'admin/builder/[slug].astro',
      'api/pages/index.astro',
      'trails/index.astro',
      'things-to-do/[slug].astro',
    ]);
    assert.deepEqual(slugs, ['index', 'things-to-do', 'trails']);
  });

  it('sees every guest .astro currently in src/pages', () => {
    assert.ok(fs.existsSync(path.join(pagesDir, 'trails', 'index.astro')));
    assert.ok(fs.existsSync(path.join(pagesDir, 'things-to-do', 'index.astro')));
    assert.ok(fs.existsSync(path.join(pagesDir, 'guest.astro')));
  });
});

describe('stripInternalHtmlHref', () => {
  it('turns leftover CMS .html card links into extensionless URLs and keeps hashes', () => {
    assert.equal(stripInternalHtmlHref('/area-guide.html#bend'), '/area-guide#bend');
    assert.equal(stripInternalHtmlHref('/area-guide.html#smith-rock'), '/area-guide#smith-rock');
    assert.equal(stripInternalHtmlHref('/golf-course.html'), '/golf-course');
    assert.equal(stripInternalHtmlHref('/__forms.html'), '/__forms.html');
  });
});
