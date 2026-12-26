// Direction the wool is lying in, painted by the pointer.
export const paint = (w, h) => {
  const X = new Float32Array(w * h),
    Y = new Float32Array(w * h),
    D = new Uint8Array(w * h * 4);
  // the patch touched since it was last asked for, as fractions of the carpet
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1,
    y1 = -1;
  const dab = (u, v, dx, dy, r, a = 0.5) => {
    const x = u * w,
      y = v * h;
    x0 = Math.min(x0, x - r);
    x1 = Math.max(x1, x + r);
    y0 = Math.min(y0, y - r);
    y1 = Math.max(y1, y + r);
    for (let j = Math.max(0, Math.ceil(y - r)); j <= Math.min(h - 1, y + r); j++)
      for (let i = Math.max(0, Math.ceil(x - r)); i <= Math.min(w - 1, x + r); i++) {
        const q = Math.hypot(i - x, j - y) / r;
        if (q > 1) continue;
        const k = j * w + i,
          s = Math.min(1, (1 - q) * 4.5) * a;
        X[k] += (dx - X[k]) * s;
        Y[k] += (dy - Y[k]) * s;
      }
  };
  const line = (a, b, c, d, r, f) => {
    const L = Math.hypot((c - a) * w, (d - b) * h);
    if (L < 0.01) return;
    const n = Math.ceil(L / 2),
      dx = ((c - a) * w) / L,
      dy = ((d - b) * h) / L;
    for (let i = 1; i <= n; i++) dab(a + ((c - a) * i) / n, b + ((d - b) * i) / n, dx, dy, r, f);
  };
  return {
    w,
    h,
    line,
    touched() {
      const b = x1 < 0 ? null : [x0 / w, y0 / h, x1 / w, y1 / h];
      x0 = y0 = 1e9;
      x1 = y1 = -1;
      return b;
    },
    path(P, r) {
      for (let i = 1; i < P.length; i++) line(...P[i - 1], ...P[i], r);
    },
    lay(x, y) {
      X.fill(x);
      Y.fill(y);
    },
    clear() {
      X.fill(0);
      Y.fill(0);
    },
    bytes() {
      for (let i = 0; i < w * h; i++) {
        D[i * 4] = 128 + X[i] * 115;
        D[i * 4 + 1] = 128 + Y[i] * 115;
        D[i * 4 + 3] = 255;
      }
      return D;
    },
  };
};
