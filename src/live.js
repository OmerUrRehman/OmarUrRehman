import { mk, vp } from './rug.js';
import { pictures, WIDEN, SHAPE } from './pictures.js';
import { stations, shape, rugsOf, boxesOf, arc, fold, PX } from './scenes.js';
import { paint } from './nap.js';
const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)],
  root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  ss = (x) => {
    x = clamp(x);
    return x * x * x * (x * (x * 6 - 15) + 10);
  },
  mix = (a, b, t) => a + (b - a) * t,
  mixv = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
const chase = (a, b, dt, k) => (Math.abs(b - a) < 0.0008 ? b : a + (b - a) * (1 - Math.exp(-dt * k)));

// ---- the eight projects --------------------------------------------------
const SITE = 'https://credit-card-fraud-detection-website.vercel.app/',
  GH = 'https://github.com/OmerUrRehman/';
const P = [
  [
    'Credit card fraud detection',
    'Final-year research, team of four',
    'A study that compares seven models on 284,807 real card payments.',
    'Scores a payment and flags the ones that look like fraud, without stopping normal customers.',
    'The hard part',
    'Fraud is rare, so a model can look accurate and still miss most of it.',
    ['See this project', '#fraud'],
  ],
  [
    'Spam filter',
    'Python, machine learning',
    'A model that decides if a message is spam.',
    'Reads a message, gives an answer and shows which words led to it.',
    'The hard part',
    'Catching spam without hiding real messages. It wrongly flagged 4 of 965 normal ones.',
    ['See this project', '#spam'],
  ],
  [
    'Urdu voice keyboard',
    'Android app, speech recognition',
    'An Android keyboard that types what you say in Urdu.',
    'Works offline, so no audio leaves the phone.',
    'The hard part',
    'Making the speech model small enough for a phone. It is now 264 MB.',
    ['See this project', '#voice'],
  ],
  [
    'Fraud detection website',
    'Interactive website',
    'A website about our credit card fraud research.',
    'Lets you explore the payments and change how strict the model is.',
    'Why I made it',
    'To show what we did in the paper in a way anyone can follow.',
    ['Open the website', SITE],
  ],
  [
    'Momentum',
    'Android app',
    'A goal tracker for long projects.',
    'Has daily check-ins, progress photos and reminders. It stays quiet once you have logged the day.',
    'Why I made it',
    'To keep myself motivated while working on a long project.',
    ['Get the app', GH + 'APK'],
  ],
  [
    'CarTrack',
    'Android app',
    'A logbook for my cars.',
    'Keeps services, fuel and maintenance in one place, shows mileage trends and exports the data.',
    'Why I made it',
    'To track what my cars cost, get oil change reminders and keep one log for everything.',
  ],
  [
    'SplitApp',
    'Web app, built on open-source ShareTab',
    'A web app for sharing daily costs.',
    'Splits expenses with friends. I added friends, repeating bills, budgets and CSV import.',
    'Why I made it',
    'I wanted something like Splitwise, plus features it did not have.',
  ],
  [
    '3D PC game',
    'Unity and C#, in development',
    'A 3D game with its own physics.',
    'Builds parts of its worlds with code.',
    'The hard part',
    'Keeping it smooth. A typical frame took 3.5 ms in a 30-minute test on an RTX 3050 laptop.',
  ],
];
const SHORT = ['Card fraud', 'Spam filter', 'Urdu keyboard', 'Fraud website', 'Momentum', 'CarTrack', 'SplitApp', '3D PC game'];
let sel = 0;
const open = P.map((_, i) => (i ? 0 : 1));
$('#picks').innerHTML = SHORT.map((p, i) => `<button type="button" aria-pressed="${!i}"><span>${p}</span></button>`).join('');
$('#caught').innerHTML = Array.from({ length: 98 }, (_, i) => `<i${i < 82 ? '' : ' class="x"'}></i>`).join('');
const pick = (i) => {
  sel = clamp(i, 0, 7);
  const p = P[sel],
    l = p[6];
  $('#detail').innerHTML =
    `<h3>${p[0]}</h3><p class="k">${p[1]}</p><dl><div><dt>What it is</dt><dd>${p[2]}</dd></div><div><dt>What it does</dt><dd>${p[3]}</dd></div><div><dt>${p[4]}</dt><dd>${p[5]}</dd></div></dl>${l ? `<p class="btns"><a class="b" href="${l[1]}"${l[1][0] === '#' ? '' : ' target="_blank" rel="noopener"'}>${l[0]}</a></p>` : ''}`;
  $$('#picks button').forEach((b, k) => {
    b.setAttribute('aria-pressed', k === sel);
    if (k === sel && mode === 'tall') {
      const q = $('#picks');
      q.scrollTo({ left: b.offsetLeft - (q.clientWidth - b.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
    }
  });
  place();
  wake();
};

// ---- pages ---------------------------------------------------------------
const cv = $('#c'),
  secs = $$('section[data-s]'),
  names = secs.map((s) => s.dataset.s),
  ids = secs.map((s) => s.id),
  last = secs.length - 1;
// #work, #apps and #game are addresses from the previous version of this site
const pageOf = (h) => ids.indexOf({ work: 'projects', apps: 'projects', game: 'projects' }[h] || h);
let W = 1,
  H = 1,
  mode = 'wide',
  tall = false,
  k = 0.66, // size of the light picture used while things move
  R,
  T = {},
  amounts = {},
  idx = 0,
  prev = 0,
  from = null,
  tt = 1,
  dur = 1.2,
  cam = null,
  dirty = 2,
  then = 0,
  slow = 0,
  intro = calm ? 1 : 0,
  hint = calm ? 1 : 0,
  amt = 0,
  want = 0,
  clock = 0,
  px = null,
  zoom = 0,
  zoomTo = 0,
  ready = false,
  tile = 0, // how much of the sharp picture is done
  fade = 0,
  still = null, // what the sharp picture shows
  awake = 0,
  arrive = 0;
const rv = Object.fromEntries(names.map((n) => [n, 0]));
const wake = () => {
  dirty = 2;
};
$('#rail').innerHTML = secs
  .map((s, i) => `<button type="button" aria-label="${s.dataset.n}"><span>${s.dataset.n}</span></button>`)
  .join('');
const dots = $$('#rail button');
const mark = () => {
  secs.forEach((s, i) => s.classList.toggle('on', i === idx));
  dots.forEach((d, i) => (i === idx ? d.setAttribute('aria-current', 'page') : d.removeAttribute('aria-current')));
  root.classList.toggle('in', idx > 0);
  const here = idx === 1 ? '#skills' : idx > 1 && idx < 6 ? '#projects' : idx === 7 ? '#experience' : idx === 8 ? '#contact' : '';
  $$('nav a').forEach((a) => a.classList.toggle('here', a.getAttribute('href') === here));
};
function go(n) {
  n = clamp(n, 0, last);
  if (!R) return secs[n].scrollIntoView();
  if (intro < 1) return skip();
  if (n === idx) return;
  look(false);
  from = cam ? { cam: cam.cam, at: cam.at, up: cam.up, fov: cam.fov, spot: cam.spot, sun: cam.sun } : null;
  prev = idx;
  idx = n;
  tt = calm ? 1 : 0;
  dur = 1.2 + Math.min(0.7, 0.12 * (Math.abs(prev - n) - 1));
  arrive = 0;
  want = 0;
  tag(null);
  mark();
  for (const m of names) if (m !== names[prev] && m !== 'hero') rv[m] = 0;
  $$('.scrolls').forEach((e) => (e.scrollTop = 0));
  try {
    history.replaceState(null, '', n ? '#' + ids[n] : location.pathname + location.search);
  } catch {}
  wake();
}
const skip = () => {
  if (intro < 1) {
    intro = 1;
    R?.settle?.(true);
    $('#fall').replaceChildren();
    root.classList.add('ready');
    wake();
  }
};
dots.forEach(
  (d, i) =>
    (d.onclick = () => {
      skip();
      go(i);
    }),
);
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const i = pageOf(a.getAttribute('href').slice(1));
  if (i >= 0 && R) {
    e.preventDefault();
    skip();
    go(i);
  }
});
addEventListener('hashchange', () => {
  const i = pageOf(location.hash.slice(1));
  if (i >= 0) go(i);
});
document.addEventListener('focusin', (e) => {
  if (!R || !e.target.matches(':focus-visible')) return;
  const s = e.target.closest('section');
  if (s && secs.indexOf(s) !== idx) {
    skip();
    go(secs.indexOf(s));
  }
});

// one scroll, one page. A long flick or trackpad glide counts as a single scroll.
let seen = -1e9,
  env = 0,
  armed = true,
  sum = 0,
  went = -1e9;
const inner = (el, d) => {
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    if (!e.matches?.('.scrolls')) continue;
    if (d > 0 ? e.scrollTop + e.clientHeight < e.scrollHeight - 2 : e.scrollTop > 1) return true;
  }
  return false;
};
addEventListener(
  'wheel',
  (e) => {
    if (!R || e.ctrlKey) return;
    const u = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? H : 1,
      d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : 0) * u;
    if (!d) return;
    const now = e.timeStamp,
      a = Math.abs(d);
    // speed, not timing, tells a new push from the tail of the last one, even when the computer is busy
    const gap = now - seen,
      v = a / clamp(gap, 8, 100);
    seen = now;
    env *= Math.exp(-gap / 300);
    if (!armed && tt >= 0.8 && (gap > 400 || v > env * 1.3 + 0.5 || (a >= 50 && now - went > 2300))) {
      armed = true;
      sum = 0;
    }
    env = Math.max(env, v);
    if (intro < 1) {
      skip();
      armed = false;
      return;
    }
    if (inner(e.target, d)) {
      armed = false;
      went = now;
      return;
    }
    if (!armed || tt < 0.8) return;
    sum += d;
    if (Math.abs(sum) < 18) return;
    armed = false;
    sum = 0;
    went = now;
    go(idx + Math.sign(d));
  },
  { passive: true },
);
let sw = null;
addEventListener(
  'touchstart',
  (e) => {
    sw =
      e.touches.length === 1 && (visualViewport?.scale || 1) < 1.05
        ? { x: e.touches[0].clientX, y: e.touches[0].clientY, el: e.target }
        : null;
  },
  { passive: true },
);
addEventListener(
  'touchmove',
  (e) => {
    if (!sw || !R || e.touches.length > 1) return;
    const t = e.touches[0],
      dx = sw.x - t.clientX,
      dy = sw.y - t.clientY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 42) return;
    const s = sw;
    if (Math.abs(dy) > Math.abs(dx) * 1.15) {
      sw = null;
      if (s.el.closest('#picks') || inner(s.el, dy)) return;
      if (tt < 0.6) return;
      go(idx + Math.sign(dy));
    } else if (names[idx] === 'projects' && tall && !s.el.closest('#picks')) {
      sw = null;
      pick(sel + Math.sign(dx));
    }
  },
  { passive: true },
);
addEventListener('keydown', (e) => {
  if (!R || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('textarea,input')) return;
  const on = e.target.matches('button,a');
  const K = e.key;
  if (K === 'Escape') {
    if (zoomTo) look(false);
    return;
  }
  const n =
    K === 'ArrowDown' || K === 'PageDown' || (K === ' ' && !on && !e.shiftKey)
      ? idx + 1
      : K === 'ArrowUp' || K === 'PageUp' || (K === ' ' && !on)
        ? idx - 1
        : K === 'Home'
          ? 0
          : K === 'End'
            ? last
            : null;
  if (n !== null) {
    e.preventDefault();
    if (intro < 1) return skip();
    if (tt > 0.6) go(n);
  } else if (names[idx] === 'projects' && (K === 'ArrowRight' || K === 'ArrowLeft')) {
    e.preventDefault();
    pick(sel + (K === 'ArrowRight' ? 1 : -1));
  }
});

