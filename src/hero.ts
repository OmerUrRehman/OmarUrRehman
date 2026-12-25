/**
 * The hero: one cloud of points that is first a sound wave, then the Urdu word آواز (voice),
 * then its Roman spelling. Plain WebGL, one draw call.
 */
const VERTEX = `
attribute vec4 seed;   // wave position, height in the wave, two random numbers
attribute vec2 urdu;
attribute vec2 roman;
uniform float time, phase, dpr, dotSize;
uniform vec2 size, scale, centre, pointer, tilt;
varying vec4 colour;

const vec3 MINT = vec3(.56, .88, .77);
const vec3 MIST = vec3(.93, .97, .94);
const vec3 SIGNAL = vec3(1., .42, .24);

float ease(float a, float x) { return smoothstep(a, a + .55, x); }

vec2 wave() {
  float x = seed.x;
  float speech = .5 + .5 * sin(x * 21. + time * 1.1) * sin(x * 8.3 - time * .7);
  float detail = .55 + .45 * sin(x * 73. - time * 2.3);
  float ends = smoothstep(.5, .28, abs(x));
  return vec2(x * 1.12, seed.y * ends * (.02 + .2 * speech * detail));
}

void main() {
  float late = (seed.x + .5) * .32 + seed.z * .13;
  float a = ease(late, phase), b = ease(late, phase - 1.), c = ease(late, phase - 2.);
  vec2 w = wave();
  vec2 p = mix(mix(mix(w, urdu, a), roman, b), w, c);

  float loose = sin(a * 3.1416) + sin(b * 3.1416) + sin(c * 3.1416);
  float angle = seed.w * 6.2832 + time * .6;
  p += vec2(cos(angle), sin(angle)) * loose * (.03 + .1 * seed.z);
  p += vec2(cos(angle * 2.), sin(angle * 1.7)) * .0018;

  float z = (seed.w - .5) * (.1 + .35 * loose);
  float cy = cos(tilt.x), sy = sin(tilt.x), cx = cos(tilt.y), sx = sin(tilt.y);
  vec3 q = vec3(p.x * cy + z * sy, p.y, z * cy - p.x * sy);
  q = vec3(q.x, q.y * cx - q.z * sx, q.z * cx + q.y * sx);
  float depth = 1. / (1. - q.z * .55);

  vec2 px = centre + q.xy * depth * scale;
  vec2 away = px - pointer;
  float reach = 95. * dpr;
  float push = 1. - smoothstep(0., reach, length(away));
  px += normalize(away + .001) * push * push * 42. * dpr;

  gl_Position = vec4(px / size * 2. - 1., 0., 1.);
  gl_PointSize = dotSize * dpr * depth * (.6 + .8 * seed.z);

  vec3 tint = mix(mix(mix(MINT, MIST, a), SIGNAL, b), MINT, c);
  colour = vec4(mix(tint, MIST, push * .7), .42 + .5 * seed.w);
}`;

const FRAGMENT = `
precision mediump float;
varying vec4 colour;
void main() {
  float d = length(gl_PointCoord - .5);
  float alpha = colour.a * smoothstep(.5, .32, d);
  gl_FragColor = vec4(colour.rgb * alpha, alpha);
}`;

/** Random points inside a drawn word, scaled so the word is `width` wide and centred. */
function pointsInWord(text: string, font: string, count: number, width: number, maxHeight: number): Float32Array {
  const canvas = document.createElement('canvas');
  canvas.width = 1400;
  canvas.height = 700;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 700, 350);
  const { data } = ctx.getImageData(0, 0, 1400, 700);
  const inside: number[] = [];
  let left = 1400, right = 0, top = 700, bottom = 0;
  for (let y = 0; y < 700; y += 2) {
    for (let x = 0; x < 1400; x += 2) {
      if (data[(y * 1400 + x) * 4 + 3] > 120) {
        inside.push(x, y);
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
  }
  const unit = Math.min(width / (right - left), maxHeight / (bottom - top));
  const out = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const k = Math.floor(Math.random() * (inside.length / 2)) * 2;
    out[i * 2] = (inside[k] + Math.random() * 2 - (left + right) / 2) * unit;
    out[i * 2 + 1] = ((top + bottom) / 2 - inside[k + 1] - Math.random() * 2) * unit;
  }
  return out;
}

