#!/usr/bin/env node
/**
 * Slice 4x4 MiniMax contact sheets into 4:3 word images.
 * Usage: node scripts/slice_sheets.mjs data/pilot-sheets.json
 *
 * Geometry: every sheet is 4096x3072 -> 4x4 cells of 1024x768.
 * We inset 10px to remove white gutters, then centre-crop to exact 4:3 and
 * write 800x600 WebP files to site/images/words/<wordId>.webp.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const manifestPath = process.argv[2];
if (!manifestPath) {
  console.error('Usage: node scripts/slice_sheets.mjs <manifest.json>');
  process.exit(1);
}
const root = process.cwd();
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const outDir = path.join(root, 'site', 'images', 'words');
fs.mkdirSync(outDir, { recursive: true });

let done = 0;
for (const sheet of manifest) {
  const src = path.join(root, sheet.sheet);
  if (!fs.existsSync(src)) {
    console.error('Missing sheet:', src);
    process.exitCode = 1;
    continue;
  }
  const meta = await sharp(src).metadata();
  if (meta.width !== 4096 || meta.height !== 3072) {
    console.warn(`Unexpected sheet size ${meta.width}x${meta.height}: ${sheet.sheet}`);
  }
  const cw = meta.width / 4;
  const ch = meta.height / 4;
  for (let i = 0; i < sheet.words.length; i++) {
    const id = sheet.words[i];
    const row = Math.floor(i / 4);
    const col = i % 4;
    const inset = 10;
    const x = Math.round(col * cw) + inset;
    const y = Math.round(row * ch) + inset;
    const w = Math.round(cw) - inset * 2;
    const h = Math.round(ch) - inset * 2;
    // Centre-crop to exact 4:3 (h may be slightly short/long).
    const targetW = Math.round(h * 4 / 3);
    const cropW = Math.min(w, targetW);
    const cropH = Math.round(cropW * 3 / 4);
    const left = x + Math.round((w - cropW) / 2);
    const top = y + Math.round((h - cropH) / 2);
    await sharp(src)
      .extract({ left, top, width: cropW, height: cropH })
      .resize(800, 600, { fit: 'cover' })
      .webp({ quality: 82, effort: 4 })
      .toFile(path.join(outDir, `${id}.webp`));
    done++;
  }
  console.log(`sliced ${sheet.name}: ${sheet.words.length} tiles`);
}
console.log(`done: ${done} images -> site/images/words/`);