// ---- stage ---------------------------------------------------------------
const full = () => Math.min(devicePixelRatio || 1, Math.sqrt(2.6e6 / (W * H)), 2);
const S = (n) => shape(stations[n], tall, mode === 'short'),
  O = (n) => (tall ? [stations[n].at0[0] * 0.3, stations[n].at0[1] * 1.6] : stations[n].at0);
const size = () => {
  const w = innerWidth,
    h = innerHeight;
  if (document.activeElement?.matches('textarea') && w === W && h < H) return;
  W = w;
  H = h;
  tall = W / H < 0.95;
  mode = tall ? 'tall' : H < 560 ? 'short' : 'wide';
  for (const m of ['tall', 'short', 'wide']) root.classList.toggle(m, m === mode);
  root.classList.toggle('compact', tall && H < 760);
  root.classList.toggle('snug', mode === 'wide' && H < 730);
  root.classList.toggle('huge', mode === 'wide' && H >= 1000 && W >= 1700);
  R?.resize(Math.round(W * full()), Math.round(H * full()));
  still = null;
  fits();
  place();
  wake();
};
// text that cannot fit may scroll inside its page
const fits = () => {
  for (const e of $$('.col,.exp ol')) {
    if (mode !== 'wide' || H < 730 || e.matches('.col')) e.classList.toggle('scrolls', e.scrollHeight > e.clientHeight + 3);
    else e.classList.remove('scrolls');
  }
};
for (const e of $$('.col,.exp ol'))
  e.addEventListener('scroll', () => e.classList.toggle('end', e.scrollTop + e.clientHeight > e.scrollHeight - 6), { passive: true });
