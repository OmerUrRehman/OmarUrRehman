// Direction the wool is lying in, painted by the pointer.
export const paint = (w, h) => {
  const X = new Float32Array(w * h),
    Y = new Float32Array(w * h),
    D = new Uint8Array(w * h * 4);
  const dab = (u, v, dx, dy, r, a = 0.5) => {
    const x = u * w,
      y = v * h;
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
    path(P, r) {
      for (let i = 1; i < P.length; i++) line(...P[i - 1], ...P[i], r);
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
