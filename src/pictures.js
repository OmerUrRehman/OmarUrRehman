// For browsers that draw without a graphics chip. The same carpets, recorded: finished pictures while the page rests,
// short clips while it moves. If clips cannot keep up, one scroll slides a whole picture instead.
// Each picture shows more than a screen, so it can be placed to match the live camera exactly at any window shape.
import { ROLLS } from './rolls.js';
export const WIDEN = 1.2,
  SHAPE = 2;
export function pictures(host, zoomOut) {
  host.hidden = false;
  const files = new Map(),
    blobs = new Map(),
    ready = new Map();
  // fetch early, unpack only when it is about to be shown
  const get = (n) => {
    if (!files.has(n)) {
      const im = new Image();
      files.set(
        n,
        new Promise((done) => {
          im.onload = im.onerror = () => done(im);
        }),
      );
      im.alt = '';
      im.src = `/stills/${n}.webp`;
    }
    return files.get(n);
  };
  // from a file, not from an <img>, so it is unpacked away from the page
  const bitmap = async (n) => createImageBitmap(await (await fetch(`/stills/${n}.webp`)).blob());
  let now = '',
    page = null,
    box = [1, 1],
    clip = null, // what is playing
    poor = navigator.connection?.saveData ? 9 : 0, // how often clips could not keep up
    brush = null,
    leans = null,
    rolls = null,
    rolled = null;
  const probe = document.createElement('video');
  if (!probe.canPlayType('video/mp4; codecs="avc1.640028"')) poor = 9;
  const fit = (e) => {
    e.style.height = box[1] + 'px';
    e.style.width = box[0] + 'px';
  };
  const move = { duration: 760, easing: 'cubic-bezier(.65,0,.2,1)', fill: 'both' };
  const fetched = (n) => {
    if (!blobs.has(n))
      blobs.set(
        n,
        fetch(`/clips/${n}.mp4`)
          .then((r) => (r.ok ? r.blob() : Promise.reject()))
          .then((b) => URL.createObjectURL(b))
          .catch(() => (blobs.delete(n), null)),
      );
    return blobs.get(n);
  };
  const free = (v) => {
    v.onended = null;
    v.pause();
    v.removeAttribute('src');
    v.load();
  };
  const still = async (n) => {
    const im = (await get(n)).cloneNode();
    await im.decode().catch(() => {});
    fit(im);
    return im;
  };
  const load = (n, from, stream) => {
    const v = document.createElement('video'),
      o = { v, from, ok: false };
    ready.set(n, o);
    v.muted = v.playsInline = true;
    v.disablePictureInPicture = true;
    v.preload = 'auto';
    o.done = (async () => {
      const src = stream ? `/clips/${n}.mp4` : await fetched(n);
      if (ready.get(n) !== o) return false;
      const ok =
        !!src &&
        (await new Promise((done) => {
          v.addEventListener('canplaythrough', () => done(true), { once: true });
          v.addEventListener('error', () => done(false), { once: true });
          v.src = src;
        }));
      if (ok && from)
        await new Promise((done) => {
          v.addEventListener('seeked', done, { once: true });
          v.currentTime = from;
        });
      if (!ok && ready.get(n) === o) ready.delete(n);
      return (o.ok = ok);
    })();
  };
  const me = {
    soft: true,
    D: {},
    get,
    get now() {
      return now;
    },
    get playing() {
      return !!clip;
    },
    // seconds into the clip on screen
    get time() {
      return clip?.v.currentTime ?? 0;
    },
    get clips() {
      return poor < 2;
    },
    resize() {
      const W = innerWidth,
        H = innerHeight,
        h = Math.max((H * WIDEN) / zoomOut(W / H), H, W / SHAPE);
      box = [h * SHAPE, h];
      host.querySelectorAll('img,video,.roll').forEach(fit);
      brush?.c.remove();
      brush = null;
    },
    // have a clip waiting on its first picture, so it starts the moment it is asked for
    prepare(n, from = 0, stream = false) {
      if (poor > 1) return Promise.resolve(false);
      if (!ready.has(n)) load(n, from, stream);
      return ready.get(n).done;
    },
    // forget the clips that are no longer one step away
    keep(list) {
      for (const [n, o] of ready)
        if (!list.includes(n) || o.from) {
          ready.delete(n);
          free(o.v);
        }
    },
    fetched,
    // play a clip that ends on a finished picture. calmAt: from here on it may be cut short
    play(n, to, start, { jump = false, calmAt = 1e9 } = {}) {
      const o = ready.get(n);
      if (poor > 1 || !o?.ok || o.from > 0 !== jump) return false;
      ready.delete(n);
      const { v } = o,
        last = page,
        soft = now !== start || jump || !!clip || !!brush,
        mine = document.createElement('div');
      if (clip) clip.v.onended = null;
      brush = rolled = null;
      page = mine;
      now = to;
      fit(v);
      mine.append(v);
      host.append(mine);
      if (soft) mine.animate([{ opacity: 0 }, { opacity: 1 }], { duration: jump ? 320 : 180, easing: 'ease-out' });
      setTimeout(
        () => {
          for (const e of [...host.children]) {
            if (e === mine) break;
            e.querySelectorAll('video').forEach(free);
            e.remove();
          }
        },
        jump ? 340 : 200,
      );
      const im = still(to),
        c = (clip = { v, calmAt, end: null });
      c.end = async (ms = 200) => {
        if (clip !== c) return;
        clip = null;
        v.onended = null;
        v.pause();
        // a busy computer still shows half of the pictures, which looks fine. Give up only below about 16 a second
        const q = v.getVideoPlaybackQuality?.();
        if (q?.totalVideoFrames > 30) poor = q.droppedVideoFrames > q.totalVideoFrames * 0.73 ? poor + 1 : 0;
        const p = await im;
        if (page !== mine) return;
        mine.prepend(p);
        v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).onfinish = () => {
          free(v);
          v.remove();
        };
      };
      v.onended = () => c.end();
      v.play().catch(() => c.end(0));
      return true;
    },
    // cut the quiet end of a clip short. now: whatever it shows
    settle(any) {
      if (clip && (any || clip.v.currentTime >= clip.calmAt)) clip.end(any ? 420 : 200);
    },
    // browsers may pause clips in a hidden tab
    nudge() {
      if (clip?.v.paused && !clip.v.ended) clip.v.play().catch(() => {});
    },
    // show a picture. dir: 1 = slide up to it, -1 = slide down, 0 = swap in place
    async show(n, dir, calm) {
      if (n === now) return;
      now = n;
      if (clip) clip.v.onended = null;
      clip = null;
      const im = await still(n);
      if (n !== now) return;
      const clean = (e) => {
        if (e.matches('video')) free(e);
        e.querySelectorAll('video').forEach(free);
        e.remove();
      };
      if (page && !dir) {
        const old = [...page.children];
        page.append(im);
        brush = rolled = null;
        im.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm ? 0 : 220 }).onfinish = () => old.forEach(clean);
        return;
      }
      const last = page;
      brush = rolled = null;
      page = document.createElement('div');
      page.append(im);
      host.append(page);
      if (!last || calm) {
        if (last) clean(last);
        page.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm ? 0 : 420 });
        return;
      }
      page.animate([{ transform: `translateY(${dir * 100}%)` }, { transform: 'none' }], move);
      last.animate([{ transform: 'none' }, { transform: `translateY(${dir * -100}%)` }], move).onfinish = () => clean(last);
    },

    // ---- the project carpets, unrolled by hand -----------------------------
    async rollsReady() {
      if (rolls) return;
      const o = (rolls = { list: null }),
        list = await Promise.all(ROLLS.x.map((_, i) => bitmap('roll-' + i))).catch(() => null);
      if (rolls === o) o.list = list;
      else list?.forEach((b) => b.close());
    },
    rollsAway() {
      rolls?.list?.forEach((b) => b.close());
      rolls = null;
    },
    get canRoll() {
      return !!rolls?.list && !!page;
    },
    roll(open) {
      const { n, across, w, h, x, y, W, lanes } = ROLLS;
      if (!rolled) {
        const c = document.createElement('canvas');
        c.className = 'roll';
        c.width = W;
        c.height = W / SHAPE;
        fit(c);
        page.append(c);
        rolled = { c, g: c.getContext('2d'), was: [] };
      }
      open.forEach((v, i) => {
        if (rolled.was[i] === v) return;
        rolled.was[i] = v;
        const f = Math.min(n - 1, Math.max(0, v * (n - 1))),
          a = Math.floor(f),
          t = f - a,
          put = (k) => rolled.g.drawImage(rolls.list[i], (k % across) * w, Math.floor(k / across) * h, w, h, x[i], y, w, h);

        // each carpet has its own lane, which leans with the view
        const g = rolled.g,
          [l, r] = [lanes[i], lanes[i + 1]];
        g.save();
        g.beginPath();
        g.moveTo(l[0], l[1]);
        g.lineTo(r[0], r[1]);
        g.lineTo(r[2], r[3]);
        g.lineTo(l[2], l[3]);
        g.clip();
        put(a);
        if (t > 0.02) {
          g.globalAlpha = t;
          put(a + 1);
        }
        g.restore();
      });
    },

    // ---- brushing the wool -------------------------------------------------
    // four pictures of the carpet with its wool lying left, right, up and down. A stroke uncovers them.
    async leansReady(n) {
      if (leans?.n === n) return;
      leans?.list?.forEach((b) => b.close());
      const o = (leans = { n, list: null }),
        list = await Promise.all([0, 1, 2, 3].map((i) => bitmap(`${n}-lean${i}`))).catch(() => null);
      if (leans === o) o.list = list;
      else list?.forEach((b) => b.close());
    },
    stroke(n, [x0, y0], [x1, y1], [rx, ry], [dx, dy]) {
      if (clip || leans?.n !== n || !leans.list || now !== n || !page) return;
      const s = Math.min(devicePixelRatio || 1, 1.25),
        W = innerWidth,
        H = innerHeight;
      if (!brush) {
        const c = document.createElement('canvas');
        c.className = 'brush';
        c.width = W * s;
        c.height = H * s;
        page.append(c);
        const t = document.createElement('canvas');
        t.width = t.height = 320;
        const m = document.createElement('canvas');
        m.width = m.height = 128;
        const q = m.getContext('2d'),
          d = q.createRadialGradient(64, 64, 0, 64, 64, 64);
        d.addColorStop(0, '#000');
        d.addColorStop(0.55, '#000a');
        d.addColorStop(1, '#0000');
        q.fillStyle = d;
        q.fillRect(0, 0, 128, 128);
        brush = { c, g: c.getContext('2d'), t, z: t.getContext('2d'), m };
      }
      rx = Math.min(Math.max(rx, 14), 130);
      ry = Math.min(Math.max(ry, 9), 130);
      const { g, t, z, m } = brush,
        L = Math.hypot((x1 - x0) / rx, (y1 - y0) / ry),
        k = Math.min(9, Math.ceil(L / 0.3)),
        w = Math.ceil(rx * 2 * s),
        h = Math.ceil(ry * 2 * s),
        im = leans.list[0],
        q = im.width / box[0],
        X = [dx < 0 ? 0 : 1, Math.abs(dx)],
        Y = [dy < 0 ? 2 : 3, Math.abs(dy)],
        two = X[1] > Y[1] ? [X, Y] : [Y, X];
      for (let i = 1; i <= k; i++) {
        const x = x0 + ((x1 - x0) * i) / k,
          y = y0 + ((y1 - y0) * i) / k,
          sx = (x - rx - (W - box[0]) / 2) * q,
          sy = (y - ry - (H - box[1]) / 2) * q;
        two.forEach(([j, a], o) => {
          const p = o ? a / (a + two[0][1]) : 1;
          if (p < 0.08) return;
          z.globalCompositeOperation = 'copy';
          z.globalAlpha = 0.6 * p;
          z.drawImage(m, 0, 0, 128, 128, 0, 0, w, h);
          z.globalCompositeOperation = 'source-in';
          z.globalAlpha = 1;
          z.drawImage(leans.list[j], sx, sy, rx * 2 * q, ry * 2 * q, 0, 0, w, h);
          g.drawImage(t, 0, 0, w, h, (x - rx) * s, (y - ry) * s, w, h);
        });
      }
    },
  };
  return me;
}