const fit = (f) => {
  const a = W / H,
    d = tall ? 0.5 : 1.6;
  return a >= d ? f : 2 * Math.atan(Math.tan(f / 2) * Math.pow(d / a, tall ? 0.9 : 0.85));
};
const spin = (r, x, y) => {
  const c = Math.cos(r.rot || 0),
    e = Math.sin(r.rot || 0);
  return [x * c - y * e, x * e + y * c];
};
// world position of a point on a carpet
const on = (n, u, v) => {
  const s = S(n),
    r = rugsOf(s, { open })[0],
    o = O(n),
    x = (u - 0.5) * r.size[0],
    y = (0.5 - v) * r.size[1],
    p = spin(r, x, y);
  return [p[0] + o[0], p[1] + o[1], fold(r, x, y) + r.pile * 0.8];
};
// room left for a carpet above or below the text, in pixels
let free = {};
const camOf = (n) => {
  const s = S(n),
    o = O(n);
  let c = [...s.cam],
    a = [...s.at],
    f = fit(s.fov);
  if (tall && free[n]) {
    f = s.fov;
    const [t, b] = free[n],
      [h, w] = { runner: [5.95, 1], projects: [2.42, 1], time: [2.95, 4.15] }[n],
      v = Math.max((h * H) / Math.max(90, b - t), (w * H) / (W - 24)),
      z = v / 2 / Math.tan(f / 2),
      y = (n === 'runner' ? 0 : n === 'projects' ? -0.02 : 0) - ((H - t - b) / 2 / H) * v;
    a = [0, y, 0];
    c = [0, y - z * 0.1, z];
    if (n === 'runner') {
      const w = (v * W) / H,
        x = w / 2 - 0.5 - w * 0.045;
      c[0] += x;
      a[0] += x;
    }
  }
  if (n === 'fraud' && tall) {
    a[1] += (W / H - 0.46) * 1.2;
    c[1] += (W / H - 0.46) * 1.2;
  }
  if (n === 'how' && tall && H < 760) {
    a[1] -= 0.5;
    c[1] -= 0.5;
  }
  if (n === 'projects' && tall) {
    const x = (px ??= -3.5 * PX);
    c[0] += x;
    a[0] += x;
  }
  const C = {
    cam: [c[0] + o[0], c[1] + o[1], c[2]],
    at: [a[0] + o[0], a[1] + o[1], a[2]],
    up: s.up,
    fov: f,
    spot: [s.spot[0] + o[0] + (n === 'projects' && tall ? a[0] : 0), s.spot[1] + o[1], s.spot[2], s.spot[3]],
    sun: s.sun,
  };
  if (zoom > 0 && s.near) {
    const t = ss(zoom),
      r = rugsOf(s)[0],
      [x, y, d] = s.near,
      z = fold(r, x, y) + 0.03,
      p = [x + o[0], y + o[1], z],
      K = tall ? 1.35 : 1;
    C.cam = mixv(C.cam, [p[0] - 0.1 * d, p[1] - 0.72 * d * K, z + 0.72 * d * K], t);
    C.at = mixv(C.at, p, t);
    C.up = mixv(C.up, [0, 1, 0], t);
    C.fov = mix(C.fov, 0.68, t);
    C.spot = mixv(C.spot, [p[0], p[1], 1.6, 2.4], t);
  }
  return C;
};
const view = (C) => ({ ...C, m: vp(C.cam, C.at, C.up, C.fov, W / H, 0, 0) });
const project = (x, y, z, c = cam) => {
  const m = c.m,
    w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [
    ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 * W + W / 2,
    H / 2 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5 * H,
  ];
};
// text sits exactly beside the carpets it describes
function place() {
  if (!R) return;
  const set = (e, o) => {
      for (const j in o) e.style.setProperty('--' + j, o[j] + 'px');
    },
    z = zoom;
  zoom = 0;
  free = {};
  if (tall) {
    const b = (e) => $(e).getBoundingClientRect();
    free = {
      runner: [b('[data-s=runner] .ph').bottom + 14, H - 16],
      projects: [b('[data-s=projects] .ph').bottom + 12, Math.min(b('#detail').top - 14, H * 0.56)],
      time: [64, b('.exp h2').top - 12],
    };
  }
  let c = view(camOf('runner')),
    o = O('runner');
  $$('.five li').forEach((e, i) => {
    if (tall) {
      const a = project(o[0] + 0.5, o[1] + 2.9 - (i + 0.5) * 1.16, 0, c);
      set(e, { x: a[0] + W * 0.035, y: a[1], w: W * 0.965 - a[0] - (W < 600 ? 36 : 70) });
    } else {
      const a = project(o[0] - 3.045 + i * 1.218, o[1] - 0.8, 0, c),
        b = project(o[0] - 3.045 + (i + 1) * 1.218, o[1] - 0.8, 0, c),
        x = Math.max(a[0] + (i ? 6 : 0), i ? 0 : 20);
      set(e, { x, y: a[1] + (mode === 'short' ? 6 : 22), w: Math.min(b[0], W - 34) - x });
    }
  });
  c = view(camOf('projects'));
  o = O('projects');
  const hw = 0.42;
  if (!tall) {
    $$('#picks button').forEach((e, i) => {
      const x = (i - 3.5) * PX,
        a = project(o[0] + x - hw, o[1] + 1.14, 0.05, c),
        b = project(o[0] + x + hw, o[1] + (i === sel ? -1.18 : 0.45), 0.05, c);
      set(e, { x: Math.max(a[0], 10), y: a[1], w: b[0] - a[0], h: b[1] - a[1] });
    });
    const L = sel < 4,
      x = (sel - 3.5) * PX + (L ? hw + 0.24 : -hw - 0.24),
      a = project(o[0] + x, o[1] + (mode === 'short' ? (H < 370 ? 0.56 : 0.4) : 0.12), 0, c),
      w = Math.min(W * 0.58, 880, L ? W - 46 - a[0] : a[0] - 20);
    set($('#detail'), { x: L ? a[0] : a[0] - w, y: a[1], w });
  }
  c = view(camOf('time'));
  o = O('time');
  if (!tall) {
    $$('.exp li').forEach((e, i) => set(e, { y: project(o[0] - 2, o[1] + 1.4 - (i + 0.5) * 0.7, 0, c)[1] }));
    $$('.yrs span').forEach((e, i) => {
      const a = project(o[0] - 2 + (i + 0.5) * 0.5, o[1] - 1.4, 0, c);
      set(e, { x: a[0], y: a[1] + 10 });
    });
  }

  zoom = z;
}

// ---- touching the wool ---------------------------------------------------
const N = paint(256, 160);
let napOf = 'hero',
  ptr = null,
  napDirty = true,
  mouse = 0;
const hit = (cx, cy) => {
  const n = names[idx],
    s = S(n),
    r = rugsOf(s, { open })[0];
  if (!cam || s.rugs === 'proj') return;
  const nm = (a) => {
      const l = Math.hypot(...a);
      return a.map((x) => x / l);
    },
    cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const z = nm(cam.cam.map((x, i) => x - cam.at[i])),
    x = nm(cr(cam.up, z)),
    y = cr(z, x),
    f = Math.tan(cam.fov / 2),
    u = (((cx / W) * 2 - 1) * f * W) / H,
    v = (1 - (cy / H) * 2) * f,
    d = x.map((e, i) => e * u + y[i] * v - z[i]);
  if (d[2] >= 0) return;
  const o = O(n),
    c = Math.cos(-(r.rot || 0)),
    e = Math.sin(-(r.rot || 0));
  let h = 0.05,
    X,
    Y;
  for (let i = 0; i < 6; i++) {
    const t = (h - cam.cam[2]) / d[2],
      a = cam.cam[0] + d[0] * t - o[0],
      b = cam.cam[1] + d[1] * t - o[1];
    X = a * c - b * e;
    Y = a * e + b * c;
    h = mix(h, fold(r, X, Y) + r.pile * 0.8, 0.7);
  }
  return [X / r.size[0] + 0.5, 0.5 - Y / r.size[1], r];
};
const brush = (cx, cy) => {
  const n = names[idx];
  if (n !== napOf) {
    N.clear();
    wake();
    napOf = n;
    ptr = null;
    napDirty = true;
  }
  const h = hit(cx, cy);
  if (!h) {
    ptr = null;
    return;
  }
  const rr = clamp((0.42 / h[2].size[0]) * 256 * (zoomTo ? 0.3 : 1), zoomTo ? 2.5 : 7, 26);
  if (R.soft) {
    R.settle();
    if (ptr && !zoomTo) {
      const [a, c, d, e] = [ptr, h, [h[0] + rr / N.w, h[1]], [h[0], h[1] + rr / N.h]].map((p) => project(...on(n, p[0], p[1]))),
        x = (h[0] - ptr[0]) * N.w,
        y = (h[1] - ptr[1]) * N.h,
        l = Math.hypot(x, y);
      if (l > 0.05) R.stroke(n, a, c, [Math.hypot(d[0] - c[0], e[0] - c[0]), Math.hypot(d[1] - c[1], e[1] - c[1])], [x / l, y / l]);
    }
  } else if (ptr) N.line(ptr[0], ptr[1], h[0], h[1], rr, 0.55);
  ptr = h;
  hint = 1;
  napDirty = true;
  return h;
};
// what a single knot is
const T0 = $('#tag');
const cents = (n, i) => {
    const a = amounts[n];
    return a ? ((a.d[i * 4] << 16) | (a.d[i * 4 + 1] << 8) | a.d[i * 4 + 2]) / 100 : null;
  },
  money = (v) => v.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let test = null;
