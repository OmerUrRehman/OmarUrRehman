// Knotted wool. One knot = one texel of the carpet texture (r = undyed wool, g = dye, a = pile height).
// The pile is a few thin slabs. Inside each slab the fragment shader steps along the view ray until it meets
// a knot, so a pixel is lit once however deep the pile is.
const slabs = (o) => (o.pile > 0.08 && !o.quick ? 8 : 3);
// Surface of a carpet: gentle folds from a small texture (height, slope x, slope y), plus an optional roll at the bottom.
const SURF = `
uniform mat4 uVP;uniform vec2 uSize,uRot;uniform vec3 uOff;uniform float uPile,uRoll,uRollR;uniform highp sampler2D uFoldT;
vec3 W(vec3 p){return vec3(p.x*uRot.x-p.y*uRot.y,p.x*uRot.y+p.y*uRot.x,p.z);}
void surf(vec2 uv,out vec3 p,out vec3 n,out vec3 tu,out vec3 tv){
 vec2 q=vec2(uv.x-.5,.5-uv.y)*uSize;vec3 f=textureLod(uFoldT,uv,0.).xyz;
 if(uRoll>-.5){float edge=uSize.y*(.5-uRoll),s=edge-q.y;
  if(s>0.){float R=uRollR,k=.012,th=(R-sqrt(max(R*R-2.*k*s,1e-4)))/k,r=R-k*th;p=vec3(q.x,edge-sin(th)*r,R-cos(th)*r);tu=vec3(1,0,0);tv=vec3(0,-cos(th),sin(th));n=vec3(0,sin(th),cos(th));p=W(p)+uOff;tu=W(tu);tv=W(tv);n=W(n);return;}
  float m=clamp(-s/.8,0.,1.);f=vec3(f.x*m*m*(3.-2.*m),f.y*m*m*(3.-2.*m),f.z*m*m*(3.-2.*m)+f.x*6.*m*(1.-m)/.8);}
 p=W(vec3(q,f.x))+uOff;tu=W(normalize(vec3(1,0,f.y)));tv=W(normalize(vec3(0,-1,-f.z)));n=W(normalize(vec3(-f.y,-f.z,1)));}`;
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`;
const VS =
  HEAD +
  `layout(location=0) in vec2 a;uniform vec2 uLay;out vec2 vUV;out vec3 vN,vP,vTu,vTv;flat out float vTop;` +
  SURF +
  `void main(){vUV=a;vTop=max(0.,uLay.x-float(gl_InstanceID)*uLay.y);vec3 p;surf(a,p,vN,vTu,vTv);vP=p+vN*vTop*uPile;gl_Position=uVP*vec4(vP,1);}`;
const FS =
  HEAD +
  `in vec2 vUV;in vec3 vN,vP,vTu,vTv;flat in float vTop;out vec4 o;
