/**
 * What the blocks build. Every shape is a list of blocks: position, size, turn and colour.
 * The spam and speech shapes are drawn from real data (see README).
 */
import spamTest from '../data/spam-test.json';
import speech from '../data/speech.json';

export type RGB = readonly [number, number, number];

/** At the real rate of 492 frauds in 284,807 payments, 2,895 blocks hold 5. */
export const COUNT = 2895;
const FRAUDS = 5;

const hex = (value: string): RGB => {
  const n = parseInt(value.slice(1), 16);
  // Colours are blended in linear light.
  return [n >> 16, (n >> 8) & 255, n & 255].map((c) => (c / 255) ** 2.2) as unknown as RGB;
};
const WHITE = hex('#ffffff');
const PALE = hex('#c9d4f5');
const BLUE = hex('#2443e6');
const DEEP = hex('#1a2fa8');
const INK = hex('#0b1033');
const RED = hex('#ff3b30');
const YELLOW = hex('#ffcf24');
const SLATE = hex('#46539c');

export interface Tag { text: string; at: [number, number, number]; tone?: 'red' | 'yellow' }

export interface Shape {
  /** 9 numbers a block: x y z, width height depth, turn about x y z. */
  form: Float32Array;
  color: Float32Array;
  used: number;
  /** Space the camera has to fit. */
  width: number;
  height: number;
  center: [number, number, number];
  floor: number;
  yaw: number;
  pitch: number;
  /** How far the view turns while the section scrolls by. */
  sweep: number;
  /** Gentle floating for upright objects. */
  float?: boolean;
  tags?: Tag[];
  /** Moves blocks over time. Writes into `form` and `color`. */
  animate?: (time: number, since: number) => void;
}

class Builder {
  blocks: { v: number[]; c: RGB; key: number }[] = [];
  add(x: number, y: number, z: number, w: number, h: number, d: number, c: RGB, key = x, turn: [number, number, number] = [0, 0, 0]) {
    this.blocks.push({ v: [x, y, z, w, h, d, ...turn], c, key });
    return this.blocks.length - 1;
  }
  /** `sorted` keeps left with left, so blocks travel short, readable paths between shapes. */
  build(rest: Omit<Shape, 'form' | 'color' | 'used'>, sorted = true): Shape & { order: number[] } {
    const { blocks } = this;
    if (blocks.length > COUNT) throw new Error(`Too many blocks: ${blocks.length}`);
    const order = blocks.map((_, i) => i);
    if (sorted) order.sort((a, b) => blocks[a].key - blocks[b].key);
    const form = new Float32Array(COUNT * 9);
    const color = new Float32Array(COUNT * 3);
    const slots = new Array<number>(blocks.length);
    const used = blocks.length;
    let next = 0;
    for (let i = 0; i < COUNT; i++) {
      // Spread the unused blocks evenly and hide them, at size zero, inside the shape.
      const visible = Math.floor(((i + 1) * used) / COUNT) > Math.floor((i * used) / COUNT);
      const source = blocks[order[Math.min(next, used - 1)]];
      form.set(source.v, i * 9);
      color.set(source.c, i * 3);
      if (visible) slots[order[next++]] = i;
      else form.fill(0, i * 9 + 3, i * 9 + 6);
    }
    return { ...rest, form, color, used, order: slots };
  }
}

/* ---------- opening: an envelope, a bank card, a voice ---------- */
function envelope(): Shape {
  const b = new Builder();
  const W = 32, H = 21;
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
    const x = i - (W - 1) / 2, y = j - (H - 1) / 2;
    const fold = (H - 1 - j) - Math.min(i, W - 1 - i) * 0.78; // above the V of the flap when negative
    const flap = fold < 0;
    const seam = Math.abs(fold) < 0.62;
    b.add(x, y, 0, 0.94, 0.94, 0.94, WHITE);
    b.add(x, y, flap ? 1.35 : 0.95, 0.94, 0.94, 0.94, seam ? BLUE : flap ? WHITE : PALE);
  }
  // A red alert on the corner.
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
    if (i * i + j * j > 27) continue;
    const mark = i === 0 && (j >= 0 ? j <= 3 : j === -3 || j === -2 ? j === -3 : false);
    const x = W / 2 - 1 + i * 0.86, y = H / 2 - 0.5 + j * 0.86;
    b.add(x, y, 3.2, 0.82, 0.82, 0.9, mark ? WHITE : RED);
    if (mark) b.add(x, y, 3.9, 0.82, 0.82, 0.8, WHITE);
  }
  return b.build({ width: 38, height: 29, center: [0.8, 1, 0], floor: -12.4, yaw: -0.5, pitch: 0.16, sweep: 0.5, float: true });
}

