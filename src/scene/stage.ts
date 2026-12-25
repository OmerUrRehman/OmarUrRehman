/**
 * One fixed canvas behind the text. The same blocks rebuild into whatever shape
 * the section in view asks for with data-shape, and go where data-place says.
 */
import { box, lookAt, multiply, perspective, Renderer } from './gl';
import { COUNT, makeShapes, type Shape, type ShapeName, type SpamShape } from './shapes';

type Vec3 = [number, number, number];
/** Centre (in screen halves) and share of the screen the shape may fill. */
const PLACES = {
  right: { wide: [0.46, 0, 0.5, 0.78], narrow: [0, 0.3, 0.88, 0.5] },
  left: { wide: [-0.46, 0, 0.5, 0.72], narrow: [0, 0.3, 0.92, 0.5] },
  hero: { wide: [0.5, 0.04, 0.47, 0.78], narrow: [0, 0.34, 0.86, 0.42] },
  low: { wide: [0, -0.52, 1.12, 0.62], narrow: [0, -0.46, 1.16, 0.5] },
  top: { wide: [0, 0.34, 0.6, 0.5], narrow: [0, 0.36, 0.92, 0.4] },
} as const;
type Place = keyof typeof PLACES;

const TAN = Math.tan((26 * Math.PI) / 360);
const SUN: Vec3 = (() => { const v = [-0.5, 0.9, 0.72], l = Math.hypot(...v); return v.map((q) => q / l) as Vec3; })();
const ease = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);

export class Stage {
  private renderer: Renderer;
  private shapes = new Map<ShapeName, Shape>();
  private shape!: Shape;
  private current?: ShapeName;
  private changed = 0;
  private data = new Float32Array(COUNT * 12); // position, size, turn, colour
  private speed = new Float32Array(COUNT * 3);
  private leave = new Float32Array(COUNT);
  private toss = new Float32Array(COUNT * 2);
  private view = { x: 0, y: 0, w: 0.5, h: 0.7, yaw: 0, pitch: 0.2, width: 40, height: 26, cx: 0, cy: 0, cz: 0, floor: -12, bounce: [0, 0, 0] as Vec3 };
  private fresh = true;
  private pointer = { x: 0, y: 0, sx: 0, sy: 0, live: false };
  private last = 0;
  private slow = 0;
  private frames = 0;
  private ratio: number;
  private running = false;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private tags: HTMLElement;
  private sections: HTMLElement[];

