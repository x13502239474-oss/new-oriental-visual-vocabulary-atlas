#!/usr/bin/env node
// Render up to 16 typo SVGs into one contact sheet preview JPG for QA.
// Usage: node scripts/svg_preview.mjs <outName> <id1> <id2> ...
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [outName, ...ids] = process.argv.slice(2);
const root = process.cwd();
const cellW = 400, cellH = 300, cols = 4;
const rows = Math.ceil(ids.length / cols);
const tiles = [];
for (let i = 0; i < ids.length; i++) {
  const file = path.join(root, 'site', 'images', 'words', `${ids[i]}.svg`);
  if (!fs.existsSync(file)) { console.error('missing', file); continue; }
  const buf = await sharp(file, { density: 96 }).resize(cellW, cellH).png().toBuffer();
  tiles.push({ input: buf, left: (i % cols) * cellW, top: Math.floor(i / cols) * cellH });
}
const outDir = path.join(root, 'audit', 'previews');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `${outName}.jpg`);
await sharp({ create: { width: cols * cellW, height: rows * cellH, channels: 3, background: '#ffffff' } })
  .composite(tiles).jpeg({ quality: 88 }).toFile(out);
console.log('preview', out);