function card(): Shape {
  const b = new Builder();
  const W = 34, H = 21;
  const digits = (i: number) => i >= 4 && i < 30 && (i - 4) % 7 < 5;
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
    const corner = Math.min(i, W - 1 - i) + Math.min(j, H - 1 - j) < 1;
    if (corner) continue;
    const x = i - (W - 1) / 2, y = j - (H - 1) / 2;
    b.add(x, y, 0, 0.94, 0.94, 0.94, INK);
    const chip = i >= 4 && i < 10 && j >= 10 && j < 15;
    const number = j >= 5 && j < 7 && digits(i);
    const c = chip ? YELLOW : number ? WHITE : INK;
    b.add(x, y, chip || number ? 1.35 : 0.95, 0.94, 0.94, 0.94, c);
  }
  // Two overlapping discs, like a payment mark.
  for (const [cx, c, z] of [[25, RED, 1.5], [28.4, YELLOW, 1.25]] as const) {
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      if (i * i + j * j > 11) continue;
      b.add(cx + i * 0.86 - (W - 1) / 2, 14.6 + j * 0.86 - (H - 1) / 2, z + 0.5, 0.82, 0.82, 0.5, c);
    }
  }
  return b.build({ width: 38, height: 27, center: [0, 0, 0], floor: -12.4, yaw: 0.52, pitch: 0.16, sweep: -0.5, float: true });
}

function voice(): Shape {
  const b = new Builder();
  const bars = 27, tall = 17;
  const cells: { slot: number; bar: number; k: number }[] = [];
  for (let i = 0; i < bars; i++) for (let k = 0; k < tall; k++) for (let z = 0; z < 2; z++) {
    cells.push({ slot: b.add((i - (bars - 1) / 2) * 1.5, 0, z * 1.02 - 0.5, 1, 1, 0.98, WHITE), bar: i, k });
  }
  const shape = b.build({ width: 44, height: 26, center: [0, 0, 0], floor: -12.4, yaw: -0.42, pitch: 0.14, sweep: 0.45, float: true });
  const slots = cells.map((cell) => shape.order[cell.slot]);
  const paint = (time: number) => {
    cells.forEach(({ bar, k }, n) => {
      const u = bar / (bars - 1);
      const swell = Math.sin(Math.PI * u) ** 0.8;
      const beat = 0.5 + 0.5 * Math.sin(bar * 1.7 + time * 3.1) * Math.sin(bar * 0.63 - time * 2.3);
      const height = 1.6 + 21 * swell * (0.22 + 0.78 * beat);
      const step = height / tall;
      const o = slots[n] * 9;
      shape.form[o + 1] = (k - (tall - 1) / 2) * step;
      shape.form[o + 4] = step * 0.94;
      const loud = height > 17;
      shape.color.set(loud ? YELLOW : WHITE, slots[n] * 3);
    });
  };
  paint(0);
  return { ...shape, animate: paint };
}

/* ---------- spam: the real test set, one block a message ---------- */
const BIN = 0.13;
const LANES = 5;
const spamX = (score: number) => Math.max(-22.5, Math.min(22.5, (score / BIN) * 1.04));

