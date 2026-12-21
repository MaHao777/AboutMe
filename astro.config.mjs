import { defineConfig } from 'astro/config';
import process from 'node:process';
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

function prepareSky({ dir }) {
  const root = fileURLToPath(dir);
  const [chunk] = globSync('_astro/sky.*.js', { cwd: root });
  if (!chunk) throw new Error('Missing sky module for preload');
  const href = '/' + chunk.replaceAll('\\', '/');
  const link = `<link rel="modulepreload" data-sky href="${href}">`;
  for (const file of globSync('**/*.html', { cwd: root })) {
    const path = join(root, file);
    const html = readFileSync(path, 'utf8');
    if (html.includes('class="sky"')) writeFileSync(path, html.replace('</head>', link + '</head>'));
  }

  // Group matching bytes of each RG float pair so gzip can compress them losslessly.
  const path = join(root, 'black-hole', 'deflection');
  const raw = readFileSync(path + '.dat');
  const lanes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) lanes[(i % 8) * (raw.length / 8) + (i >> 3)] = raw[i];
  writeFileSync(path + '.packed', gzipSync(lanes));
}

export default defineConfig({
  integrations: [{ name: 'prepare-sky', hooks: { 'astro:build:done': prepareSky } }],
  site: process.env.SITE_URL ?? 'https://example.com',
  devToolbar: { enabled: false },
});