uniform sampler2D uTex,uNap,uShT,uNz,uTall;uniform vec2 uGrid,uSize,uLay,uLean;uniform vec3 uSun,uCam,uFog,uDye;uniform vec4 uGlowC,uSpot;
uniform float uWoven,uDim,uFib,uExp,uPile,uFogD,uRoll,uSh;uniform int uSteps;
float light(){return mix(.05,1.,1.-smoothstep(uSpot.z,uSpot.z+uSpot.w,length((vP.xy-uSpot.xy)*vec2(1.,1.15))));}
vec3 wool(vec4 t){return pow(t.r,2.2)*vec3(1.,.965,.90)+pow(t.g,2.2)*uDye;}
vec4 nz(ivec2 c){return texelFetch(uNz,c&255,0);}
vec4 ns(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uNz,(i+f+.5)/256.,0.);}
vec3 tone(vec3 c,float s){c*=uExp;return pow(max(c/(1.+c*s),0.),vec3(1./2.2));}
void main(){
 // nothing here reaches this high: leave at once
 float tall=1.;if(vTop>0.&&gl_FrontFacing){tall=texelFetch(uTall,ivec2(vUV*vec2(textureSize(uTall,0))*.9999),0).r*1.07;if(tall<=vTop-uLay.y)discard;}
 vec2 k=vUV*uGrid;float fw=max(length(dFdx(k)),length(dFdy(k)));vec4 tm=texture(uTex,vUV,-.8);
 vec3 L=normalize(uSun),V=normalize(uCam-vP),N=normalize(vN);
 bool base=vTop<=0.;
 if(!gl_FrontFacing){ // underside: flat knots
  vec2 f=fract(k)-.5;float rib=(1.-smoothstep(.2,.5,abs(f.x)))*(1.-smoothstep(.25,.5,abs(f.y)));rib=mix(rib,.6,smoothstep(.4,1.,fw));
  float spot=light(),d=max(dot(-N,L)*.75+.25,0.);vec3 c=mix(wool(tm),vec3(.40,.38,.34),.16);o=vec4(tone(c*(.35+.65*rib)*(.12+2.3*d*spot),.35),1);return;}
 vec2 nap=texture(uNap,vUV).xy*2.-1.;vec4 big=ns(k*.045)-.5;
 vec2 lean=uLean+nap*1.6+big.xy*.9;float nl=min(1.,length(nap)),lod=smoothstep(.45,1.1,fw),fl=smoothstep(.55,.12,fw*uFib*.5);
 float wl=uGrid.y+99.;if(uWoven<.999)wl=uWoven*uGrid.y+floor(5.*ns(vec2(floor(k.x/7.)*.9,2.)).x+9.*ns(vec2(k.x*.018,9.)).x-4.);
 // how far the ray slides over the knots for each unit of depth
 vec2 slide=-vec2(dot(V,vTu),dot(V,vTv))*uGrid/uSize*uPile/max(dot(V,N),.16);
 float l=0.,ht=1.;vec4 t=tm,r=vec4(.5);vec2 kk=k,cell=floor(k);vec4 t0=tm;float fr=.5,fr2=.5;bool got=false;
 if(!base){
  float st=uLay.y/float(uSteps);
  for(int i=0;i<uSteps;i++){
   l=vTop-st*float(i);if(l>tall)continue;vec2 kp=k+slide*(vTop-l);kk=kp-lean*l*l*.55;
   if(kp.x<0.||kp.y<0.||kp.x>uGrid.x||kp.y>min(uGrid.y,wl))continue;
   cell=clamp(floor(kk),vec2(0),uGrid-1.);t0=texelFetch(uTex,ivec2(cell),0);float a=mix(t0.a,tm.a,lod);if(l>a*1.07)continue;
   r=nz(ivec2(cell));vec2 f=fract(kk)-.5+(r.xy-.5)*.22;ht=a*(.86+.2*r.x)*(1.-.16*nl);
   float need=ht*mix(1.-.8*smoothstep(.34,.62,length(f*vec2(1.,1.04))),1.,lod);
   if(fl>.01){vec2 g=kk*uFib;vec4 q=nz(ivec2(floor(g)));fr=q.z;fr2=q.w;need*=mix(1.,.72+.36*fr,fl);
    if(l>.45*ht&&length(fract(g)-.5+(q.wy-.5)*.5)>mix(.75,.62-.22*l,fl))continue;}
   if(l<=need){got=true;break;}
  }
  if(!got)discard;
 }else{
  if(k.y>=wl){ // bare warp threads, not woven yet
   float spot=light(),shadow=uSh*textureLod(uShT,vUV,0.).r;
   float cx=k.x/3.,wp=abs(fract(cx)-.5);vec4 q=nz(ivec2(int(cx),7));float wd=.17+.03*q.x;if(wp>wd)discard;
   float s=sqrt(max(0.,1.-wp*wp/(wd*wd))),tw=.8+.2*sin(k.y*1.9+fract(cx)*9.);
   vec3 c=vec3(.80,.76,.68)*(.75+.35*q.y)*mix(tw,.9,smoothstep(.4,1.,fw))*(.06+1.5*s*max(dot(N,L)*.8+.2,.05))*(1.-.8*shadow)*spot;
   o=vec4(tone(c*mix(.35,1.,smoothstep(0.,26.,k.y-wl)),.35),1);return;}
  cell=clamp(floor(kk),vec2(0),uGrid-1.);t0=texelFetch(uTex,ivec2(cell),0);r=nz(ivec2(cell));ht=mix(t0.a,tm.a,lod)*.9;
 }
 float spot=light(),shadow=uSh*textureLod(uShT,vUV,0.).r;t=mix(t0,tm,lod);vec3 dye=wool(t);float rel=clamp(l/max(ht,.05),0.,1.);
 vec3 T=normalize(N*1.15+(vTu*lean.x+vTv*lean.y)*(.25+.9*rel)+(vTu*(fr-.5)+vTv*(fr2-.5))*.7*fl);
 float wrap=clamp((dot(N,L)+.18)/1.18,0.,1.),tl=dot(T,L),tv=dot(T,V),diff=sqrt(max(0.,1.-tl*tl));
 float spec=pow(max(0.,diff*sqrt(max(0.,1.-tv*tv))-tl*tv),14.)*spot,sheen=pow(1.-clamp(abs(tv),0.,1.),2.2)*spot;
 float ao=mix(mix(.05,1.,pow(rel,1.5)),.78,lod*.8),sh=1.-.93*shadow;
 float abr=1.+(ns(vec2(cell.y*.11,3.)).y-.5)*.3+(r.x-.5)*.26*(1.-lod)+big.z*.18;
 vec3 key=vec3(1.,.93,.84)*3.*spot,fill=vec3(.36,.42,.54)*.2,rim=vec3(1.,.92,.84);
 vec3 c=dye*abr*(key*wrap*(.35+.65*diff)*sh+fill*(.5+.5*N.y)+.04)+(dye*.75+.02)*rim*(sheen*.9*(wrap*sh+.05)+spec*.35*wrap*sh);
 c*=ao*mix(1.,.86+.3*fr,fl)*exp(dot(nap,vec2(-.32,-.95))*.98-.14*nl);
 if(uDim>0.)c=mix(mix(c,c*.16,uDim),mix(c,pow(uGlowC.rgb,vec3(2.2))*(.5+1.9*rel),uDim),step(.97,t0.a));
 float d=max(0.,length(uCam-vP)-uFogD)*.22;c=mix(c,uFog,1.-exp(-d*d));
 o=vec4(tone(c,.3),1);}`;
// where one fold of a carpet shades another, worked out once
const SF =
  HEAD +
  `in vec2 q;out vec4 o;uniform vec2 uSize;uniform vec3 uL;uniform sampler2D uFoldT;