const about = (n, u, v) => {
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return;
  const t = T[n === 'hero' ? (tall ? 'heroP' : 'hero') : n];
  if (!t) return;
  let x = Math.floor(u * t.w),
    y = Math.floor(v * t.h);
  if (n === 'hero' || n === 'fraud') {
    let hot = false;
    if (n === 'fraud' && t.list) {
      let b = 9;
      for (let i = 0; i < t.list.length; i += 2) {
        const d = Math.hypot(t.list[i] - x, t.list[i + 1] - y);
        if (d < b) {
          b = d;
          hot = i;
        }
      }
      if (hot !== false) {
        x = t.list[hot];
        y = t.list[hot + 1];
        hot = true;
      }
    }
    const c = cents(n === 'hero' && tall ? 'heroP' : n, y * t.w + x);
    if (c === null || (c === 0 && !hot)) return;
    return {
      a: 'Payment of ' + money(c),
      b: n === 'hero' ? 'Card payment' : hot ? 'Fraud' : 'Normal payment',
      hot,
      u: (x + 0.5) / t.w,
      v: (y + 0.5) / t.h,
    };
  }
  if (n === 'spam' && test) {
    const j = x * 25 + y - 10;
    if (j < 0 || j >= test.score.length) return;
    const s = test.spam[j] === '1',
      said = test.score[j] >= 0;
    return {
      a: s ? 'Spam message' : 'Normal message',
      b: s === said ? 'The model got it right' : s ? 'The model missed it' : 'Wrongly marked as spam',
      hot: s !== said,
      u: (x + 0.5) / t.w,
      v: (y + 0.5) / t.h,
    };
  }
  if (n === 'voice') return { a: (u * 2.4).toFixed(2) + ' seconds', b: 'Into the sentence', u, v };
};
let pin = null;
const tag = (o, n = names[idx]) => {
  pin = o ? { ...o, p: on(n, o.u, o.v) } : null;
  if (!pin) {
    T0.classList.remove('show');
    return;
  }
  T0.firstChild.textContent = o.a;
  T0.lastChild.textContent = o.b;
  T0.classList.toggle('hot', !!o.hot);
  T0.classList.add('show');
  stick();
};
const stick = () => {
  if (!pin || !cam) return;
  const p = project(...pin.p),
    w = T0.offsetWidth / 2 + 8;
  const x = clamp(p[0], w, W - w);
  T0.style.transform = `translate(${x}px,${p[1]}px)`;
  T0.style.opacity = p[1] < 146 ? 0 : '';
};
addEventListener(
  'pointermove',
  (e) => {
    if (!R || intro < 1 || tt < 1 || e.target.closest?.('a,button,textarea')) return tag(null);
    mouse = performance.now();
    let h;
    for (const p of e.getCoalescedEvents?.().slice(-6) || [e]) h = brush(p.clientX, p.clientY);
    const o = h && about(names[idx], h[0], h[1]);
    tag(o || null);
  },
  { passive: true },
);
addEventListener('pointerdown', (e) => {
  ptr = null;
  if (R && intro < 1 && !e.target.closest('a,button')) skip();
});
document.addEventListener('pointerleave', () => tag(null));
// until someone touches the carpet, the page points at real payments by itself
setInterval(() => {
  if (
    !R ||
    document.hidden ||
    intro < 1 ||
    tt < 1 ||
    performance.now() - mouse < 5000 ||
    !['hero', 'fraud'].includes(names[idx]) ||
    (rv[names[idx]] < 1 && idx)
  )
    return;
  if (names[idx] === 'hero' && calm && pin) return;
  for (let i = 0; i < 30; i++) {
    const n = names[idx];
    let u, v;
    if (zoomTo) {
      const s = stations[n],
        r = rugsOf(S(n))[0];
      u = 0.5 + (s.near[0] + (Math.random() - 0.4) * 0.5) / r.size[0];
      v = 0.5 - (s.near[1] + (Math.random() - 0.5) * 0.22) / r.size[1];
    } else if (n === 'hero') {
      u = 0.12 + Math.random() * 0.7;
      v = tall ? 0.08 + Math.random() * 0.16 : 0.84 + Math.random() * 0.1;
    } else {
      const l = T.fraud?.list;
      if (!l || !want) return;
      const j = Math.floor((Math.random() * l.length) / 2) * 2;
      u = (l[j] + 0.5) / 436;
      v = (l[j + 1] + 0.5) / 654;
    }
    const o = about(n, u, v);
    if (!o) continue;
    const p = project(...on(n, o.u, o.v));
    const right = n === 'fraud' && !tall ? W * 0.5 : 70,
      low = n === 'fraud' && tall ? H * 0.36 : H - 110;
    if (p[0] < right || p[0] > W - 90 || p[1] < 148 || (p[1] > low && n === 'fraud')) continue;
    tag(o);
    return;
  }
}, 2600);

// ---- looking closer ------------------------------------------------------
const look = (v) => {
  zoomTo = v ? 1 : 0;
  root.classList.toggle('close', v);
  tag(null);
  if (v) mouse = 0;
  wake();
};
$$('.look').forEach(
  (b) =>
    (b.onclick = () => {
      look(true);
      const s = b.closest('section');
      setTimeout(() => $('.back', s).focus({ preventScroll: true }), 420);
    }),
);
$$('.back').forEach(
  (b) =>
    (b.onclick = () => {
      look(false);
      const s = b.closest('section');
      setTimeout(() => $('.look', s).focus({ preventScroll: true }), 420);
    }),
);

// ---- opening: payments fall and become knots -----------------------------
const PAY = ['149.62', '2.69', '378.66', '123.50', '69.99', '3.67', '4.99', '40.80', '93.20', '7.80', '121.50', '27.50', '58.80', '15.99'];
const OPEN = 4.4,
  LAND = 0.46;
