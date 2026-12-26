// Every carpet lies on one floor. A station = where the camera stops, in local coordinates around its own carpet.
export const arc = (x, y, r, a, b, n = 24, sy = 1.6) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = a + ((b - a) * i) / n;
    return [x + r * Math.cos(t), y + r * sy * Math.sin(t)];
  });
const ROLL = [0.2, 0.25, 0.18, 0.23, 0.2, 0.26, 0.19, 0.23];
export const PX = 0.96;
export const projRugs = (open) =>
  Array.from({ length: 8 }, (_, i) => ({
    tex: 'p' + i,
    lay: 8,
    size: [0.84, 2.322],
    off: [(i - 3.5) * PX, -0.02, 0],
    fold: 0,
    seed: i * 3.1,
    pile: 0.03,
    roll: ROLL[i] + (1 - ROLL[i]) * (open?.[i] || 0),
    rollR: 0.13,
  }));
const box = (o) => {
  const l = o.roll > 0.985 ? o.size[1] : o.roll * o.size[1] + 0.2;
  return [o.off[0], o.off[1] + o.size[1] / 2 - l / 2, o.size[0] / 2 - 0.02, l / 2 - 0.03];
};
export const stations = {
  hero: {
    at0: [0, 0],
    near: [0.25, -1.28, 0.62],
    cam: [-0.3, -3.85, 3.85],
    at: [0.03, -0.17, 0],
    up: [0.02, 1, 0],
    fov: 0.7,
    spot: [-1.1, 0.5, 1.5, 3.1],
    sun: [-0.9, 0.5, 0.36],
    boxes: [[0, 0, 3, 1.6]],
    rugs: [{ tex: 'hero', lay: 14, size: [6.1, 3.55], fold: 0.3, seed: 4.3, pile: 0.05 }],
    m: {
      cam: [-0.08, -4.2, 5.5],
      at: [0, -0.55, 0],
      fov: 0.78,
      rugs: [{ tex: 'heroP', lay: 14, size: [2.5, 4.3], fold: 0.2, seed: 4.3, pile: 0.04 }],
      boxes: [[0, 0, 1.2, 2.1]],
    },
  },
  runner: {
    at0: [0.9, -4.7],
    cam: [0, -1.5, 6.2],
    at: [0, -0.13, 0],
    up: [0, 1, 0],
    fov: 0.58,
    spot: [-0.4, 0.4, 3.4, 3.2],
    sun: [-0.75, 0.55, 0.42],
    boxes: [[0, 0, 2.95, 0.74]],
    rugs: [{ tex: 'runner', lay: 9, size: [1.55, 6.09], rot: Math.PI / 2, fold: 0.12, seed: 2.5, pile: 0.03, rollR: 0.2, rollable: 1 }],
    l: { cam: [0, -2.1, 5.5], at: [0, -0.42, 0] },
    m: {
      cam: [0, -0.9, 9.6],
      at: [0, 0.3, 0],
      fov: 0.7,
      spot: [0, 0.4, 4.2, 3.4],
      boxes: [[0, 0, 0.46, 2.86]],
      rugs: [{ tex: 'runner', lay: 9, size: [1, 5.8], fold: 0.05, seed: 2.5, pile: 0.03, rollR: 0.16, rollable: 1 }],
    },
  },
  fraud: {
    near: [0.1, -0.35, 0.55],
    at0: [-0.7, -9.6],
    cam: [-0.55, -2.8, 4.15],
    at: [-1.22, -0.1, 0],
    up: [0.12, 1, 0],
    fov: 0.74,
    spot: [0.6, 0.4, 1.5, 2.8],
    sun: [-0.8, 0.4, 0.45],
    boxes: [[0, 0, 1.6, 2.4]],
    rugs: [{ tex: 'fraud', lay: 11, size: [3.3, 4.95], fold: 0.09, seed: 0.6, pile: 0.035, threads: 1 }],
    m: { cam: [-0.2, -5.2, 7.2], at: [0, -2.55, 0], fov: 0.74 },
  },
  spam: {
    near: [1.35, -0.1, 1.25],
    at0: [1.0, -15.4],
    cam: [1.75, -2.0, 1.55],
    at: [1.0, -0.08, 0],
    up: [0, 1, 0],
    fov: 0.66,
    spot: [1.75, 0.0, 0.75, 1.7],
    sun: [-0.7, 0.6, 0.5],
    rugs: [{ tex: 'spam', lay: 34, lean: [0.4, -0.35], size: [4.4, 2.44], fold: 0.1, seed: 3.3, pile: 0.13, fib: 11 }],
    boxes: [[0, 0, 2.1, 1.1]],
    m: { cam: [1.7, -2.75, 2.5], at: [1.35, -0.42, 0], fov: 0.66 },
  },
  voice: {
    near: [0.6, -0.3, 1.2],
    at0: [-0.8, -19.9],
    cam: [0.2, -2.9, 1.9],
    at: [0, 0.1, 0],
    up: [0, 1, 0],
    fov: 0.62,
    spot: [1.75, -0.7, 0.8, 2.5],
    sun: [-0.9, 0.3, 0.36],
    boxes: [[0, 0, 3.1, 1.6]],
    rugs: [{ tex: 'voice', lay: 26, size: [6.4, 3.43], fold: 0.2, seed: 6.3, pile: 0.13 }],
    m: { cam: [2.0, -4.1, 2.7], at: [1.8, -1.25, 0], fov: 0.66, spot: [1.9, -0.6, 1.6, 2.6] },
  },
  projects: {
    at0: [0, -25],
    cam: [0, -0.95, 7.95],
    at: [0, 0.16, 0],
    up: [0, 1, 0],
    fov: 0.565,
    spot: [0, 0.7, 3.4, 3.2],
    sun: [-0.6, 0.62, 0.5],
    soft: 0.16,
    floorZ: -0.01,
    rugs: 'proj',
    m: { cam: [0, -2.4, 9.3], at: [0, -1.2, 0], fov: 0.62 },
  },
  how: {
    at0: [0.6, -30.2],
    cam: [0.1, -3.6, 3.7],
    at: [0, -0.02, 0],
    up: [0, 1, 0],
    fov: 0.62,
    spot: [-0.6, 1, 1.8, 2.8],
    sun: [-0.75, 0.1, 0.6],
    boxes: [[0, 1.3, 2.6, 1.1]],
    rugs: [{ tex: 'gold', lay: 10, size: [5.6, 5.09], fold: 0.06, seed: 8, pile: 0.045, roll: 0.36, rollR: 0.3, rollBox: 1 }],
    m: { cam: [0.1, -3.4, 4.4], at: [0, -0.1, 0], fov: 0.7 },
  },
  time: {
    at0: [-0.4, -34.3],
    cam: [-1.5, -0.6, 8.1],
    at: [-1.5, 0.12, 0],
    up: [0, 1, 0],
    fov: 0.56,
    spot: [-0.4, 0.6, 2.6, 2.8],
    sun: [-0.7, 0.5, 0.5],
    soft: 0.15,
    boxes: [[0, 0, 1.98, 1.38]],
    rugs: [{ tex: 'time', lay: 8, size: [4, 2.8], fold: 0.03, seed: 1, pile: 0.03 }],
    m: { cam: [0, -3.4, 13.2], at: [0, -2.3, 0], fov: 0.62 },
  },
  open: {
    at0: [0.3, -39.4],
    cam: [0.1, -3.1, 2.9],
    at: [0, -0.35, 0],
    up: [0, 1, 0],
    fov: 0.64,
    spot: [-0.1, 1.0, 1.3, 2.0],
    sun: [-0.8, 0.45, 0.42],
    boxes: [[0, 1, 2.7, 1]],
    rugs: [{ tex: 'open', lay: 14, size: [5.4, 4.27], fold: 0.07, seed: 8, pile: 0.045, woven: 0.47 }],
    m: { cam: [0.1, -3.6, 3.7], at: [0, -0.35, 0], fov: 0.72 },
  },
};
export const shape = (s, tall, short) => (tall && s.m ? { ...s, ...s.m } : short && s.l ? { ...s, ...s.l } : s);
// draw a station's floor boxes + carpets. st = live state {open,roll,woven,amt,dim,t}
export const rugsOf = (s, st = {}) => (s.rugs === 'proj' ? projRugs(st.open) : s.rugs);
export const boxesOf = (s, st = {}) => (s.rugs === 'proj' ? projRugs(st.open).map(box) : s.boxes || []);

// the same gentle folds the shader uses, so a pointer lands on the right knot
export const fold = (r, x, y) => {
  x += r.seed;
  y += r.seed;
  const w = x * 0.55 + y * 1.05 + 0.55 * Math.sin(x * 0.75) + 0.3 * Math.sin(y * 0.9 - x * 0.4);
  let a = Math.sin(w * 1.7);
  a = a > 0 ? a ** 1.5 : -0.35 * (-a) ** 1.2;
  let b = Math.sin(x * 1.6 - y * 1.25 + 1.3 + 0.7 * Math.sin(y * 0.8));
  b = b > 0 ? b ** 2.2 : 0.2 * b;
  return r.fold * (a * 0.62 + b * 0.42);
};