function spam(): Shape & { place: (score: number | null) => void } {
  const b = new Builder();
  const bins = new Map<number, number[]>();
  spamTest.s.forEach((score, i) => {
    const bin = Math.floor(score / 100 / BIN);
    bins.set(bin, [...(bins.get(bin) ?? []), i]);
  });
  const isSpam = (i: number) => spamTest.y[i] === '1';
  const height = new Map<number, number>();
  for (const [bin, items] of bins) {
    // The model's mistakes go on top, at the front, where they can be seen.
    const wrong = (i: number) => (isSpam(i) !== spamTest.s[i] > 0 ? 1 : 0);
    items.sort((p, q) => wrong(p) - wrong(q));
    items.forEach((i, n) => {
      const y = Math.floor(n / LANES), z = n % LANES;
      b.add((bin + 0.5) * 1.04, y + 0.5, z - (LANES - 1) / 2, 0.93, 0.93, 0.93, isSpam(i) ? RED : BLUE);
    });
    height.set(bin, Math.ceil(items.length / LANES));
  }
  for (let i = -23; i < 23; i++) for (let z = 0; z < 7; z++) b.add((i + 0.5) * 1.04, -0.22, z - 3, 1.0, 0.36, 0.96, WHITE);
  // The boundary the model learned.
  for (let k = 0; k < 24; k++) for (const z of [-3.6, 3.6]) b.add(0, k * 0.98 + 0.4, z, 0.3, 0.94, 0.3, INK);
  for (let z = -3; z <= 3; z++) b.add(0, 23.6, z * 1.02, 0.3, 0.3, 0.98, INK);
  const yours = b.add(0, 27, 0, 0, 0, 0, YELLOW);
  const shape = b.build({
    width: 50, height: 33, center: [0, 11.5, 0], floor: -0.42, yaw: 0.34, pitch: 0.2, sweep: -0.62,
    tags: [
      { text: 'Normal', at: [-14, -2.6, 4] },
      { text: 'Spam', at: [12.5, -2.6, 4], tone: 'red' },
      { text: 'Your message', at: [0, 0, 0], tone: 'yellow' },
    ],
  });
  const slot = shape.order[yours] * 9;
  const tag = shape.tags![2];
  const place = (score: number | null) => {
    if (score === null) {
      shape.form.fill(0, slot + 3, slot + 6);
      tag.text = '';
      return;
    }
    const x = spamX(score);
    const near = Math.floor(x / 1.04);
    const top = Math.max(0, ...[-1, 0, 1].map((d) => height.get(near + d) ?? 0));
    shape.form.set([x, top + 1.5, 0, 2.6, 2.6, 2.6], slot);
    tag.text = 'Your message';
    tag.at = [x, top + 4.6, 0];
  };
  place(null);
  return { ...shape, place };
}

/* ---------- fraud: a field of payments at the real rate ---------- */
function fraud(): Shape {
  const b = new Builder();
  const cols = 66;
  const hits = new Set([[-15, -9], [-10, 5], [3, -12], [7, 0], [14, -6]].map(([x, z]) => (z + 22) * cols + x + cols / 2));
  if (hits.size !== FRAUDS) throw new Error('The field must show the real fraud rate');
  const at: { x: number; z: number; hit: boolean }[] = [];
  for (let i = 0; i < COUNT; i++) {
    const x = (i % cols) - (cols - 1) / 2, z = Math.floor(i / cols) - 22;
    at.push({ x, z, hit: hits.has(i) });
    b.add(x, 0, z, 0.86, 0.5, 0.86, SLATE, i);
  }
  const shape = b.build({ width: 42, height: 17, center: [0, -1, 0], floor: -0.6, yaw: 0.42, pitch: 0.42, sweep: -0.4, tags: [{ text: 'Fraud', at: [0, 6, 0], tone: 'red' }] }, false);
  const first = at.findIndex((p) => p.hit && p.z === 0);
  shape.tags![0].at = [at[first].x, 6.6, at[first].z];
  const paint = (time: number, since: number) => {
    // A scan crosses the field. Frauds stand up once it has passed them.
    const scan = -44 + since * 26;
    const again = ((since * 9 + 20) % 150) - 60;
    for (let i = 0; i < COUNT; i++) {
      const { x, z, hit } = at[i];
      const d = Math.min(Math.abs(x - scan + z * 0.25), Math.abs(x - again + z * 0.25));
      const lift = Math.max(0, 1 - d / 2.4);
      const swell = Math.sin(x * 0.19 + time * 0.7) * Math.cos(z * 0.23 - time * 0.5);
      const up = hit && x + z * 0.25 < scan;
      const h = up ? 5.4 : 0.75 + swell * 0.4 + lift * 0.9;
      shape.form[i * 9 + 1] = h / 2 - 0.4;
      shape.form[i * 9 + 4] = h;
      const c = up ? RED : lift > 0.35 ? PALE : SLATE;
      shape.color.set(c, i * 3);
    }
  };
  paint(0, 0);
  return { ...shape, animate: paint };
}