let fell = 0;
const drop = (i) => {
  if (!cam) return;
  const e = document.createElement('span');
  e.textContent = 'Payment ' + PAY[i];
  const cols = tall ? 3 : 6,
    x = 0.5 + (((i * 2.6) % cols) / cols - (tall ? 0.5 : 0.42)) * (tall ? 0.13 : 0.17),
    p = project(...on('hero', x, LAND - 0.015));
  $('#fall').append(e);
  const w = e.offsetWidth / 2;
  e.animate(
    [
      { transform: `translate(${p[0] - w}px,${p[1] - H * 0.42}px)`, opacity: 0 },
      { opacity: 1, offset: 0.22 },
      { transform: `translate(${p[0] - w}px,${p[1] - 46}px)`, opacity: 1, offset: 0.72, easing: 'cubic-bezier(.5,0,.9,.5)' },
      { transform: `translate(${p[0] - w}px,${p[1] - 8}px) scale(.04)`, opacity: 1 },
    ],
    { duration: 1050, easing: 'cubic-bezier(.2,.6,.4,1)' },
  ).onfinish = () => e.remove();
};

// ---- frame ---------------------------------------------------------------
// how far the opening is, and what it lets fall on the way
const opened = (s) => {
  const a = intro * OPEN;
  intro = Math.min(1, s / OPEN);
  while (fell < PAY.length && s > 0.12 + fell * 0.115) drop(fell++);
  if ((s > 3.5 && a <= 3.5) || intro === 1) root.classList.add('ready');
};
// the picture that matches what the page shows
const still1 = (n = names[idx]) =>
  zoomTo && S(n).near ? n + '-near' : n === 'projects' ? 'projects-' + sel : n === 'fraud' && !want && arrive ? 'fraud-plain' : n;
let waited = 0;
function softly(dt) {
  const here = names[idx];
  if (intro < 1) {
    if (!R.playing) return (waited += dt) > 4 ? skip() : 0;
    cam = view(opening(camOf('hero'))[0]);
    R.nudge();
    return opened(R.time);
  }
  R.nudge();
  if (dirty <= 0 && tt === 1 && zoom === zoomTo && !rolling) return;
  dirty--;
  tt = calm ? 1 : Math.min(1, tt + dt / dur);
  if (here === 'fraud' && !arrive) arrive = want = 1;
  amt = want;
  rv[here] = 1;
  pulled();
  const to = still1();
  if (to !== R.now) {
    const near = /near/.test(to),
      was = R.now;
    let ok = false;
    if (calm) zoom = zoomTo;
    else if (here !== shown) {
      const d = idx - names.indexOf(shown),
        jump = Math.abs(d) > 1;
      zoom = 0;
      rolling = false;
      open.forEach((_, i) => (open[i] = i === sel ? 1 : 0));
      ok = R.play((d > 0 ? 'down-' : 'up-') + here, to, shown === 'projects' ? 'projects-0' : shown, {
        jump,
        calmAt: here === 'fraud' ? 3.7 : 1e9,
      });
      if (!ok) dur = 0.78;
    } else if (near !== /near/.test(was)) {
      ok = R.play((near ? 'in-' : 'out-') + here, to, was);
      if (!ok) zoom = zoomTo;
    } else if (here === 'fraud') ok = R.play(want ? 'fraud-show' : 'fraud-hide', to, was, { calmAt: want ? 1.75 : 1e9 });
    else if (here === 'projects' && R.canRoll && R.clips) ok = rolling = true;
    aheadOf = '';
    if (!ok) R.show(to, here === shown ? 0 : idx > names.indexOf(shown) ? 1 : -1, calm);
    shown = here;
  }
  if (rolling) {
    let left = false;
    open.forEach((v, i) => {
      open[i] = chase(v, i === sel ? 1 : 0, dt, 5.2);
      if (Math.abs(open[i] - (i === sel ? 1 : 0)) < 0.004) open[i] = i === sel ? 1 : 0;
      else left = true;
    });
    R.roll(open);
    if (!left) {
      rolling = false;
      R.show(to, 0);
    }
  }
  if (zoom !== zoomTo) {
    zoom = clamp(zoom + (Math.sign(zoomTo - zoom) * dt) / 1.15);
    if (Math.abs(zoomTo - zoom) < dt / 1.15) zoom = zoomTo;
  }
  cam = view(camOf(here));
  stick();
  if (tt === 1) ahead();
}
let rolling = false,
  aheadOf = '';
