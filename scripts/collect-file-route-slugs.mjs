/**
 * Walk src/pages and return top-level guest file-route slugs.
 * Used at Vite config time so guest pages never import.meta.glob() the
 * .astro tree (that pulled Monaco/Puck/park-map CSS onto every route).
 */
import fs from 'node:fs';
import path from 'node:path';

export function slugsFromPageFiles(relPaths) {
  const slugs = new Set();
  for (const rel of relPaths) {
    const normalized = rel.replace(/\\/g, '/').replace(/^\.?\//, '').replace(/\.astro$/, '');
    const underPages = normalized.replace(/^.*\/pages\//, '');
    if (underPages.startsWith('admin/') || underPages.startsWith('api/')) continue;
    if (underPages === '[slug]' || underPages.startsWith('[slug]/')) continue;
    const top = underPages.split('/')[0];
    if (!top || top.startsWith('[')) continue;
    slugs.add(top);
  }
  return [...slugs].sort();
}

export function collectFileRouteSlugs(pagesDir) {
  const relPaths = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.name.endsWith('.astro')) {
        relPaths.push(path.relative(pagesDir, full));
      }
    }
  }
  walk(pagesDir);
  return slugsFromPageFiles(relPaths);
}
