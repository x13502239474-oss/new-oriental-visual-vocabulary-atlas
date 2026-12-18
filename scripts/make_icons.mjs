#!/usr/bin/env node
/** Generate PWA icons (192, 512, maskable 512, apple-touch 180) and favicon.svg. */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const out = path.join(process.cwd(), 'site', 'icons');
fs.mkdirSync(out, { recursive: true });

function svg(size, { maskable = false } = {}) {
  const pad = maskable ? size * 0.18 : 0;
  const s = size - pad * 2;
  const cx = size / 2;
  const v = `<g transform="translate(${pad} ${pad}) scale(${s / 512})">
    <rect x="1" y="1" width="510" height="510" fill="#0E2238"/>
    <rect x="34" y="34" width="444" height="444" fill="none" stroke="#D9ECE6" stroke-opacity=".38" stroke-width="3"/>
    <path d="M126 126 L256 388 L386 126" fill="none" stroke="#D9ECE6" stroke-width="42" stroke-linejoin="miter" stroke-linecap="square"/>
    <rect x="376" y="376" width="64" height="64" fill="#2E7D74"/>
    <path d="M64 64 H132" stroke="#2E7D74" stroke-width="8"/>
    <path d="M64 64 V132" stroke="#2E7D74" stroke-width="8"/>
  </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${maskable ? `<rect width="${size}" height="${size}" fill="#0E2238"/>` : ''}${v}</svg>`;
}

const jobs = [
  ['icon-192.png', 192, {}],
  ['icon-512.png', 512, {}],
  ['icon-maskable-512.png', 512, { maskable: true }],
  ['apple-touch-icon.png', 180, {}],
];
for (const [name, size, opts] of jobs) {
  await sharp(Buffer.from(svg(size, opts))).png().toFile(path.join(out, name));
  console.log('wrote', name);
}
fs.writeFileSync(path.join(out, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#0E2238"/>
  <rect x="34" y="34" width="444" height="444" fill="none" stroke="#D9ECE6" stroke-opacity=".38" stroke-width="3"/>
  <path d="M126 126 L256 388 L386 126" fill="none" stroke="#D9ECE6" stroke-width="42" stroke-linejoin="miter" stroke-linecap="square"/>
  <rect x="376" y="376" width="64" height="64" fill="#2E7D74"/>
</svg>`);
console.log('wrote favicon.svg');
