#!/usr/bin/env node
/** Make small review previews of contact sheets: node scripts/sheet_preview.mjs sheet-004 sheet-005 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const outDir = path.join(root, 'audit', 'previews');
fs.mkdirSync(outDir, { recursive: true });
const W = Number(process.env.PREVIEW_W || 960);
for (const name of process.argv.slice(2)) {
  const src = path.join(root, 'generated', 'sheets', `${name}.jpg`);
  if (!fs.existsSync(src)) { console.error('missing', src); continue; }
  const meta = await sharp(src).metadata();
  const out = path.join(outDir, `${name}.jpg`);
  await sharp(src).resize({ width: W }).jpeg({ quality: 80 }).toFile(out);
  console.log(`${name}: ${meta.width}x${meta.height} -> ${out}`);
}