float z(vec2 p){return textureLod(uFoldT,vec2(p.x,-p.y)/uSize+.5,0.).r;}
void main(){vec2 p=vec2(q.x-.5,.5-q.y)*uSize;float h=z(p),oc=0.;vec3 L=normalize(uL);for(int i=1;i<=28;i++){float t=.035*float(i)*(1.+.09*float(i));vec2 c=p+L.xy*t;if(abs(c.x)>uSize.x*.5||abs(c.y)>uSize.y*.5)break;oc=max(oc,(z(c)-h-L.z*t)/(t*.5+.05));}o=vec4(vec3(clamp(oc*1.6,0.,1.)),1);}`;
const QUAD = HEAD + `out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(q*2.-1.,0,1);}`;
// the raised threads
const TV =
  HEAD +
  `layout(location=0) in vec3 a;` +
  SURF +
  `uniform vec3 uCam;uniform float uT,uAmt,uH,uWd;uniform vec4 uSpot;out float t,sd,br;
float h1(float n){return fract(sin(n*91.345)*47453.5453);}
void main(){float r=a.z;t=float(gl_VertexID/2)/13.;sd=float(gl_VertexID&1)*2.-1.;vec3 b,n,tu,tv;surf(a.xy,b,n,tu,tv);
 float g=smoothstep(0.,1.,clamp(uAmt*1.9-r*.9,0.,1.));g=g*(1.+.25*sin(g*3.14159));float H=uH*(.55+.75*h1(r*7.+1.))*g;float an=h1(r*3.+2.)*6.283;
 vec3 sw=vec3(cos(an),sin(an),0.)*(.3*t*t)+vec3(sin(uT*.9+r*40.+t*2.),cos(uT*.7+r*31.),0.)*.05*t*t;
 vec3 p=b+(n*t*(1.-.18*t*t)+sw)*H+n*.02;vec3 v=normalize(uCam-p);vec3 s=normalize(cross(v,n+sw*2.*t));p+=s*sd*uWd*(1.-.35*t+smoothstep(.86,1.,t)*1.1)*step(.001,g);
 br=mix(.35,1.,1.-smoothstep(uSpot.z+.4,uSpot.z+uSpot.w+.6,length(p.xy-uSpot.xy)));gl_Position=uVP*vec4(p,1);}`;
const TF =
  HEAD +
  `in float t,sd,br;out vec4 o;uniform vec4 uGlowC;void main(){float s=sqrt(max(0.,1.-sd*sd));vec3 c=pow(uGlowC.rgb,vec3(2.2))*(.12+1.25*t)*(.35+.9*s)*br;c+=vec3(.5,.6,.5)*pow(t,6.)*s*.5*br;o=vec4(pow(c/(1.+c*.2),vec3(1./2.2)),1);}`;
const FLV =
  HEAD +
  `uniform mat4 uVP;uniform float uZ;uniform vec2 uC;out vec2 p;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;p=q*26.+uC;gl_Position=uVP*vec4(p,uZ,1);}`;
const FLF =
  HEAD +
  `in vec2 p;out vec4 o;uniform vec4 uSpot,uBox[14];uniform vec3 uFc,uSun;uniform int uN;uniform float uSoft;uniform sampler2D uNz;
