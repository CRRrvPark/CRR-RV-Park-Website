#!/usr/bin/env node
/**
 * Generate Guest Portal PWA icons from the official light park logo
 * on the forest-green brand field (#1F352E).
 */
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const logoPath = path.join(root, 'public/brand/crr-logo-light.png');
const forest = { r: 31, g: 53, b: 46, alpha: 1 };

async function writeIcon(size, outRel, logoRatio = 0.72) {
  const logo = await sharp(logoPath)
    .resize(Math.round(size * logoRatio), Math.round(size * logoRatio), {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 4, background: forest },
  })
    .composite([{ input: logo, gravity: 'center' }])
    .png()
    .toFile(path.join(root, outRel));
  console.log(`wrote ${outRel} (${size}x${size})`);
}

await writeIcon(192, 'public/brand/pwa-192.png', 0.72);
await writeIcon(512, 'public/brand/pwa-512.png', 0.62);
await writeIcon(180, 'public/brand/pwa-180.png', 0.72);
