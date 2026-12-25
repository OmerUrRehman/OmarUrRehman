/** A small WebGL2 renderer for one thing: thousands of bevelled blocks with soft shadows. */
type Vec3 = [number, number, number];

const BLOCK_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aSide;    // which corner of the block, -1 or 1
layout(location=1) in vec3 aOut;     // 1 on the axis this vertex reaches to the face
layout(location=2) in vec3 aNormal;
layout(location=3) in vec3 iPos;
layout(location=4) in vec3 iSize;
layout(location=5) in vec3 iTurn;
layout(location=6) in vec3 iColor;
uniform mat4 uView, uLight;
uniform vec2 uShift;
out vec3 vNormal, vWorld, vColor;
out vec4 vShade;
mat3 turn(vec3 r) {
  vec3 c = cos(r), s = sin(r);
  return mat3(c.y, 0., -s.y, 0., 1., 0., s.y, 0., c.y)
       * mat3(1., 0., 0., 0., c.x, s.x, 0., -s.x, c.x)
       * mat3(c.z, s.z, 0., -s.z, c.z, 0., 0., 0., 1.);
}
void main() {
  vec3 halfSize = iSize * .5;
  float bevel = min(.085, .32 * min(halfSize.x, min(halfSize.y, halfSize.z)));
  mat3 r = turn(iTurn);
  vWorld = iPos + r * (aSide * (halfSize - bevel * (1. - aOut)));
  vNormal = r * aNormal;
  vColor = iColor;
  vShade = uLight * vec4(vWorld, 1.);
  gl_Position = uView * vec4(vWorld, 1.);
  gl_Position.xy += uShift * gl_Position.w;
}`;

const SHADOW = `
uniform highp sampler2DShadow uShadow;
float lit(vec4 p, float spread, float bias) {
  vec3 q = p.xyz / p.w * .5 + .5;
  if (any(lessThan(q.xy, vec2(0.))) || any(greaterThan(q.xy, vec2(1.)))) return 1.;
  float a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2832;
  mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a));
  float sum = 0.;
  for (int i = 0; i < 8; i++) {
    float k = (float(i) + .5) / 8., t = float(i) * 2.39996;
    sum += texture(uShadow, vec3(q.xy + m * vec2(cos(t), sin(t)) * sqrt(k) * spread, q.z - bias));
  }
  return sum / 8.;
}`;

const BLOCK_FS = `#version 300 es
precision highp float;
in vec3 vNormal, vWorld, vColor;
in vec4 vShade;
uniform vec3 uEye, uSun, uBounce;
${SHADOW}
out vec4 color;
void main() {
  vec3 n = normalize(vNormal), v = normalize(uEye - vWorld), h = normalize(uSun + v);
  float sun = max(dot(n, uSun), 0.);
  float shade = sun > 0. ? lit(vShade, .0016, .0011) : 0.;
  float up = n.y * .5 + .5;
  vec3 sky = mix(uBounce * .55 + .06, vec3(.46, .49, .56), up);
  float gloss = pow(max(dot(n, h), 0.), 48.) * .22 * shade;
  float rim = pow(1. - max(dot(n, v), 0.), 4.) * .1;
  vec3 c = vColor * (sky + vec3(1.02, .99, .94) * sun * shade * 1.02) + gloss + rim * sky;
  color = vec4(pow(min(c, 1.), vec3(1. / 2.2)), 1.);
}`;

const DEPTH_VS = BLOCK_VS.replace('gl_Position = uView * vec4(vWorld, 1.);', 'gl_Position = vShade;').replace('gl_Position.xy += uShift * gl_Position.w;', '');
const DEPTH_FS = `#version 300 es
void main() {}`;

const FLOOR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
uniform mat4 uView, uLight;
uniform vec2 uShift;
uniform vec4 uFloor; // centre x, height, centre z, reach
out vec4 vShade;
out vec2 vAt;
void main() {
  vAt = aPos;
  vec4 w = vec4(uFloor.x + aPos.x * uFloor.w, uFloor.y, uFloor.z + aPos.y * uFloor.w, 1.);
  vShade = uLight * w;
  gl_Position = uView * w;
  gl_Position.xy += uShift * gl_Position.w;
}`;
const FLOOR_FS = `#version 300 es
precision highp float;
in vec4 vShade;
in vec2 vAt;
uniform float uDark;
${SHADOW}
out vec4 color;
void main() {
  float a = (1. - lit(vShade, .011, .001)) * uDark * smoothstep(1., .55, length(vAt));
  color = vec4(vec3(.01, .015, .09) * a, a);
}`;