  constructor(private canvas: HTMLCanvasElement) {
    const small = innerWidth < 760;
    this.ratio = Math.min(devicePixelRatio, small ? 1.6 : 1.75);
    this.renderer = new Renderer(canvas, COUNT, small ? 1024 : 2048);
    this.sections = [...document.querySelectorAll<HTMLElement>('[data-shape]')];
    this.tags = document.createElement('div');
    this.tags.className = 'tags';
    this.tags.setAttribute('aria-hidden', 'true');
    canvas.after(this.tags);
    for (let i = 0; i < COUNT; i++) {
      this.toss[i * 2] = Math.random() * 2 - 1;
      this.toss[i * 2 + 1] = Math.random();
    }
    addEventListener('resize', this.wake);
    addEventListener('scroll', this.wake, { passive: true });
    document.addEventListener('visibilitychange', this.wake);
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.pointer.x = (e.clientX / innerWidth) * 2 - 1;
      this.pointer.y = 1 - (e.clientY / innerHeight) * 2;
      this.pointer.live = true;
      this.wake();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { this.pointer.live = false; });
    canvas.addEventListener('webglcontextlost', () => { this.running = true; canvas.hidden = true; this.tags.hidden = true; });
    this.wake();
  }

  /** Show another shape in one section. */
  show(section: HTMLElement, name: ShapeName) {
    section.dataset.shape = name;
    this.wake();
  }

  placeMessage(score: number | null) {
    (this.get('spam') as SpamShape).place(score);
    if (this.current === 'spam') this.label();
    this.wake();
  }

  /** Build the remaining shapes while the page is idle, so scrolling never waits for one. */
  prepare() {
    const idle = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 120));
    const next = () => {
      const name = (Object.keys(makeShapes) as ShapeName[]).find((key) => !this.shapes.has(key));
      if (!name) return;
      this.get(name);
      idle(next);
    };
    idle(next);
  }

  private get(name: ShapeName) {
    let shape = this.shapes.get(name);
    if (!shape) this.shapes.set(name, (shape = makeShapes[name]()));
    return shape;
  }

  /** The section that holds the middle of the screen, or the nearest one still visible. */
  private active() {
    let best: { el: HTMLElement; rect: DOMRect } | undefined, distance = Infinity;
    for (const el of this.sections) {
      if ('wide' in el.dataset && innerWidth < 960) continue; // no room for a shape there on phones
      const rect = el.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= innerHeight) continue;
      const d = Math.max(rect.top - innerHeight * 0.55, innerHeight * 0.45 - rect.bottom, 0);
      if (d < distance) { distance = d; best = { el, rect }; }
    }
    return best;
  }

  private label() {
    this.tags.replaceChildren(...(this.shape.tags ?? []).map((tag) => {
      const el = document.createElement('span');
      el.textContent = tag.text;
      if (tag.tone) el.dataset.tone = tag.tone;
      return el;
    }));
  }

  private change(name: ShapeName, now: number) {
    this.current = name;
    this.shape = this.get(name);
    this.changed = now;
    this.label();
    const { form } = this.shape;
    if (this.fresh && !this.still) {
      // First view: the blocks drop in.
      for (let i = 0; i < COUNT; i++) {
        this.data[i * 12] = form[i * 9] * 1.5 + this.toss[i * 2] * 7;
        this.data[i * 12 + 1] = 20 + this.toss[i * 2 + 1] * 26;
        this.data[i * 12 + 2] = this.toss[(i * 2 + 7) % (COUNT * 2)] * 9;
        this.data.set(this.shape.color.subarray(i * 3, i * 3 + 3), i * 12 + 9);
      }
    }
    for (let i = 0; i < COUNT; i++) this.leave[i] = now + (this.fresh ? 0.1 : 0) + (i / COUNT) * 0.38 + this.toss[i * 2 + 1] * 0.22;
    if (this.still) this.leave.fill(0);
  }

  wake = () => {
    if (this.running || document.hidden) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.tick);
  };

  private tick = (stamp: number) => {
    this.running = false;
    const found = this.active();
    this.canvas.classList.toggle('is-on', !!found);
    this.tags.classList.toggle('is-on', !!found);
    if (!found || document.hidden || this.canvas.hidden) return;
    const elapsed = Math.max(0, stamp - this.last);
    this.last = stamp;
    const dt = Math.min(elapsed / 1000, 1 / 30);
    const now = stamp / 1000;

    const { el, rect } = found;
    const wanted = el.dataset.shape as ShapeName;
    if (wanted !== this.current) this.change(wanted, now);
    const first = this.fresh;
    this.adapt(elapsed);
    this.resize();
    this.follow(el, rect, dt);
    this.move(now, first && this.still ? 1 : dt);
    const progress = Math.max(0, Math.min(1, (innerHeight * 0.5 - rect.top) / Math.max(rect.height, 1)));
    this.look(el, progress, now, dt);
    this.fresh = false;
    if (!this.still) this.wakeNext();
  };

  private wakeNext() {
    this.running = true;
    requestAnimationFrame(this.tick);
  }

  /** Lower the resolution if this device cannot keep up. */
  private adapt(ms: number) {
    if (ms < 1 || ms > 200) return;
    this.frames++;
    this.slow += ms > 21 ? 1 : 0;
    if (this.frames < 50) return;
    if (this.slow > 20 && this.ratio > 0.8) this.ratio = Math.max(0.8, this.ratio * 0.78);
    this.frames = this.slow = 0;
  }

  private wide = 1;
  private tall = 1;
  private resize() {
    this.wide = this.canvas.clientWidth || innerWidth;
    this.tall = this.canvas.clientHeight || innerHeight;
    const w = Math.round(this.canvas.clientWidth * this.ratio), h = Math.round(this.canvas.clientHeight * this.ratio);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }

  private move(now: number, dt: number) {
    const { data, speed, leave, toss, still } = this;
    const { form, color, animate } = this.shape;
    if (!still) animate?.(now, now - this.changed);
    else animate?.(1, 60);
    const quick = ease(dt, 9), tint = ease(dt, 6);
    // Spring towards the target. 1 - e^(-kt) keeps it steady at any frame rate.
    const k = 52, damp = Math.exp(-11.5 * dt);
    const push = this.ray();
    for (let i = 0; i < COUNT; i++) {
      const o = i * 12, t = i * 9, s = i * 3;
      if (still) {
        for (let a = 0; a < 9; a++) data[o + a] = form[t + a];
        for (let a = 0; a < 3; a++) data[o + 9 + a] = color[s + a];
        continue;
      }
      if (now < leave[i]) continue;
      let tx = form[t], ty = form[t + 1], tz = form[t + 2];
      if (push) {
        // Blocks near the pointer move aside.
        const { eye, dir } = push;
        const px = tx - eye[0], py = ty - eye[1], pz = tz - eye[2];
        const along = px * dir[0] + py * dir[1] + pz * dir[2];
        const ox = px - dir[0] * along, oy = py - dir[1] * along, oz = pz - dir[2] * along;
        const d2 = ox * ox + oy * oy + oz * oz;
        if (d2 < 16) {
          const d = Math.sqrt(d2) || 1, f = (1 - d / 4) ** 2 * push.force;
          tx += (ox / d) * f * 1.6 - dir[0] * f * 2.4;
          ty += (oy / d) * f * 1.6 - dir[1] * f * 2.4;
          tz += (oz / d) * f * 1.6 - dir[2] * f * 2.4;
        }
      }
      speed[s] = (speed[s] + (tx - data[o]) * k * dt) * damp;
      speed[s + 1] = (speed[s + 1] + (ty - data[o + 1]) * k * dt) * damp;
      speed[s + 2] = (speed[s + 2] + (tz - data[o + 2]) * k * dt) * damp;
      data[o] += speed[s] * dt;
      data[o + 1] += speed[s + 1] * dt;
      data[o + 2] += speed[s + 2] * dt;
      for (let a = 3; a < 6; a++) data[o + a] += (form[t + a] - data[o + a]) * quick;
      // A block tumbles while it travels and lands square.
      const rush = Math.min(1.6, Math.abs(speed[s]) + Math.abs(speed[s + 1]) + Math.abs(speed[s + 2]) > 5 ? (Math.abs(speed[s]) + Math.abs(speed[s + 1]) + Math.abs(speed[s + 2]) - 5) * 0.035 : 0);
      data[o + 6] += (form[t + 6] + rush * toss[i * 2] - data[o + 6]) * quick;
      data[o + 7] += (form[t + 7] + rush * (toss[i * 2 + 1] - 0.5) * 2 - data[o + 7]) * quick;
      data[o + 8] += (form[t + 8] - rush * toss[i * 2] - data[o + 8]) * quick;
      for (let a = 0; a < 3; a++) data[o + 9 + a] += (color[s + a] - data[o + 9 + a]) * tint;
    }
  }

  private slide = 0;
  private carry = 0;
  private section?: HTMLElement;
  /**
   * Shapes stay in place while the text scrolls past them. Where text would cross one,
   * the shape scrolls with its section instead: data-rise on the way in, data-leave on the way out.
   */
  private follow(el: HTMLElement, rect: DOMRect, dt: number) {
    const narrow = innerWidth < 960;
    const below = narrow || 'rise' in el.dataset ? Math.max(0, rect.top) : 0;
    const above = el.dataset.leave === 'phone' ? (narrow ? Math.max(0, -rect.top) : 0) : 'leave' in el.dataset && !narrow ? Math.max(0, innerHeight - rect.bottom) : 0;
    const goal = ((above - below) * 2) / this.tall;
    if (this.section !== el) {
      this.carry = this.section && !this.still ? this.slide - goal : 0;
      this.section = el;
    }
    this.carry *= 1 - ease(dt, 5);
    this.slide = goal + this.carry;
  }

  private eye: Vec3 = [0, 0, 60];
  private to: Vec3 = [0, 0, 0];
  private ray() {
    const { pointer, view } = this;
    if (!pointer.live || this.fresh) return null;
    const aspect = this.wide / this.tall;
    const f = [this.to[0] - this.eye[0], this.to[1] - this.eye[1], this.to[2] - this.eye[2]];
    const l = Math.hypot(...f);
    const z = f.map((q) => q / l);
    const m = Math.hypot(z[0], z[2]) || 1;
    const x = [-z[2] / m, 0, z[0] / m];
    const y = [x[1] * z[2] - x[2] * z[1], x[2] * z[0] - x[0] * z[2], x[0] * z[1] - x[1] * z[0]];
    const a = (pointer.sx - view.x) * TAN * aspect, b = (pointer.sy - view.y - this.slide) * TAN;
    const d = [0, 1, 2].map((k) => z[k] + x[k] * a + y[k] * b);
    const n = Math.hypot(...d);
    return { eye: this.eye, dir: d.map((q) => q / n) as Vec3, force: 1.5 };
  }

  private look(el: HTMLElement, progress: number, now: number, dt: number) {
    const { shape, view: v, pointer: p } = this;
    const aspect = this.wide / this.tall;
    const narrow = innerWidth < 960;
    const [x, y, w, h] = PLACES[(el.dataset.place ?? 'right') as Place][narrow ? 'narrow' : 'wide'];
    const t = this.fresh || this.still ? 1 : ease(dt, 3.4);
    const q = this.fresh || this.still ? 1 : ease(dt, 6);
    p.sx += (p.x - p.sx) * ease(dt, 9); p.sy += (p.y - p.sy) * ease(dt, 9);
    const sway = this.still ? 0 : Math.sin(now * 0.5) * 0.07;
    const goal = {
      x, y, w, h, width: shape.width, height: shape.height, cx: shape.center[0], cy: shape.center[1], cz: shape.center[2], floor: shape.floor,
      yaw: shape.yaw + shape.sweep * (this.still ? 0.3 : progress) + sway + (this.still ? 0 : p.sx * 0.1),
      pitch: shape.pitch - (this.still ? 0 : p.sy * 0.05),
    };
    for (const key of Object.keys(goal) as (keyof typeof goal)[]) v[key] += (goal[key] - v[key]) * (key === 'yaw' || key === 'pitch' ? q : t);
    const bounce = (el.dataset.bounce ?? '0.02 0.05 0.75').split(' ').map(Number);
    for (let i = 0; i < 3; i++) v.bounce[i] += (bounce[i] - v.bounce[i]) * t;

    const distance = Math.max(v.width / (2 * TAN * aspect * v.w), v.height / (2 * TAN * v.h));
    const bob = shape.float && !this.still ? Math.sin(now * 1.1) * 0.35 : 0;
    this.to = [v.cx, v.cy - bob, v.cz];
    this.eye = [
      v.cx + Math.sin(v.yaw) * Math.cos(v.pitch) * distance,
      v.cy - bob + Math.sin(v.pitch) * distance,
      v.cz + Math.cos(v.yaw) * Math.cos(v.pitch) * distance,
    ];
    const view = multiply(perspective(TAN, aspect, distance * 0.2, distance * 3), lookAt(this.eye, this.to));
    const reach = Math.max(v.width, v.height) * 0.78;
    const light = multiply(box(reach, 1, reach * 5), lookAt([v.cx + SUN[0] * reach * 2.5, v.cy + SUN[1] * reach * 2.5, v.cz + SUN[2] * reach * 2.5], [v.cx, v.cy, v.cz]));
    this.renderer.draw(this.data, {
      view, light, shift: [v.x, v.y + this.slide], eye: this.eye, sun: SUN, bounce: v.bounce,
      floor: [v.cx, v.floor, v.cz, reach * 1.5], dark: Number(el.dataset.dark ?? 0.34),
    });
    // Labels only show while their section fills the screen, so they never cover another one's text.
    const area = el.getBoundingClientRect();
    this.put(view, now, area.top < this.tall * 0.35 && area.bottom > this.tall * 0.8);
  }

  /** Keep the HTML labels on their blocks. */
  private put(m: Float32Array, now: number, clear: boolean) {
    const shown = clear && (this.still || now - this.changed > 1.3);
    (this.shape.tags ?? []).forEach((tag, i) => {
      const el = this.tags.children[i] as HTMLElement | undefined;
      if (!el) return;
      const [x, y, z] = tag.at;
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      const sx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w + this.view.x;
      const sy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w + this.view.y + this.slide;
      if (el.textContent !== tag.text) el.textContent = tag.text;
      el.style.opacity = shown && tag.text ? '1' : '0';
      el.style.transform = `translate(${((sx + 1) / 2) * this.wide}px, ${((1 - sy) / 2) * this.tall}px) translate(-50%, -50%)`;
    });
  }
}