// keep the next movements ready, nearest first
const ahead = async () => {
  if (calm || !R.clips || aheadOf === names[idx]) return;
  const here = (aheadOf = names[idx]),
    [down, down2, up] = [names[idx + 1], names[idx + 2], names[idx - 1]],
    list = [
      down && 'down-' + down,
      up && 'up-' + up,
      down2 && 'down-' + down2,
      ...(here === 'fraud' ? ['fraud-hide', 'fraud-show'] : []),
      ...(S(here).near ? ['in-' + here, 'out-' + here] : []),
    ].filter(Boolean);
  R.keep(list);
  if (Math.abs(idx - names.indexOf('projects')) > 1) R.rollsAway();
  for (const [i, n] of list.entries()) {
    if (i === 3 || i === list.length - 1) await (here === 'projects' ? R.rollsReady() : R.leansReady(here));
    if (names[idx] !== here) return;
    await R.prepare(n);
  }
};
// a click on the menu or a dot goes further than one page: get that clip ready while the pointer is on its way
document.addEventListener('pointerover', (e) => {
  if (!R?.soft || calm || !R.clips) return;
  const a = e.target.closest?.('a[href^="#"],#rail button');
  if (!a) return;
  const i = a.hash ? pageOf(a.hash.slice(1)) : dots.indexOf(a),
    d = i - idx;
  if (i >= 0 && Math.abs(d) > 1) R.prepare((d > 0 ? 'down-' : 'up-') + names[i], 0.5);
});
let shown = 'hero';
const pulled = () => {
  const b = $('#pull');
  if ((b.getAttribute('aria-pressed') === 'true') !== !!want) {
    b.setAttribute('aria-pressed', !!want);
    b.textContent = want ? 'Hide the frauds' : 'Show the frauds';
  }
};
const zoomOut = (a) => (a >= 1.6 ? 1 : Math.pow(1.6 / a, 0.85));
const usePictures = () => {
  R = pictures($('#pics'), zoomOut);
  cv.hidden = true;
  R.resize();
  shown = names[idx];
  wake();
};
function frame(now) {
  if (held && now !== held) return;
  requestAnimationFrame(frame);
  const dt = Math.min(R.soft ? 0.12 : 0.05, (now - then) / 1000 || 0.016);
  then = now;
  if (R.soft) return softly(dt);
  const here = names[idx];
  if (intro < 1 && ready) {
    opened(intro * OPEN + dt);
    wake();
  } else if (intro === 1 && hint < 1 && idx === 0) {
    const a = hint;
    hint = Math.min(1, hint + dt / 1.5);
    const A = arc(0.52, 1.02, 0.5, -2.75, -0.4, 40, 1.2),
      f = (t) => A[Math.min(40, Math.round(ss(t) * 40))],
      u = f(a),
      v = f(hint);
    if (u !== v) {
      N.line(...u, ...v, 17, 0.8);
      napDirty = true;
    }
  }
  if (tt < 1) {
    tt = Math.min(1, tt + dt / dur);
    wake();
  }
  const zz = zoom;
  zoom = calm ? zoomTo : clamp(zoom + (Math.sign(zoomTo - zoom) * dt) / 1.15);
  if (Math.abs(zoomTo - zoom) < dt / 1.15) zoom = zoomTo;
  if (zoom !== zz) wake();
  open.forEach((v, i) => {
    const n = chase(v, i === sel ? 1 : 0, dt, calm ? 99 : 4.6);
    if (n !== v) {
      open[i] = n;
      wake();
    }
  });
  if (tall) {
    const x = (sel - 3.5) * PX,
      n = calm ? x : chase(px ?? x, x, dt, 5.5);
    if (n !== px) {
      px = n;
      wake();
    }
  }
  if (
    tt > 0.32 &&
    T[here === 'projects' ? 'p0' : here === 'how' ? 'gold' : here === 'hero' ? (tall ? 'heroP' : 'hero') : here] &&
    rv[here] < 1
  ) {
    rv[here] = calm ? 1 : Math.min(1, rv[here] + dt / 1.55);
    wake();
  }
  if (here === 'fraud' && tt === 1 && rv.fraud === 1 && arrive === 0) {
    arrive = 1;
    want = 1;
  }
  const a0 = amt;
  amt = calm ? want : clamp(amt + (Math.sign(want - amt) * dt) / 1.7);
  if (Math.abs(want - amt) < dt / 1.7) amt = want;
  if (amt !== a0) wake();
  if (amt !== a0 || tt < 1 || now - mouse < 1500) awake = now;
  const sway = clamp(1 - (now - awake - 4000) / 2500);
  if (amt > 0 && here === 'fraud' && !calm) clock += dt * sway;
  pulled();
  if (held || !R || document.hidden) return;
  const threads = here === 'fraud' && amt > 0;
  if (dirty > 0) {
    dirty--;
    tile = fade = 0;
    still = compose(here);
    if (napDirty) upload();
    // deep wool takes longer, so its moving picture is a little smaller
    const deep = ['spam', 'voice'].includes(here) || (tt < 1 && ['spam', 'voice'].includes(names[prev]));
    size1 = k * (deep ? 0.82 : 1);
    R.begin(size1);
    paintAll(still, 0.55, threads || amt > 0);
    R.show(size1, 0);
    stick();
    // keep it smooth on slower machines
    if (tt < 1 || intro < 1 || (zoom > 0 && zoom < 1)) {
      gap += (Math.min(dt, 0.05) - gap) * 0.18;
      if (gap > Math.max(0.0155, beat * 1.3) && k > 0.4 && now - eased > 260) {
        k = Math.max(0.4, k * (gap > 0.026 ? 0.75 : 0.87));
        eased = now;
      } else if (gap > 0.042 && k <= 0.4 && now - eased > 700 && mode === 'wide' && intro === 1 && !(zoom || zoomTo)) usePictures();
    }
    return;
  }
  if (!still) return wake();
  // how often this screen refreshes, learned while nothing else is going on
  beat += (dt - beat) * 0.04;
  // nothing moves: draw the sharp picture a few strips at a time, then fade it in
  const w = cv.width,
    h = cv.height;
  if (tile < TILES) {
    if (napDirty && !tile) upload();
    const y = Math.floor((h * tile) / TILES),
      e = Math.floor((h * ++tile) / TILES);
    R.begin(1, [0, y, w, e - y]);
    paintAll(still, 1, false);
    if (!threads) return;
  } else if (napDirty) {
    const b = N.touched();
    upload();
    const x = b && region(here, b);
    if (x) {
      R.begin(1, x);
      paintAll(still, 1, false);
    }
    if (fade === 1 && !threads) return R.show(size1, 1);
  }
  const f0 = fade;
  if (tile === TILES) fade = calm ? 1 : Math.min(1, fade + dt / 0.16);
  if (fade === f0 && !(threads && (sway > 0 || f0 !== seenFade))) return;
  seenFade = fade;
  R.show(size1, fade);
  if (threads) raise(still);
}
let held = 0; // only while clips are being recorded
const TILES = 6;
let size1 = 1,
  gap = 0.012,
  beat = 1 / 60,
  eased = 0,
  seenFade = -1;