/** 24 vertices that share positions but not normals: faces, edges and corners of a bevelled box. */
function bevelledBox() {
  const data: number[] = [];
  const vertex = (s: Vec3, axis: number, n: Vec3) => data.push(...s, ...[0, 1, 2].map((k) => (k === axis ? 1 : 0)), ...n);
  const triangle = (pts: [Vec3, number][], n: Vec3) => {
    // Wind each triangle so that it faces outwards.
    const at = (p: [Vec3, number]) => p[0].map((s, k) => s * (k === p[1] ? 1 : 0.8));
    const [a, b, c] = pts.map(at);
    const u = b.map((q, k) => q - a[k]), w = c.map((q, k) => q - a[k]);
    const cross = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const out = cross[0] * n[0] + cross[1] * n[1] + cross[2] * n[2] > 0;
    for (const p of out ? pts : [pts[0], pts[2], pts[1]]) vertex(p[0], p[1], n);
  };
  const unit = (n: Vec3): Vec3 => { const l = Math.hypot(...n); return n.map((q) => q / l) as Vec3; };
  for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const corner = (a: number, b: number): [Vec3, number] => { const p: Vec3 = [0, 0, 0]; p[axis] = s; p[u] = a; p[v] = b; return [p, axis]; };
    const n: Vec3 = [0, 0, 0]; n[axis] = s;
    triangle([corner(-1, -1), corner(1, -1), corner(1, 1)], n);
    triangle([corner(-1, -1), corner(1, 1), corner(-1, 1)], n);
  }
  for (let along = 0; along < 3; along++) for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    const [u, v] = [(along + 1) % 3, (along + 2) % 3];
    const end = (a: number): Vec3 => { const p: Vec3 = [0, 0, 0]; p[along] = a; p[u] = su; p[v] = sv; return p; };
    const n: Vec3 = [0, 0, 0]; n[u] = su; n[v] = sv;
    triangle([[end(-1), u], [end(1), u], [end(1), v]], unit(n));
    triangle([[end(-1), u], [end(1), v], [end(-1), v]], unit(n));
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) triangle([[[x, y, z], 0], [[x, y, z], 1], [[x, y, z], 2]], unit([x, y, z]));
  return new Float32Array(data);
}

export interface Frame {
  view: Float32Array;
  light: Float32Array;
  shift: [number, number];
  eye: Vec3;
  sun: Vec3;
  bounce: Vec3;
  floor: [number, number, number, number];
  dark: number;
}

export class Renderer {
  private gl: WebGL2RenderingContext;
  private programs: Record<'block' | 'depth' | 'floor', WebGLProgram>;
  private uniforms = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private blocks: WebGLVertexArrayObject;
  private plane: WebGLVertexArrayObject;
  private instances: WebGLBuffer;
  private target: WebGLFramebuffer;
  private vertices: number;

  constructor(canvas: HTMLCanvasElement, private count: number, private shadowSize: number) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.programs = { block: this.link(BLOCK_VS, BLOCK_FS), depth: this.link(DEPTH_VS, DEPTH_FS), floor: this.link(FLOOR_VS, FLOOR_FS) };

    const box = bevelledBox();
    this.vertices = box.length / 9;
    this.blocks = gl.createVertexArray()!;
    gl.bindVertexArray(this.blocks);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, box, gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
    this.instances = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.bufferData(gl.ARRAY_BUFFER, count * 48, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 3, gl.FLOAT, false, 48, i * 12); gl.vertexAttribDivisor(3 + i, 1); }

    this.plane = gl.createVertexArray()!;
    gl.bindVertexArray(this.plane);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const depth = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, shadowSize, shadowSize);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    this.target = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    gl.drawBuffers([gl.NONE]);
    gl.enable(gl.CULL_FACE);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private link(vs: string, fs: string) {
    const { gl } = this;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) + gl.getAttachedShaders(program)!.map((s) => gl.getShaderInfoLog(s)).join());
    }
    return program;
  }

  private at(program: WebGLProgram, name: string) {
    let known = this.uniforms.get(program);
    if (!known) this.uniforms.set(program, (known = new Map()));
    if (!known.has(name)) known.set(name, this.gl.getUniformLocation(program, name));
    return known.get(name)!;
  }

  draw(data: Float32Array, f: Frame) {
    const { gl, programs: p } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);

    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.blocks);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p.depth);
    gl.uniformMatrix4fv(this.at(p.depth, 'uLight'), false, f.light);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.count); // the six faces are enough for a shadow

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p.block);
    gl.uniformMatrix4fv(this.at(p.block, 'uView'), false, f.view);
    gl.uniformMatrix4fv(this.at(p.block, 'uLight'), false, f.light);
    gl.uniform2fv(this.at(p.block, 'uShift'), f.shift);
    gl.uniform3fv(this.at(p.block, 'uEye'), f.eye);
    gl.uniform3fv(this.at(p.block, 'uSun'), f.sun);
    gl.uniform3fv(this.at(p.block, 'uBounce'), f.bounce);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, this.vertices, this.count);

    gl.enable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(p.floor);
    gl.bindVertexArray(this.plane);
    gl.uniformMatrix4fv(this.at(p.floor, 'uView'), false, f.view);
    gl.uniformMatrix4fv(this.at(p.floor, 'uLight'), false, f.light);
    gl.uniform2fv(this.at(p.floor, 'uShift'), f.shift);
    gl.uniform4fv(this.at(p.floor, 'uFloor'), f.floor);
    gl.uniform1f(this.at(p.floor, 'uDark'), f.dark);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.CULL_FACE);
  }
}

/* ---------- the little matrix maths this needs, column-major ---------- */
export function multiply(a: ArrayLike<number>, b: ArrayLike<number>) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}
export function lookAt(eye: Vec3, to: Vec3) {
  let z: Vec3 = [eye[0] - to[0], eye[1] - to[1], eye[2] - to[2]];
  const l = Math.hypot(...z); z = [z[0] / l, z[1] / l, z[2] / l];
  const m = Math.hypot(z[2], z[0]) || 1;
  const x: Vec3 = [z[2] / m, 0, -z[0] / m];
  const y: Vec3 = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]];
  const dot = (a: Vec3) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, dot(x), dot(y), dot(z), 1];
}
export const perspective = (tan: number, aspect: number, near: number, far: number) =>
  [1 / (tan * aspect), 0, 0, 0, 0, 1 / tan, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
export const box = (r: number, near: number, far: number) =>
  [1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, 2 / (near - far), 0, 0, 0, (far + near) / (near - far), 1];
