// Makes the pictures and clips for browsers without a graphics chip, from the live carpets.
//   npx vite build --mode shots --outDir shots
//   node tools/record.mjs <address of that build> <folder> <ffmpeg> [names...]     (needs playwright-core and Chrome)
// It writes near-lossless masters. tools/encode.py turns them into public/stills and public/clips.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [, , url, out, ffmpeg, ...only] = process.argv;
const pages = ['hero', 'runner', 'fraud', 'spam', 'voice', 'projects', 'how', 'time', 'open'],
  secs = { hero: 1.2, runner: 1.95, fraud: 7.95, spam: 1.2, voice: 1.95, projects: 1.2, how: 1.95, time: 1.95, open: 1.95 };
const jobs = [['intro', 5.92, 'intro']];
pages.forEach((n, i) => {
  if (i) jobs.push(['down-' + n, secs[n], 'go', pages[i - 1], n]);
  if (i < 8) jobs.push(['up-' + n, secs[n], 'go', pages[i + 1], n]);
});
for (const n of ['hero', 'fraud', 'spam', 'voice']) jobs.push(['in-' + n, 1.17, 'near', n, 0], ['out-' + n, 1.17, 'near', n, 1]);
jobs.push(['fraud-show', 6, 'fraud', '', 1], ['fraud-hide', 1.72, 'fraud', '', 0]);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1600, height: 800 } });
p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.goto(url);
await p.waitForFunction(() => window.__s?.().am.length > 1 && window.__s().intro === 1);
await p.waitForTimeout(500);
const shots = async (list) => {
  for (const [name, n, o] of list) {
    const d = await p.evaluate(([n, o]) => window.__shot(n, o), [n, o]);
    writeFileSync(`${out}/${name}.png`, Buffer.from(d.split(',')[1], 'base64'));
  }
  console.log(list.length, 'stills');
};
const LEAN = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
if (!only.length || only.includes('stills')) {
  const flat = pages.filter((n) => n !== 'projects');
  await shots([
    ...flat.map((n) => [n, n]),
    ...['hero', 'fraud', 'spam', 'voice'].map((n) => [n + '-near', n, { near: 1 }]),
    ['fraud-plain', 'fraud', { plain: 1 }],
    ...Array.from({ length: 8 }, (_, sel) => ['projects-' + sel, 'projects', { sel }]),
    // the wool brushed left, right, up and down
    ...flat.flatMap((n) => LEAN.map((lean, i) => [`${n}-lean${i}`, n, { lean }])),
  ]);
}
// all eight projects unrolling, step by step
if (!only.length || only.includes('rolls')) {
  writeFileSync(`${out}/lanes.json`, JSON.stringify(await p.evaluate(() => window.__lanes())));
  await shots(Array.from({ length: 48 }, (_, i) => ['roll-' + String(i).padStart(2, '0'), 'projects', { all: i / 47 }]));
}
for (const [name, t, ...a] of jobs) {
  if (only.length && !only.includes(name)) continue;
  const t0 = Date.now(),
    n = Math.round(t * 60) + 1;
  const f = spawn(
    ffmpeg,
    `-y -loglevel error -f image2pipe -c:v mjpeg -r 60 -i - -c:v libx264 -preset veryfast -crf 6 -pix_fmt yuv420p ${out}/${name}.mkv`.split(
      ' ',
    ),
    {
      stdio: ['pipe', 'inherit', 'inherit'],
    },
  );
  await p.evaluate((a) => window.__begin(...a), a);
  for (let i = 0; i < n; i++) {
    const d = await p.evaluate(() => window.__next(1 / 60, 2400, 1600));
    if (!f.stdin.write(Buffer.from(d.split(',')[1], 'base64'))) await new Promise((r) => f.stdin.once('drain', r));
  }
  f.stdin.end();
  await new Promise((r) => f.on('close', r));
  console.log(name, n, 'pictures,', Math.round((Date.now() - t0) / n), 'ms each');
}
await b.close();