const upload = () => {
  R.setNap(N.bytes(), N.w, N.h);
  N.touched();
  napDirty = false;
};
// the part of the screen that a patch of carpet covers
const region = (n, [a, b, c, d]) => {
  const P = [];
  for (const u of [a, (a + c) / 2, c]) for (const v of [b, (b + d) / 2, d]) P.push(project(...on(n, u, v)));
  const m = 14,
    z = cv.width / W,
    x0 = clamp(Math.min(...P.map((p) => p[0])) - m, 0, W),
    x1 = clamp(Math.max(...P.map((p) => p[0])) + m, 0, W),
    y0 = clamp(Math.min(...P.map((p) => p[1])) - m, 0, H),
    y1 = clamp(Math.max(...P.map((p) => p[1])) + m, 0, H);
  if (x1 - x0 < 1 || y1 - y0 < 1) return;
  return [Math.floor(x0 * z), Math.floor((H - y1) * z), Math.ceil((x1 - x0) * z), Math.ceil((y1 - y0) * z)];
};
// the opening starts close to the wool being made, then moves back
const opening = (B) => {
  const s = intro * OPEN,
    z = ss((s - 1.5) / 2.5),
    e = on('hero', 0.5, LAND),
    d = tall ? 0.95 : 0.8;
  return [
    {
      ...B,
      cam: mixv([e[0] - 0.12 + s * 0.02, e[1] - 0.74 * d, e[2] + 0.72 * d], B.cam, z),
      at: mixv(e, B.at, z),
      up: mixv([0, 1, 0], B.up, z),
      fov: mix(import.meta.env.MODE === 'shots' ? widen(0.7) : R.soft ? fit(0.7) : 0.7, B.fov, z),
      spot: mixv([e[0], e[1], 1.5, 2.6], B.spot, z),
    },
    mix(LAND - 0.05 + 0.05 * clamp(s / 1.6), 1.05, ss((s - 1.45) / 2.35)),
  ];
};
const widen = (f) => 2 * Math.atan(Math.tan(f / 2) * WIDEN);
// where everything is right now
function compose(here) {
  const t = ss(tt),
    B = camOf(here);
  if (import.meta.env.MODE === 'shots') B.fov = widen(B.fov);
  let C = B;
  if (tt < 1 && from) {
    const far = Math.hypot(from.at[0] - B.at[0], from.at[1] - B.at[1]),
      l = Math.sin(Math.PI * t),
      up = 1.1 + far * 0.22;
    C = {
      cam: mixv(from.cam, B.cam, t),
      at: mixv(from.at, B.at, t),
      up: mixv(from.up, B.up, t),
      fov: mix(from.fov, B.fov, t),
      spot: mixv(from.spot, B.spot, t),
      sun: mixv(from.sun, B.sun, t),
    };
    C.cam[2] += l * up;
    C.cam[1] -= l * 0.5;
    C.spot[2] += l * 1.4;
  }
  let wv = 1.05;
  if (intro < 1) [C, wv] = opening(B);
  cam = view(C);
  // carpets change as you arrive
  const at = (n) => ss(rv[n]),
    st = {
      hero: { woven: wv },
      runner: { roll: mix(0.05, 1, at('runner')) },
      voice: { pile: mix(0.012, 0.13, at('voice')) },
      how: { roll: mix(1, 0.36, at('how')) },
      time: { woven: mix(0, 1.05, at('time')) },
      open: { woven: mix(0.12, 0.47, at('open')) },
      fraud: { amt, dim: 0.72 * ss(amt) * (1 - 0.6 * ss(zoom)), t: 0 },
    };
  const near = [...new Set([names[Math.max(0, idx - 1)], ...(tt < 1 ? [names[prev]] : []), here])],
    bx = [];
  for (const m of near) {
    const s = S(m),
      o = O(m);
    let b = boxesOf(s, { open });
    if (m === 'runner') {
      const l = (tall ? 5.8 : 6.09) * Math.min(1, st.runner.roll + 0.02);
      b = tall ? [[0, 2.9 - l / 2, 0.46, l / 2 - 0.05]] : [[-3.045 + l / 2, 0, l / 2 - 0.05, 0.74]];
    }
    if (m === 'how') {
      const l = 5.09 * st.how.roll;
      b = [[0, 2.545 - l / 2, 2.6, l / 2]];
    }
    for (const e of b) bx.push([e[0] + o[0], e[1] + o[1], e[2], e[3]]);
  }
  const f = S(names[prev]),
    s0 = S(t > 0.5 ? here : names[prev]),
    floor = {
      ...C,
      boxes: bx.reverse().slice(0, 14),
      soft: s0.soft ?? 0.35,
      floorZ: tt < 1 ? mix(f.floorZ ?? -0.14, S(here).floorZ ?? -0.14, t) : (S(here).floorZ ?? -0.14),
      fogD: 40,
    },
    rugs = [];
  // the carpet in view first, so nothing hidden behind it is drawn
  for (const m of near.reverse()) {
    const s = S(m),
      o = O(m),
      main = m === here || (m === names[prev] && tt < 1);
    for (const r of rugsOf(s, { open })) {
      const x = T[r.tex];
      if (!x) continue;
      const of = r.off || [0, 0, 0];
      if (tall && s.rugs === 'proj' && Math.abs(of[0] - px) > 2.6 * Math.max(1, (W / H) * 1.6)) continue;
      const v = {
        ...C,
        ...r,
        ...(st[m] || {}),
        lay:
          !main || (t < 0.2 && m === here && tt < 1) || (t > 0.85 && m !== here)
            ? 6
            : (r.lay || 14) * (tall ? 0.8 : 1) * (zoom === 1 && m === here ? 1.8 : 1),
        off: [of[0] + o[0], of[1] + o[1], 0],
        nap: m === napOf,
        fogD: 30,
      };
      if (!r.rollable && m !== 'how' && s.rugs !== 'proj') delete v.roll;
      rugs.push([x, v, r.threads]);
    }
  }
  return { floor, rugs };
}
function paintAll({ floor, rugs }, detail, threads) {
  for (const [x, v] of rugs) R.draw(x, { ...v, lay: v.lay * detail, quick: detail < 1 });
  R.floor(floor);
  if (threads) raise({ rugs });
}
const raise = ({ rugs }) => {
  for (const [x, v, th] of rugs) if (th && amt > 0) R.threads(x, x.pts, { ...v, t: clock, amt, wd: tall ? 0.009 : 0.0062 });
};
$('#pull').onclick = () => {
  want = want ? 0 : 1;
  arrive = 1;
  wake();
};
$$('#picks button').forEach((b, i) => (b.onclick = () => pick(i)));
// ---- colour --------------------------------------------------------------
export const setDye = (h) => {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  root.style.setProperty('--a', h);
  if (R) {
    R.D.dye = c.map((x) => x ** 2.2);
    R.D.glow = [...c, 1];
  }
  wake();
};