export async function startHero(canvas: HTMLCanvasElement, caption: HTMLElement): Promise<void> {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return;
  await Promise.all([
    document.fonts.load('400 300px "Noto Nastaliq Urdu"', 'آواز'),
    document.fonts.load('700 300px "Familjen Grotesk Variable"', 'awaaz'),
  ]);

  const small = innerWidth < 700;
  const count = small ? 7000 : 15000;
  const seeds = new Float32Array(count * 4);
  const columns = small ? 64 : 120;
  for (let i = 0; i < count; i++) {
    seeds[i * 4] = (Math.floor(Math.random() * columns) + 0.5 + (Math.random() - 0.5) * 0.35) / columns - 0.5;
    seeds[i * 4 + 1] = Math.random() * 2 - 1;
    seeds[i * 4 + 2] = Math.random();
    seeds[i * 4 + 3] = Math.random();
  }

  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  const attribute = (name: string, data: Float32Array, parts: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const place = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, parts, gl.FLOAT, false, 0, 0);
  };
  attribute('seed', seeds, 4);
  attribute('urdu', pointsInWord('آواز', '400 300px "Noto Nastaliq Urdu"', count, 0.8, 0.38), 2);
  attribute('roman', pointsInWord('awaaz', '700 300px "Familjen Grotesk Variable"', count, 0.96, 0.42), 2);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const at = { time: uniform('time'), phase: uniform('phase'), dpr: uniform('dpr'), dotSize: uniform('dotSize'), size: uniform('size'), scale: uniform('scale'), centre: uniform('centre'), pointer: uniform('pointer'), tilt: uniform('tilt') };
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = { x: -1e4, y: -1e4, tx: 0, ty: 0 };
  const tilt = { x: 0, y: 0 };
  let dpr = 1;

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const box = canvas.getBoundingClientRect();
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // The word sits between the navigation and the caption.
    const top = 60;
    const bottom = caption.getBoundingClientRect().top - box.top;
    const room = Math.max(bottom - top, 160);
    const width = Math.min(box.width * (box.width < 700 ? 0.86 : 0.72), room * 2.15, 1150);
    gl.uniform2f(at.size, canvas.width, canvas.height);
    gl.uniform1f(at.dpr, dpr);
    gl.uniform1f(at.dotSize, box.width < 700 ? 1.7 : Math.max(1.8, width / 430));
    gl.uniform2f(at.scale, width * dpr, width * dpr);
    gl.uniform2f(at.centre, canvas.width / 2, (box.height - (top + room / 2)) * dpr);
  };

  // One round: wave, Urdu, Roman, back to the wave.
  const HOLD = 2.6, MORPH = 2.1, STEP = HOLD + MORPH;
  const phaseAt = (seconds: number) => {
    const s = seconds % (STEP * 3);
    return Math.floor(s / STEP) + Math.min(Math.max((s % STEP) - HOLD, 0) / MORPH, 1);
  };

  const draw = (seconds: number, phase: number) => {
    tilt.x += (mouse.tx * 0.35 - tilt.x) * 0.05;
    tilt.y += (mouse.ty * 0.2 - tilt.y) * 0.05;
    gl.uniform1f(at.time, seconds);
    gl.uniform1f(at.phase, phase);
    gl.uniform2f(at.pointer, mouse.x * dpr, canvas.height - mouse.y * dpr);
    gl.uniform2f(at.tilt, tilt.x, tilt.y);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
  };

  let frame = 0, clock = 0, last = 0, visible = true;
  const loop = (now: number) => {
    clock += Math.min((now - last) / 1000, 0.05);
    last = now;
    draw(clock, phaseAt(clock));
    frame = requestAnimationFrame(loop);
  };
  const update = () => {
    cancelAnimationFrame(frame);
    if (still.matches) draw(1.2, 1);
    else if (visible && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  };

  resize();
  new ResizeObserver(() => { resize(); update(); }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(canvas);
  document.addEventListener('visibilitychange', update);
  still.addEventListener('change', update);
  const hero = canvas.parentElement!;
  hero.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    const box = canvas.getBoundingClientRect();
    mouse.x = event.clientX - box.left;
    mouse.y = event.clientY - box.top;
    mouse.tx = (mouse.x / box.width) * 2 - 1;
    mouse.ty = (mouse.y / box.height) * 2 - 1;
  });
  hero.addEventListener('pointerleave', () => { mouse.x = mouse.y = -1e4; mouse.tx = mouse.ty = 0; });
}