float n(vec2 q){vec2 i=floor(q),f=q-i;f=f*f*(3.-2.*f);return textureLod(uNz,(i+f+.5)/256.,0.).x;}
void main(){float s=mix(.05,1.,1.-smoothstep(uSpot.z,uSpot.z+uSpot.w,length((p-uSpot.xy)*vec2(1.,1.15))));float g=.8+.25*n(p*1.3)+.12*n(p*7.)+.05*n(p*60.);float sh=0.;vec2 off=normalize(uSun.xy)*uSoft*.55;
 for(int i=0;i<uN;i++){vec2 d=abs(p-uBox[i].xy+off)-uBox[i].zw;float e=length(max(d,0.))+min(max(d.x,d.y),0.);sh=max(sh,1.-smoothstep(-uSoft*.4,uSoft,e));}
 vec3 c=uFc*g*s*(1.-.9*sh);o=vec4(pow(c/(1.+c*.3),vec3(1./2.2)),1);}`;
// puts the light picture and the sharp one on screen
const SHF =
  HEAD +
  `in vec2 q;out vec4 o;uniform sampler2D uA,uB;uniform vec3 uK;void main(){vec4 b=uK.z>0.?textureLod(uB,q,0.):vec4(0);o=uK.z>=1.?b:mix(textureLod(uA,min(q*uK.xy,uK.xy-.0008),0.),b,uK.z);}`;

const sub = (a, b) => a.map((x, i) => x - b[i]),
  nm = (a) => {
    const l = Math.hypot(...a);
    return a.map((x) => x / l);
  },
  cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vp = (cam, at, up, fov, as, sx, sy) => {
  const z = nm(sub(cam, at)),
    x = nm(cr(up, z)),
    y = cr(z, x),
    f = 1 / Math.tan(fov / 2),
    n = 0.05,
    F = 60;
  const v = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dt(x, cam), -dt(y, cam), -dt(z, cam), 1];
  const p = [f / as, 0, 0, 0, 0, f, 0, 0, sx, sy, (F + n) / (n - F), -1, 0, 0, (2 * F * n) / (n - F), 0];
  const m = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) m[i * 4 + j] += v[i * 4 + k] * p[k * 4 + j];
  return m;
};

export async function mk(cv) {
  const g = cv.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: true,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: true,
  });
  if (!g) throw Error('no graphics chip');
  const par = g.getExtension('KHR_parallel_shader_compile');
  const make = (v, f) => {
    const p = g.createProgram();
    for (const [t, s] of [
      [g.VERTEX_SHADER, v],
      [g.FRAGMENT_SHADER, f],
    ]) {
      const x = g.createShader(t);
      g.shaderSource(x, s);
      g.compileShader(x);
      g.attachShader(p, x);
    }
    g.linkProgram(p);
    return p;
  };
  const progs = [make(VS, FS), make(TV, TF), make(FLV, FLF), make(QUAD, SF), make(QUAD, SHF)];
  // let the browser prepare them in the background instead of freezing the page
  if (par)
    for (const p of progs)
      while (!g.isContextLost() && !g.getProgramParameter(p, par.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 12));
  const [wool, thread, ground, shader, screen] = progs.map((p) => {
    if (!g.getProgramParameter(p, g.LINK_STATUS))
      throw Error(
        g.getProgramInfoLog(p) ||
          g
            .getAttachedShaders(p)
            .map((s) => g.getShaderInfoLog(s))
            .join(''),
      );
    const u = {};
    for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) {
      const n = g.getActiveUniform(p, i).name.replace('[0]', '');
      u[n] = g.getUniformLocation(p, n);
    }
    g.useProgram(p);
    // every texture has one fixed unit
    for (const [n, i] of Object.entries({ uTex: 0, uNap: 1, uShT: 2, uNz: 3, uFoldT: 4, uA: 5, uB: 6, uTall: 7 }))
      if (u[n]) g.uniform1i(u[n], i);
    return { p, u };
  });
  const bind = (i, t) => {
    g.activeTexture(g.TEXTURE0 + i);
    g.bindTexture(g.TEXTURE_2D, t);
  };
  const image = (i, inner, w, h, fmt, type, data, filter = g.LINEAR, wrap = g.CLAMP_TO_EDGE) => {
    const t = g.createTexture();
    bind(i, t);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    g.texImage2D(g.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data);
    for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, filter);
    for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, wrap);
    return t;
  };
  let seed = 7;
  const noise = image(
    3,
    g.RGBA8,
    256,
    256,
    g.RGBA,
    g.UNSIGNED_BYTE,
    Uint8Array.from({ length: 262144 }, () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 21) & 255),
    g.LINEAR,
    g.REPEAT,
  );
  const grey = new Uint8Array([128, 128, 128, 255]),
    flat = image(1, g.RGBA8, 1, 1, g.RGBA, g.UNSIGNED_BYTE, grey),
    high = image(7, g.R8, 1, 1, g.RED, g.UNSIGNED_BYTE, new Uint8Array([255]), g.NEAREST),
    nap = image(1, g.RGBA8, 1, 1, g.RGBA, g.UNSIGNED_BYTE, grey);
  const setNap = (d, w, h) => {
    bind(1, nap);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, d);
  };
  const mesh = (nx, ny) => {
    const v = new Float32Array((nx + 1) * (ny + 1) * 2),
      I = new Uint16Array(nx * ny * 6);
    let j = 0;
    for (let y = 0; y <= ny; y++)
      for (let x = 0; x <= nx; x++) {
        v[j++] = x / nx;
        v[j++] = y / ny;
      }
    j = 0;
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        const a = y * (nx + 1) + x;
        I.set([a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2], j);
        j += 6;
      }
    const va = g.createVertexArray();
    g.bindVertexArray(va);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, v, g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, I, g.STATIC_DRAW);
    return { va, n: I.length };
  };
  const folded = mesh(56, 120),
    straight = mesh(1, 150),
    empty = g.createVertexArray();
  const tex = (im) => {
    const t = image(0, g.RGBA8, im.width, im.height, g.RGBA, g.UNSIGNED_BYTE, im);
    g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    const e = g.getExtension('EXT_texture_filter_anisotropic');
    if (e) g.texParameterf(g.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return { t, w: im.width, h: im.height };
  };
  const D = {
    pile: 0.045,
    lay: 14,
    lean: [0.12, 0.62],
    roll: -1,
    rollR: 0.32,
    shadow: 1,
    sun: [-0.75, 0.5, 0.5],
    woven: 1,
    dim: 0,
    fib: 4,
    exp: 1,
    fog: [0.008, 0.008, 0.009],
    fogD: 9,
    off: [0, 0, 0],
    rot: 0,
    glow: [0.5, 0.88, 0.78, 1],
    dye: [0.7, 0.05, 0.02],
  };
  // the tallest wool around each block of 8 x 8 knots
  const tops = (tx, d) => {
    const w = Math.ceil(tx.w / 8),
      h = Math.ceil(tx.h / 8),
      o = new Uint8Array(w * h);
    for (let y = 0; y < tx.h; y++)
      for (let x = 0; x < tx.w; x++) {
        const a = d[(y * tx.w + x) * 4 + 3],
          X = x >> 3,
          Y = y >> 3;
        for (let j = Math.max(0, Y - 1); j <= Math.min(h - 1, Y + 1); j++)
          for (let i = Math.max(0, X - 1); i <= Math.min(w - 1, X + 1); i++) if (o[j * w + i] < a) o[j * w + i] = a;
      }
    g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    tx.high = image(7, g.R8, w, h, g.RED, g.UNSIGNED_BYTE, o, g.NEAREST);
  };
  // folds and fold shadows, made once for each carpet
  const NF = 97;
  const warm = (tx, o) => {
    if (tx.fold) return;
    o = { ...D, ...o };
    const [w, h] = o.size,
      z = new Float32Array(NF * NF),
      d = new Float32Array(NF * NF * 4),
      at = (x, y) => z[Math.min(NF - 1, Math.max(0, y)) * NF + Math.min(NF - 1, Math.max(0, x))];
    if (o.fold)
      for (let y = 0; y < NF; y++) for (let x = 0; x < NF; x++) z[y * NF + x] = o.height((x + 0.5) / NF - 0.5, 0.5 - (y + 0.5) / NF);
    for (let y = 0; y < NF; y++)
      for (let x = 0; x < NF; x++) {
        const i = (y * NF + x) * 4;
        d[i] = at(x, y);
        d[i + 1] = ((at(x + 1, y) - at(x - 1, y)) * NF) / 2 / w;
        d[i + 2] = ((at(x, y - 1) - at(x, y + 1)) * NF) / 2 / h;
      }
    tx.fold = image(4, g.RGBA16F, NF, NF, g.RGBA, g.FLOAT, d);
    tx.sh = image(2, g.RGBA8, 256, 256, g.RGBA, g.UNSIGNED_BYTE, null);
    const fb = g.createFramebuffer(),
      C = Math.cos(o.rot),
      Z = Math.sin(o.rot),
      L = o.sun;
    g.bindFramebuffer(g.FRAMEBUFFER, fb);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tx.sh, 0);
    bind(2, null);
    g.viewport(0, 0, 256, 256);
    g.disable(g.DEPTH_TEST);
    g.disable(g.SCISSOR_TEST);
    g.useProgram(shader.p);
    g.bindVertexArray(empty);
    g.uniform2f(shader.u.uSize, w, h);
    g.uniform3f(shader.u.uL, L[0] * C + L[1] * Z, -L[0] * Z + L[1] * C, L[2]);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.deleteFramebuffer(fb);
  };
  // two pictures: a light one while things move and a sharp one for when they rest. Their size never changes while in use.
  let CW = 1,
    CH = 1,
    lo = null,
    hi = null;
  const target = (unit) => {
    const t = image(unit, g.RGBA8, CW, CH, g.RGBA, g.UNSIGNED_BYTE, null),
      f = g.createFramebuffer(),
      d = g.createRenderbuffer();
    g.bindRenderbuffer(g.RENDERBUFFER, d);
    g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, CW, CH);
    g.bindFramebuffer(g.FRAMEBUFFER, f);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, d);
    bind(unit, null);
    return { t, f, d };
  };
  const drop = (x) => {
    if (!x) return;
    g.deleteTexture(x.t);
    g.deleteFramebuffer(x.f);
    g.deleteRenderbuffer(x.d);
  };
  const VP = (o) => vp(o.cam, o.at, o.up, o.fov, CW / CH, 0, 0);
  const common = (u, tx, o) => {
    g.uniformMatrix4fv(u.uVP, false, VP(o));
    g.uniform2f(u.uSize, ...o.size);
    g.uniform3f(u.uOff, ...o.off);
    g.uniform2f(u.uRot, Math.cos(o.rot), Math.sin(o.rot));
    g.uniform1f(u.uRoll, o.roll);
    g.uniform1f(u.uRollR, o.rollR);
    if (u.uPile) g.uniform1f(u.uPile, o.pile);
    if (u.uCam) g.uniform3f(u.uCam, ...o.cam);
    if (u.uSpot) g.uniform4f(u.uSpot, ...o.spot);
    if (u.uGlowC) g.uniform4f(u.uGlowC, ...o.glow);
    bind(4, tx.fold);
  };
  return {
    g,
    tex,
    warm,
    tops,
    setNap,
    D,
    resize(w, h) {
      if (w === CW && h === CH) return false;
      CW = cv.width = w;
      CH = cv.height = h;
      drop(lo);
      drop(hi);
      lo = target(5);
      hi = target(6);
      return true;
    },
    // start drawing: scale = the light picture at that size, or box = part of the sharp one
    begin(scale, box) {
      g.enable(g.DEPTH_TEST);
      g.bindFramebuffer(g.FRAMEBUFFER, box ? hi.f : lo.f);
      if (box) {
        g.viewport(0, 0, CW, CH);
        g.enable(g.SCISSOR_TEST);
        g.scissor(...box);
      } else {
        g.viewport(0, 0, Math.round(CW * scale), Math.round(CH * scale));
        g.disable(g.SCISSOR_TEST);
      }
      g.clearColor(0.012, 0.012, 0.013, 1);
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    },
    // put it on screen. mix: 0 = light picture, 1 = sharp picture
    show(scale, mix) {
      g.bindFramebuffer(g.FRAMEBUFFER, null);
      g.viewport(0, 0, CW, CH);
      g.disable(g.SCISSOR_TEST);
      g.disable(g.DEPTH_TEST);
      g.useProgram(screen.p);
      g.bindVertexArray(empty);
      bind(5, lo.t);
      bind(6, hi.t);
      g.uniform3f(screen.u.uK, Math.round(CW * scale) / CW, Math.round(CH * scale) / CH, mix);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      bind(5, null);
      bind(6, null);
      g.enable(g.DEPTH_TEST);
    },
    floor(o) {
      o = { ...D, floorZ: -0.16, fc: [0.0135, 0.013, 0.0135], soft: 0.35, boxes: [], ...o };
      const u = ground.u;
      g.useProgram(ground.p);
      g.bindVertexArray(empty);
      g.uniformMatrix4fv(u.uVP, false, VP(o));
      g.uniform1f(u.uZ, o.floorZ);
      g.uniform2f(u.uC, o.cam[0], o.cam[1]);
      g.uniform4f(u.uSpot, ...o.spot);
      g.uniform3f(u.uFc, ...o.fc);
      g.uniform3f(u.uSun, ...o.sun);
      g.uniform1f(u.uSoft, o.soft);
      g.uniform1i(u.uN, o.boxes.length);
      if (o.boxes.length) g.uniform4fv(u.uBox, o.boxes.flat());
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    },
    pts(a) {
      const va = g.createVertexArray();
      g.bindVertexArray(va);
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
      g.bufferData(g.ARRAY_BUFFER, a, g.STATIC_DRAW);
      g.enableVertexAttribArray(0);
      g.vertexAttribPointer(0, 3, g.FLOAT, false, 0, 0);
      g.vertexAttribDivisor(0, 1);
      return { va, n: a.length / 3 };
    },
    threads(tx, P, o) {
      o = { ...D, amt: 1, h: 0.42, wd: 0.0055, t: 0, ...o };
      if (o.amt <= 0) return;
      const u = thread.u;
      g.useProgram(thread.p);
      g.bindVertexArray(P.va);
      common(u, tx, o);
      g.uniform1f(u.uT, o.t);
      g.uniform1f(u.uAmt, o.amt);
      g.uniform1f(u.uH, o.h);
      g.uniform1f(u.uWd, o.wd);
      g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 28, P.n);
    },
    draw(tx, o) {
      o = { ...D, ...o };
      if (!tx.fold) return;
      const u = wool.u,
        m = o.fold ? folded : straight,
        n = slabs(o);
      g.useProgram(wool.p);
      common(u, tx, o);
      g.uniform1f(u.uSh, o.shadow * (o.roll > -0.5 ? 0.4 : 1));
      g.uniform3f(u.uSun, ...o.sun);
      g.uniform2f(u.uGrid, tx.w, tx.h);
      g.uniform1f(u.uWoven, o.woven);
      g.uniform1f(u.uDim, o.dim);
      g.uniform1f(u.uFib, o.fib);
      g.uniform1f(u.uExp, o.exp);
      g.uniform3f(u.uFog, ...o.fog);
      g.uniform1f(u.uFogD, o.fogD);
      g.uniform3f(u.uDye, ...o.dye);
      g.uniform1i(u.uSteps, Math.max(1, Math.ceil(o.lay / n)));
      bind(0, tx.t);
      bind(1, o.nap === false ? flat : nap);
      bind(2, tx.sh);
      bind(3, noise);
      bind(7, tx.high || high);
      g.bindVertexArray(m.va);
      // the pile seen from above, then the ground weave and the underside
      g.enable(g.CULL_FACE);
      g.uniform2f(u.uLean, ...o.lean);
      g.uniform2f(u.uLay, 1, 1 / n);
      g.drawElementsInstanced(g.TRIANGLES, m.n, g.UNSIGNED_SHORT, 0, n);
      g.disable(g.CULL_FACE);
      g.uniform2f(u.uLay, 0, 0);
      g.drawElements(g.TRIANGLES, m.n, g.UNSIGNED_SHORT, 0);
    },
  };
}