/* ---------- speech: 2.4 seconds of a real sentence, pitch by time ---------- */
function speechGrid(): Shape {
  const b = new Builder();
  const { w, h } = speech;
  const values = Uint8Array.from(atob(speech.d), (c) => c.charCodeAt(0));
  const cells: { x: number; v: number }[] = [];
  const mix = (p: RGB, q: RGB, t: number): RGB => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const ramp = (v: number) => (v < 0.45 ? mix(DEEP, PALE, v / 0.45) : v < 0.72 ? mix(PALE, WHITE, (v - 0.45) / 0.27) : mix(WHITE, YELLOW, Math.min(1, (v - 0.72) / 0.1)));
  for (let t = 0; t < w; t++) for (let f = 0; f < h; f++) {
    const v = values[t * h + f] / 255;
    cells.push({ x: t, v });
    b.add((t - (w - 1) / 2) * 0.8, 0, ((h - 1) / 2 - f) * 0.8, 0.74, 1, 0.74, ramp(v), t * h + f);
  }
  const shape = b.build({ width: 52, height: 34, center: [0, 1.5, 0], floor: -0.5, yaw: -0.62, pitch: 0.56, sweep: 0.6 }, false);
  const paint = (time: number, since: number) => {
    const head = ((time * 15) % (w + 24)) - 6;
    const open = Math.min(1, since / 1.6);
    cells.forEach(({ x, v }, n) => {
      const near = Math.max(0, 1 - Math.abs(x - head) / 3.2);
      const height = 0.4 + v ** 1.7 * 9.5 * (0.35 + 0.65 * open) * (1 + near * 0.32);
      const o = shape.order[n] * 9;
      shape.form[o + 1] = height / 2 - 0.4;
      shape.form[o + 4] = height;
    });
  };
  paint(0, 0);
  return { ...shape, animate: paint };
}

/* ---------- apps: two phones ---------- */
function phones(): Shape {
  const b = new Builder();
  const phone = (cx: number, cz: number, turn: number, screen: (i: number, j: number) => RGB | null, lift: (i: number, j: number) => number) => {
    const W = 15, H = 30;
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const put = (x: number, y: number, z: number, d: number, c: RGB) => b.add(cx + x * cos + z * sin, y, cz - x * sin + z * cos, 0.95, 0.95, d, c, cx + x, [0, turn, 0]);
    for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
      if (Math.min(i, W - 1 - i) + Math.min(j, H - 1 - j) < 1) continue;
      const x = i - (W - 1) / 2, y = j - (H - 1) / 2;
      const edge = i === 0 || j === 0 || i === W - 1 || j === H - 1;
      put(x, y, 0, 1.4, INK);
      const c = edge ? INK : screen(i, H - 1 - j) ?? WHITE;
      put(x, y, (edge ? 1.05 : 0.95) + (edge ? 0 : lift(i, H - 1 - j)), 0.7, c);
    }
  };
  // A goal list: three rows with a tick box, then a streak.
  const goal = (i: number, j: number): RGB | null => {
    if (j >= 2 && j <= 4 && i >= 2 && i <= 9) return INK;
    for (const [row, done] of [[7, 1], [12, 1], [17, 0]]) {
      if (j >= row && j < row + 3) {
        if (i >= 2 && i <= 4) return done ? BLUE : PALE;
        if (i >= 6 && i <= 12 && j === row + 1) return done ? PALE : SLATE;
      }
    }
    if (j >= 23 && j <= 25 && i >= 2 && i <= 12) return i <= 9 ? YELLOW : PALE;
    return null;
  };
  // A mileage chart above a service list.
  const bars = [3, 5, 4, 7, 6, 9];
  const chart = (i: number, j: number): RGB | null => {
    const n = Math.floor((i - 1.5) / 2);
    if (i >= 2 && i <= 12 && n >= 0 && n < 6 && (i - 2) % 2 === 0 && j <= 14 && j > 14 - bars[(i - 2) / 2]) return i === 12 ? RED : BLUE;
    if ([18, 21, 24].includes(j) && i >= 2 && i <= 12) return i <= 3 ? YELLOW : PALE;
    return null;
  };
  const pop = (paint: (i: number, j: number) => RGB | null) => (i: number, j: number) => (paint(i, j) ? 0.5 : 0);
  phone(-9.2, 0, 0.3, goal, pop(goal));
  phone(9.2, -2, -0.22, chart, pop(chart));
  return b.build({ width: 40, height: 35, center: [0, 0, 0], floor: -15.6, yaw: -0.3, pitch: 0.12, sweep: 0.55 });
}