// ---- spam filter and Urdu typing, both running in this page --------------
const once = (id, run) => {
  let p;
  return () => (p ??= run());
};
const spam = once('spam', async () => {
  const [{ classify, cleanText }, { default: model }, t] = await Promise.all([
    import('./lib/spam.ts'),
    import('./data/spam-model.json'),
    import('./data/spam-test.js'),
  ]);
  test = t;
  const i = $('#msg');
  const say = (w) =>
      /^(num)+$/.test(w)
        ? 'a number'
        : w.includes('httplink')
          ? 'a link'
          : !w.includes('num')
            ? w
            : (i.value
                .split(/\s+/)
                .find((x) => cleanText(x) === w)
                ?.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') ?? w),
    list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
  const f = () => {
    const r = classify(i.value, model),
      v = $('#verdict'),
      y = $('#why');
    if (!i.value.trim()) {
      v.textContent = 'Waiting for a message';
      v.className = 'ans';
      y.textContent = '';
      return;
    }
    if (!r.known) {
      v.textContent = 'Not sure';
      v.className = 'ans';
      y.textContent = 'It has not seen any of these words before.';
      return;
    }
    v.textContent = r.isSpam ? 'Spam' : 'Normal';
    v.classList.toggle('hot', r.isSpam);
    const w = [
      ...new Set(
        r.words
          .filter((x) => (r.isSpam ? x.effect > 0.01 : x.effect < -0.01))
          .slice(0, 3)
          .map((x) => say(x.term)),
      ),
    ];
    y.textContent = w.length ? `Because of: ${list(w)}` : r.isSpam ? '' : 'No strong spam words in it.';
  };
  i.oninput = f;
  $$('[data-m]').forEach(
    (b) =>
      (b.onclick = () => {
        i.value = b.dataset.m;
        f();
      }),
  );
  f();
});
const urdu = once('urdu', async () => {
  const [{ Converter }, words, english] = await Promise.all([
    import('./lib/urdu.ts'),
    import('./data/dictionary.tsv?raw'),
    import('./data/english_words.tsv?raw'),
  ]);
  const c = new Converter([words.default], english.default, 'short'),
    i = $('#urdu');
  const f = () => {
    const p = c.convert(i.value).pieces;
    $('#roman').textContent = p.some((x) => x.source !== 'other')
      ? p.map((x) => x.text).join('')
      : i.value.trim()
        ? 'Type in Urdu letters, or pick a sentence.'
        : '';
  };
  i.oninput = f;
  $$('[data-u]').forEach(
    (b) =>
      (b.onclick = () => {
        i.value = b.dataset.u;
        f();
      }),
  );
  f();
});

// ---- start ---------------------------------------------------------------
try {
  R = await mk(cv);
} catch (e) {
  // no graphics chip in use: finished pictures on a computer, a plain page on anything narrow or very low
  if (innerWidth / innerHeight > 1.28 && innerHeight >= 560) {
    usePictures();
    hint = 1;
    if (!R.clips) intro = 1;
  } else root.classList.add('flat', 'ready');
}
$('#msg').placeholder = 'Type a message';
addEventListener('resize', size);
size();
setDye('#ee4d33');
pick(0);
const start = pageOf(location.hash.slice(1));
if (start > 0 && R) {
  idx = prev = start;
  intro = hint = 1;
  root.classList.add('ready');
}
if (calm) root.classList.add('ready');
mark();
document.fonts?.ready.then(() => {
  fits();
  place();
  wake();
});
window.__s = () => ({
  idx,
  name: names[idx],
  tt,
  intro,
  amt,
  want,
  k,
  W,
  H,
  mode,
  sel,
  zoom,
  threads: T.fraud?.pts?.n,
  loaded: Object.keys(T).length,
  soft: !!R?.soft,
  pic: R?.now,
  playing: !!R?.playing,
  am: Object.keys(amounts),
});
window.__go = go;
if (!R) {
  spam();
  urdu();
  secs.forEach((s) => s.classList.add('on'));
} else {
  const pic = async (n) => {
      const im = new Image();
      im.src = '/tex/' + n + '.png';
      await im.decode();
      return im;
    },
    raw = (im) => {
      const c = document.createElement('canvas');
      c.width = im.width;
      c.height = im.height;
      const z = c.getContext('2d', { willReadFrequently: true });
      z.drawImage(im, 0, 0);
      return z.getImageData(0, 0, c.width, c.height).data;
    };
  const load = async (n) => {
    if (T[n]) return;
    const im = await pic(n);
    const t = R.soft
      ? { w: im.width, h: im.height }
      : R.tex(await createImageBitmap(im, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
    if (n === 'voice' && !R.soft) R.tops(t, raw(im));
    if (n === 'fraud') {
      const d = raw(im),
        o = [],
        l = [];
      for (let i = 3; i < d.length; i += 4)
        if (d[i] > 253) {
          const j = (i - 3) / 4,
            x = j % im.width,
            y = Math.floor(j / im.width);
          l.push(x, y);
          o.push((x + 0.5) / im.width, (y + 0.5) / im.height, (j * 0.61803) % 1);
        }
      if (!R.soft) t.pts = R.pts(new Float32Array(o));
      t.list = l;
    }
    T[n] = t;
    if (R.soft) return;
    for (const m of names)
      for (const r of rugsOf(S(m), { open }))
        if (r.tex === n) R.warm(t, { ...r, sun: S(m).sun, height: (a, b) => fold(r, a * r.size[0], b * r.size[1]) });
    wake();
  };
  const amount = async (n) => {
    if (amounts[n]) return;
    const im = await pic(n + 'A');
    amounts[n] = { d: raw(im) };
  };
  const hero = () => (tall ? 'heroP' : 'hero'),
    first =
      { runner: 'runner', fraud: 'fraud', spam: 'spam', voice: 'voice', how: 'gold', time: 'time', open: 'open' }[names[idx]] || hero();
  if (R.soft) {
    if (intro < 1) {
      R.prepare('intro', 0, true);
      await R.get('intro');
      R.show('intro', 0);
    } else {
      await R.get(still1());
      root.classList.add('ready');
    }
  }
  await load(first);
  await document.fonts?.load('20px Rakkas').catch(() => {});
  ready = true;
  requestAnimationFrame(frame);
  if (R.soft && intro < 1) R.prepare('intro').then((ok) => (ok && intro < 1 && R.play('intro', 'hero', 'intro')) || skip());
  for (const n of R.soft
    ? ['hero', 'fraud', 'spam', 'voice']
    : [hero(), 'runner', 'fraud', 'spam', 'voice', ...P.map((_, i) => 'p' + i), 'gold', 'time', 'open'])
    await load(n);
  spam();
  urdu();
  // the rest waits while a page is moving
  const calmly = async () => {
    while (tt < 1) await new Promise((r) => setTimeout(r, 60));
  };
  if (R.soft)
    for (const n of names) {
      await calmly();
      await R.get(n === 'projects' ? 'projects-0' : n);
    }
  await calmly();
  await amount(hero());
  await calmly();
  await amount('fraud');
  // the other shape of the opening carpet, in case the device is turned
  const other = () => {
    if (R.soft) return;
    load(hero());
    amount(hero());
  };
  addEventListener('resize', other);
  other();
}
// used only to make public/stills and public/clips, see tools/record.mjs
if (import.meta.env.MODE === 'shots') {
  const out = document.createElement('canvas'),
    o2 = out.getContext('2d', { alpha: false });
  const draw = (w, w2) => {
    R.resize(w, w / SHAPE);
    if (napDirty) upload();
    const s = compose(names[idx]);
    R.begin(1, [0, 0, w, w / SHAPE]);
    paintAll(s, 1, false);
    R.show(1, 1);
    if (amt) raise(s);
    if (!w2) return cv.toDataURL('image/png');
    out.width = w2;
    out.height = w2 / SHAPE;
    o2.imageSmoothingQuality = 'high';
    o2.drawImage(cv, 0, 0, w2, w2 / SHAPE);
    return out.toDataURL('image/jpeg', 0.96);
  };
  const rest = (n, o = {}) => {
    held = 1;
    idx = prev = names.indexOf(n);
    tt = intro = hint = arrive = 1;
    for (const m of names) rv[m] = 1;
    zoom = zoomTo = o.near ? 1 : 0;
    amt = want = o.plain ? 0 : n === 'fraud' ? 1 : 0;
    clock = 0;
    sel = o.sel ?? 0;
    open.forEach((_, i) => (open[i] = o.all ?? (i === sel ? 1 : 0)));
    // the stroke left by the opening
    N.clear();
    if (o.lean) N.lay(...o.lean);
    else if (n === 'hero') {
      const A = arc(0.52, 1.02, 0.5, -2.75, -0.4, 40, 1.2);
      for (let i = 1; i < 41; i++) N.line(...A[i - 1], ...A[i], 17, 0.8);
    }
    napOf = o.lean ? n : 'hero';
    napDirty = true;
  };
  // where the space of each project carpet begins and ends in a picture of 1600 by 800
  window.__lanes = () => {
    rest('projects');
    draw(400);
    const o = O('projects');
    return Array.from({ length: 9 }, (_, i) =>
      [1.3, -1.45].flatMap((y) => project(o[0] + (i - 4) * PX, o[1] + y, 0.13).map((v, k) => (v / (k ? H : W)) * (k ? 800 : 1600))),
    );
  };
  let at = 0;
  const step = (dt) => {
    held = (held || 0) + dt * 1000;
    then = held - dt * 1000;
    frame(held);
    at += dt;
  };
  window.__shot = (n, o) => {
    rest(n, o);
    return draw(2400);
  };
  // start a movement, then ask for its pictures one by one
  window.__begin = (kind, a, b) => {
    at = 0;
    if (kind === 'intro') {
      rest('hero');
      N.clear();
      intro = hint = fell = 0;
      ready = true;
    } else if (kind === 'go') {
      rest(a);
      draw(400);
      go(names.indexOf(b));
      if (idx) rv[names[idx - 1]] = 1;
    } else if (kind === 'near') {
      rest(a, { near: b });
      draw(400);
      zoomTo = b ? 0 : 1;
    } else if (kind === 'fraud') {
      rest('fraud', { plain: b });
      want = b ? 1 : 0;
    }
  };
  // threads sway out and come back to where the finished picture has them
  window.__next = (dt, w, w2) => {
    const d = draw(w, w2);
    step(dt);
    const s = names[idx] === 'fraud' && want ? clamp((at - (tt === 1 && prev === idx ? 0 : 1.93)) / 6) : 0;
    clock = 2.2 * (1 - Math.cos(2 * Math.PI * s)) * 0.5;
    return d;
  };
}
