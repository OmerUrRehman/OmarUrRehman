// Makes public/stills from the live carpets, for browsers without a graphics chip.
//   npx vite build --mode shots --outDir shots
//   node tools/stills.mjs <address of that build> <empty folder>      (needs playwright-core and Chrome)
// It writes PNG files. Convert them to WebP and put them in public/stills.
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
const [, , url, out] = process.argv;
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1600, height: 800 } });
await p.goto(url);
await p.waitForFunction(() => window.__s?.().am.length > 1 && window.__s().intro === 1);
await p.waitForTimeout(2500);
const list = [
  ['hero'],
  ['runner'],
  ['fraud'],
  ['spam'],
  ['voice'],
  ['how'],
  ['time'],
  ['open'],
  ...['hero', 'fraud', 'spam', 'voice'].map((n) => [n, { near: 1 }, '-near']),
  ['fraud', { plain: 1 }, '-plain'],
  ...Array.from({ length: 8 }, (_, sel) => ['projects', { sel }, '-' + sel]),
];
for (const [n, o = {}, end = ''] of list)
  writeFileSync(`${out}/${n + end}.png`, Buffer.from((await p.evaluate(([n, o]) => window.__shot(n, o), [n, o])).split(',')[1], 'base64'));
await b.close();