/* ---------- game: a controller ---------- */
function controller(): Shape {
  const b = new Builder();
  const S = 0.7;
  // Below 1 is inside. Two tilted grips joined by a rounded body.
  const outline = (x: number, y: number) => {
    const ax = Math.abs(x);
    const body = (ax / 15.5) ** 4 + (Math.abs(y - 2) / 6) ** 4;
    const gx = ax - 12.6, gy = y + 2.6, c = Math.cos(0.3), s = Math.sin(0.3);
    const grip = ((gx * c + gy * s) / 5.3) ** 2 + ((gy * c - gx * s) / 10.4) ** 2;
    return Math.min(body, grip);
  };
  const near = (x: number, y: number, cx: number, cy: number, r: number) => (x - cx) ** 2 + (y - cy) ** 2 < r * r;
  for (let i = -28; i <= 28; i++) for (let j = -19; j <= 12; j++) {
    const x = i * S, y = j * S, at = outline(x, y);
    if (at >= 1) continue;
    const size = S * 0.95;
    const dome = Math.sqrt(1 - at) * 2.1;
    b.add(x, y, 0, size, size, 1.6 + dome, WHITE);
    let c: RGB | null = null, z = 1.1 + dome / 2, d = 0.5;
    if ((Math.abs(x + 11.2) < 1.1 && Math.abs(y - 3.5) < 3.2) || (Math.abs(y - 3.5) < 1.1 && Math.abs(x + 11.2) < 3.2)) { c = INK; z = 2.6; d = 1.2; }
    for (const [bx, by, color] of [[11.2, 6.3, YELLOW], [11.2, 0.7, BLUE], [8.4, 3.5, DEEP], [14, 3.5, RED]] as const) {
      if (near(x, y, bx, by, 1.6)) { c = color; z = 2.8; d = 1.2; }
    }
    for (const sx of [-5.6, 5.6]) {
      if (near(x, y, sx, -1.4, 3)) { c = INK; z = 2.2; d = 1; }
      if (near(x, y, sx, -1.4, 2.25)) { c = SLATE; z = 3.7; d = 1.3; }
    }
    if (Math.abs(x) < 2.2 && Math.abs(y - 5) < 0.6) { c = PALE; z = 2.4; d = 0.8; }
    if (c) b.add(x, y, z, size, size, d, c);
  }
  return b.build({ width: 42, height: 26, center: [0, -1.5, 1], floor: -14, yaw: 0.45, pitch: 0.22, sweep: -0.6, float: true });
}

/* ---------- closing: the name, sampled from the page's own typeface ---------- */
function name(): Shape {
  const b = new Builder();
  const canvas = document.createElement('canvas');
  const W = (canvas.width = 84), H = (canvas.height = 28);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.font = "800 27px 'Archivo Variable', sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('OMAR', W / 2, 23.5, W - 2);
  const { data } = ctx.getImageData(0, 0, W, H);
  let left = W, right = 0;
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
    if (data[(j * W + i) * 4 + 3] < 128) continue;
    left = Math.min(left, i); right = Math.max(right, i);
    for (let z = 0; z < 3; z++) if (b.blocks.length < COUNT) b.add(i - W / 2, 14 - j, (z - 1) * 1.6, 0.95, 0.95, 1.52, z === 2 ? WHITE : PALE);
  }
  return b.build({ width: right - left + 6, height: 26, center: [(left + right) / 2 - W / 2, 0.5, 0], floor: -9.6, yaw: 0.36, pitch: 0.2, sweep: -0.6 });
}

export const makeShapes = { envelope, card, voice, spam, fraud, speech: speechGrid, phones, controller, name };
export type ShapeName = keyof typeof makeShapes;
export type SpamShape = ReturnType<typeof spam>;
