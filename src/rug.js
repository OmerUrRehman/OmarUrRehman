// Shell-rendered knotted pile. One knot = one texel of the rug texture (rgb = dye, a = pile height).
const VS = `#version 300 es
precision highp float;precision highp int;
layout(location=0) in vec2 a;uniform sampler2D uShT;
uniform mat4 uVP;uniform vec2 uSize;uniform float uPile,uL,uT,uFold,uRoll,uRollR,uSh,uSeed,uSag;uniform vec3 uSun;
uniform vec2 uGrid;uniform float uWoven;out vec2 vUV;out vec3 vN,vP,vTu,vTv,vNs;out float vLay,vShadow;
float h1(uvec2 q){q*=uvec2(1597334677u,3812015801u);uint n=(q.x^q.y)*1597334677u;n^=n>>15;n*=2246822519u;n^=n>>13;return float(n)/4294967295.;}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);uvec2 u=uvec2(ivec2(i)+4096);return mix(mix(h1(u),h1(u+uvec2(1,0)),f.x),mix(h1(u+uvec2(0,1)),h1(u+uvec2(1,1)),f.x),f.y);}
float fold(vec2 p){p+=uSeed;
 float w=p.x*.55+p.y*1.05+.55*sin(p.x*.75+uT*.13)+.3*sin(p.y*.9-p.x*.4);
 float a=sin(w*1.7+uT*.1);a=a>0.?pow(a,1.5):-.35*pow(-a,1.2);
 float b=sin(p.x*1.6-p.y*1.25+1.3+.7*sin(p.y*.8)+uT*.07);b=b>0.?pow(b,2.2):-.2*(-b);
 return uFold*(a*.62+b*.42);}
uniform vec3 uOff;uniform vec2 uRot;
vec3 W(vec3 p){return vec3(p.x*uRot.x-p.y*uRot.y,p.x*uRot.y+p.y*uRot.x,p.z)+uOff;}
vec3 S(vec2 uv){vec2 p=(uv-.5)*uSize;p.y=-p.y;vec3 r;float y=p.y,z=fold(p);
 float edge=uSize.y*.5-uRoll*uSize.y; // y below which it is rolled
 z*=smoothstep(0.,.8,abs(y-edge)+step(uRoll,-.5)*9.);
 if(uRoll>-.5&&y<edge){float s=edge-y,R=uRollR,k=.012;float th=(R-sqrt(max(R*R-2.*k*s,1e-4)))/k;float q=R-k*th;
  return vec3(p.x,edge-sin(th)*q,R-cos(th)*q);}
 z-=uSag*p.x*p.x;return vec3(p.x,y,z);}
void main(){float l=1.-(float(gl_InstanceID))/(uL-1.);vLay=l;vUV=a;vec2 kn=a*uGrid;vNs=vec3(ns(kn*.045),ns(kn*.045+77.),ns(kn*.06+9.))-.5;
 vec3 p=S(a);float e=.0015;vec3 du=S(a+vec2(e,0))-S(a-vec2(e,0)),dv=S(a+vec2(0,e))-S(a-vec2(0,e));
 vec3 n=normalize(cross(dv,du));vN=n;vTu=normalize(du);vTv=normalize(dv);
 vShadow=uSh*(1.-step(-.5,uRoll)*.6)*textureLod(uShT,a,0.).r;p=W(p+n*l*uPile);vec3 o3=uOff;vN=W(n)-o3;vTu=W(vTu)-o3;vTv=W(vTv)-o3;vP=p;gl_Position=uVP*vec4(p,1);}`;
const FS = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
in vec2 vUV;in vec3 vN,vP,vTu,vTv,vNs;in float vLay,vShadow;out vec4 o;
uniform sampler2D uTex,uNap;uniform vec2 uGrid;uniform vec3 uSun,uCam;uniform float uWoven,uDim,uFib,uExp,uPile,uFocus;uniform vec4 uGlowC,uSpot;uniform vec3 uFog,uDye;
// red channel = undyed wool, green channel = the one dye
vec3 wool(vec3 t){return pow(t.r,2.2)*vec3(1.,.965,.90)+pow(t.g,2.2)*uDye;}uniform float uFogD;
float h1(uvec2 q){q*=uvec2(1597334677u,3812015801u);uint n=(q.x^q.y)*1597334677u;n^=n>>15;n*=2246822519u;n^=n>>13;return float(n)/4294967295.;}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);uvec2 u=uvec2(ivec2(i)+4096);return mix(mix(h1(u),h1(u+uvec2(1,0)),f.x),mix(h1(u+uvec2(0,1)),h1(u+uvec2(1,1)),f.x),f.y);}
float spot(vec2 p){return mix(.05,1.,1.-smoothstep(uSpot.z,uSpot.z+uSpot.w,length((p-uSpot.xy)*vec2(1.,1.15))));}
void main(){vec2 k=vUV*uGrid;float fw=max(length(dFdx(k)),length(dFdy(k)));
 bool front=gl_FrontFacing;vec3 V=normalize(uCam-vP),L=normalize(uSun);
 vec2 nap=texture(uNap,vUV).xy*2.-1.;
 vec2 lean=vec2(.12,.62)+nap*1.6+vNs.xy*.9;
 if(!front){ // underside: flat knots
  if(vLay>.02)discard;vec4 t=texture(uTex,vUV);vec2 f=fract(k*vec2(1,1))-.5;float rib=(1.-smoothstep(.2,.5,abs(f.x)))*(1.-smoothstep(.25,.5,abs(f.y)));rib=mix(rib,.6,smoothstep(.4,1.,fw));
  vec3 n=-vN;float d=max(dot(n,L)*.75+.25,0.);vec3 c=wool(t.rgb);c=mix(c,vec3(.40,.38,.34),.16);c*=(.35+.65*rib)*(.12+2.3*d*spot(vP.xy));c*=uExp;c=c/(1.+c*.35);o=vec4(pow(c,vec3(1./2.2)),1);return;}
 vec2 kk=k-lean*vLay*vLay*.55;vec2 cell=floor(kk);uvec2 uc=uvec2(ivec2(cell)+64);
 float r1=h1(uc),r2=h1(uc+37u);
 vec2 f=fract(kk)-.5+(vec2(r1,r2)-.5)*.22;
 vec4 t0=texelFetch(uTex,clamp(ivec2(cell),ivec2(0),ivec2(uGrid)-1),0),t=t0;if(vLay>.03&&vLay>t.a*1.2&&vLay>.2+t.a)discard;vec4 tm=texture(uTex,vUV,-.8);
 float lod=smoothstep(.45,1.1,fw);t=mix(t,tm,lod);
 float wl=uGrid.y+99.;if(uWoven<.999)wl=uWoven*uGrid.y+floor(5.*ns(vec2(floor(k.x/7.)*.9,2.))+9.*ns(vec2(k.x*.018,9.))-4.);bool woven=k.y<wl;
 if(vUV.x<0.||vUV.x>1.||vUV.y<0.||vUV.y>1.)discard;
 vec3 dye=wool(t.rgb);
 float nl=min(1.,length(nap));float ht=t.a*(.86+.2*r1)*(1.-.16*nl);
 // fibres inside a knot
 float ff=uFib;vec2 g=kk*ff;uvec2 ug=uvec2(ivec2(floor(g))+64);float fr=h1(ug),fr2=h1(ug+91u);vec2 fd=fract(g)-.5+(vec2(fr2,h1(ug+17u))-.5)*.5;
 float fl=smoothstep(.55,.12,fw*ff*.5);
 float prof=1.-smoothstep(.34,.62,length(f*vec2(1.,1.04)))*.8;
 float need=ht*mix(1.,prof,1.-lod)*mix(1.,.72+.36*fr,fl);
 if(vLay>.03){if(!woven)discard;if(vLay>need)discard;if(fl>.01&&vLay>.45*ht&&length(fd)>mix(.75,.62-.22*vLay,fl))discard;}
 else if(!woven){float gp=max(3.,1.);float cx=k.x/gp;float wp=abs(fract(cx)-.5);float wd=.17+.03*h1(uvec2(uint(cx),7u));if(wp>wd)discard;float s=sqrt(max(0.,1.-wp*wp/(wd*wd)));float tw=.8+.2*sin(k.y*1.9+fract(cx)*9.);float r0=h1(uvec2(uint(cx),3u));vec3 c=vec3(.80,.76,.68)*(.75+.35*r0)*mix(tw,.9,smoothstep(.4,1.,fw))*(.06+1.5*s*max(dot(vN,L)*.8+.2,.05))*(1.-.8*vShadow)*spot(vP.xy);c*=mix(.35,1.,smoothstep(0.,26.,k.y-wl));c*=uExp;o=vec4(pow(c/(1.+c*.35),vec3(1./2.2)),1);return;}
 float rel=clamp(vLay/max(ht,.05),0.,1.);
 vec3 T=normalize(vN*1.15+(vTu*lean.x+vTv*lean.y)*(.25+.9*rel)+ (vTu*(fr-.5)+vTv*(fr2-.5))*.7*fl);
 float ndl=dot(vN,L);float wrap=clamp((ndl+.18)/1.18,0.,1.);
 float tl=dot(T,L),tv=dot(T,V);
 float diff=sqrt(max(0.,1.-tl*tl));float spec=pow(max(0.,diff*sqrt(max(0.,1.-tv*tv))-tl*tv),14.);
 float sheen=pow(1.-clamp(abs(dot(T,V)),0.,1.),2.2)*spot(vP.xy);spec*=spot(vP.xy);
 float ao=mix(.05,1.,pow(rel,1.5));ao=mix(ao,.78,lod*.8);
 float sh=1.-.93*vShadow;
 float abr=1.+(ns(vec2(cell.y*.11,3.))-.5)*.3+(r1-.5)*.26*(1.-lod)+vNs.z*.18;
 vec3 key=vec3(1.,.93,.84)*3.0*spot(vP.xy),fill=vec3(.36,.42,.54)*.2,rimc=vec3(1.,.92,.84);
 vec3 c=dye*abr*(key*wrap*(.35+.65*diff)*sh+fill*(.5+.5*vN.y)+vec3(.04));
 c+=(dye*.75+.02)*rimc*(sheen*.9*(wrap*sh+.05)+spec*.35*wrap*sh);
 c*=ao;c*=mix(1.,.86+.3*fr,fl);c*=exp(dot(nap,vec2(-.32,-.95))*.98-.14*nl);
 float g0=max(0.,uGlowC.w);bool hot=t.a>.985;
 if(uDim>0.){float isF=step(.97,t0.a);c=mix(mix(c,c*.16,uDim),mix(c,pow(uGlowC.rgb,vec3(2.2))*(.5+1.9*rel),uDim),isF);}
 float d=length(uCam-vP);c=mix(c,uFog,1.-exp(-pow(max(0.,d-uFogD)*.22,2.)));
 c*=uExp;c=c/(1.+c*.3);o=vec4(pow(max(c,0.),vec3(1./2.2)),1);}`;
const pre =
  VS.slice(VS.indexOf('uniform mat4'), VS.indexOf('uniform vec2 uGrid')) + VS.slice(VS.indexOf('float fold('), VS.indexOf('void main'));
const foldSrc = VS.slice(VS.indexOf('float fold('), VS.indexOf('uniform vec3 uOff'));
const SF =
  `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform vec2 uSize;uniform float uSeed,uFold,uT;uniform vec3 uL;` +
  foldSrc +
  `void main(){vec2 p=(q-.5)*uSize;p.y=-p.y;float z=fold(p),oc=0.;vec3 L=normalize(uL);for(int i=1;i<=28;i++){float t=.035*float(i)*(1.+.09*float(i));vec2 c=p+L.xy*t;if(abs(c.x)>uSize.x*.5||abs(c.y)>uSize.y*.5)break;oc=max(oc,(fold(c)-z-L.z*t)/(t*.5+.05));}o=vec4(vec3(clamp(oc*1.6,0.,1.)),1);}`;
const TV =
  `#version 300 es
precision highp float;precision highp int;layout(location=0) in vec3 a;` +
  pre +
  `uniform vec3 uCam;uniform float uAmt,uH,uWd;uniform vec4 uSpot;out float t,sd,br;
float h1(float n){return fract(sin(n*91.345)*47453.5453);}
void main(){vec2 uv=a.xy;float r=a.z;t=float(gl_VertexID/2)/13.;sd=float(gl_VertexID&1)*2.-1.;vec3 b=W(S(uv));float e=.0015;vec3 n=normalize(cross(S(uv+vec2(0,e))-S(uv-vec2(0,e)),S(uv+vec2(e,0))-S(uv-vec2(e,0))));n=W(n)-uOff;
 float g=smoothstep(0.,1.,clamp(uAmt*1.9-r*.9,0.,1.));g=g*(1.+.25*sin(g*3.14159));float H=uH*(.55+.75*h1(r*7.+1.))*g;float an=h1(r*3.+2.)*6.283;
 vec3 sw=vec3(cos(an),sin(an),0.)*(.3*t*t)+vec3(sin(uT*.9+r*40.+t*2.),cos(uT*.7+r*31.),0.)*.05*t*t;
 vec3 p=b+(n*t*(1.-.18*t*t)+sw)*H+n*.02;vec3 v=normalize(uCam-p);vec3 s=normalize(cross(v,n+sw*2.*t));p+=s*sd*uWd*(1.-.35*t+smoothstep(.86,1.,t)*1.1)*step(.001,g);
 br=mix(.35,1.,1.-smoothstep(uSpot.z+.4,uSpot.z+uSpot.w+.6,length(p.xy-uSpot.xy)));gl_Position=uVP*vec4(p,1);}`;
const TF = `#version 300 es
precision highp float;in float t,sd,br;out vec4 o;uniform vec4 uGlowC;void main(){float s=sqrt(max(0.,1.-sd*sd));vec3 c=pow(uGlowC.rgb,vec3(2.2))*(.12+1.25*t)*(.35+.9*s)*br;c+=vec3(.5,.6,.5)*pow(t,6.)*s*.5*br;o=vec4(pow(c/(1.+c*.2),vec3(1./2.2)),1);}`;
export function mk(cv, opt = {}) {
  const g = cv.getContext('webgl2', {
    antialias: opt.aa ?? false,
    alpha: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: !!opt.keep,
    powerPreference: 'high-performance',
  });
  const c = (t, s) => {
    const x = g.createShader(t);
    g.shaderSource(x, s);
    g.compileShader(x);
    if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(x));
    return x;
  };
  const pr = g.createProgram();
  g.attachShader(pr, c(g.VERTEX_SHADER, VS));
  g.attachShader(pr, c(g.FRAGMENT_SHADER, FS));
  g.linkProgram(pr);
  if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(pr));
  g.useProgram(pr);
  const U = {};
  for (let i = 0; i < g.getProgramParameter(pr, g.ACTIVE_UNIFORMS); i++) {
    const n = g.getActiveUniform(pr, i).name;
    U[n] = g.getUniformLocation(pr, n);
  }
  const fp = g.createProgram();
  g.attachShader(
    fp,
    c(
      g.VERTEX_SHADER,
      `#version 300 es
precision highp float;uniform mat4 uVP;uniform float uZ;uniform vec2 uC;out vec2 p;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;p=q*26.+uC;gl_Position=uVP*vec4(p,uZ,1);}`,
    ),
  );
  g.attachShader(
    fp,
    c(
      g.FRAGMENT_SHADER,
      `#version 300 es
precision highp float;in vec2 p;out vec4 o;uniform vec4 uSpot;uniform vec3 uFc,uSun;uniform vec4 uBox[14];uniform int uN;uniform float uSoft;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){float s=mix(.05,1.,1.-smoothstep(uSpot.z,uSpot.z+uSpot.w,length((p-uSpot.xy)*vec2(1.,1.15))));float g=.8+.25*n(p*1.3)+.12*n(p*7.)+.05*n(p*60.);float sh=0.;for(int i=0;i<uN;i++){vec2 d=abs(p-uBox[i].xy+normalize(uSun.xy)*uSoft*.55)-uBox[i].zw;float e=length(max(d,0.))+min(max(d.x,d.y),0.);sh=max(sh,1.-smoothstep(-uSoft*.4,uSoft,e));}
 vec3 c=uFc*g*s*(1.-.9*sh);o=vec4(pow(c/(1.+c*.3),vec3(1./2.2)),1);}`,
    ),
  );
  g.linkProgram(fp);
  if (!g.getProgramParameter(fp, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(fp));
  const F = {};
  for (const n of ['uVP', 'uZ', 'uSpot', 'uFc', 'uSun', 'uBox', 'uN', 'uSoft', 'uC']) F[n] = g.getUniformLocation(fp, n);
  const tp = g.createProgram();
  g.attachShader(tp, c(g.VERTEX_SHADER, TV));
  g.attachShader(tp, c(g.FRAGMENT_SHADER, TF));
  g.linkProgram(tp);
  if (!g.getProgramParameter(tp, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(tp));
  const Q = {};
  for (let i = 0; i < g.getProgramParameter(tp, g.ACTIVE_UNIFORMS); i++) {
    const n = g.getActiveUniform(tp, i).name;
    Q[n] = g.getUniformLocation(tp, n);
  }
  const sp = g.createProgram();
  g.attachShader(
    sp,
    c(
      g.VERTEX_SHADER,
      `#version 300 es
out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(q*2.-1.,0,1);}`,
    ),
  );
  g.attachShader(sp, c(g.FRAGMENT_SHADER, SF));
  g.linkProgram(sp);
  if (!g.getProgramParameter(sp, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(sp));
  const fb = g.createFramebuffer(),
    empty = g.createVertexArray();
  const shade = (o, s) => {
    const t = g.createTexture();
    g.activeTexture(g.TEXTURE2);
    g.bindTexture(g.TEXTURE_2D, t);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 320, 320, 0, g.RGBA, g.UNSIGNED_BYTE, null);
    for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR);
    for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
    const v = g.getParameter(g.VIEWPORT);
    g.bindFramebuffer(g.FRAMEBUFFER, fb);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    g.viewport(0, 0, 320, 320);
    g.disable(g.DEPTH_TEST);
    g.useProgram(sp);
    g.bindVertexArray(empty);
    const u = (n) => g.getUniformLocation(sp, n),
      C = Math.cos(o.rot),
      Z = Math.sin(o.rot),
      L = o.sun;
    g.uniform2f(u('uSize'), ...s);
    g.uniform1f(u('uSeed'), o.seed);
    g.uniform1f(u('uFold'), o.fold);
    g.uniform1f(u('uT'), 0);
    g.uniform3f(u('uL'), L[0] * C + L[1] * Z, -L[0] * Z + L[1] * C, L[2]);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    g.enable(g.DEPTH_TEST);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.viewport(...v);
    g.bindVertexArray(mva);
    g.useProgram(pr);
    g.activeTexture(g.TEXTURE0);
    return t;
  };
  let nI = 0,
    mva = null;
  const mesh = (nx, ny) => {
    const v = new Float32Array((nx + 1) * (ny + 1) * 2);
    let j = 0;
    for (let y = 0; y <= ny; y++)
      for (let x = 0; x <= nx; x++) {
        v[j++] = x / nx;
        v[j++] = y / ny;
      }
    const I = new Uint32Array(nx * ny * 6);
    j = 0;
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        const a = y * (nx + 1) + x,
          b = a + 1,
          d = a + nx + 1,
          e = d + 1;
        I.set([a, d, b, b, d, e], j);
        j += 6;
      }
    const va = (mva = g.createVertexArray());
    g.bindVertexArray(va);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, v, g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, I, g.STATIC_DRAW);
    nI = I.length;
  };
  mesh(opt.nx || 260, opt.ny || 260);
  const tex = (im) => {
    const t = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, t);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im);
    g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    const e = g.getExtension('EXT_texture_filter_anisotropic');
    if (e) g.texParameterf(g.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return { t, w: im.width, h: im.height };
  };
  const nap = g.createTexture();
  const setNap = (d, w, h) => {
    g.activeTexture(g.TEXTURE1);
    g.bindTexture(g.TEXTURE_2D, nap);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, d);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    g.activeTexture(g.TEXTURE0);
  };
  setNap(new Uint8Array([128, 128, 128, 255]), 1, 1);
  const flat = g.createTexture();
  g.activeTexture(g.TEXTURE1);
  g.bindTexture(g.TEXTURE_2D, flat);
  g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
  g.activeTexture(g.TEXTURE0);
  const sub = (a, b) => a.map((x, i) => x - b[i]),
    nm = (a) => {
      const l = Math.hypot(...a);
      return a.map((x) => x / l);
    },
    cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vp = (cam, at, up, fov, as, sx, sy) => {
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
  g.enable(g.DEPTH_TEST);
  const D = {
    size: null,
    pile: 0.045,
    layers: 26,
    t: 0,
    fold: 0.25,
    roll: -1,
    rollR: 0.32,
    shadow: 1,
    seed: 0,
    sag: 0,
    sun: [-0.75, 0.5, 0.5],
    woven: 1,
    dim: 0,
    fib: 4,
    exp: 1,
    fog: [0.008, 0.008, 0.009],
    fogD: 9,
    cam: [0, -2, 4],
    at: [0, 0, 0],
    up: [0, 1, 0],
    fov: 0.6,
    sx: 0,
    sy: 0,
    off: [0, 0, 0],
    rot: 0,
    glow: [0.5, 0.88, 0.78, 1],
    spot: [0, 0, 20, 1],
    dye: [0.7, 0.05, 0.02],
  };
  return {
    g,
    tex,
    setNap,
    mesh,
    D,
    vp,
    clear(r = 0, gg = 0, b = 0, a = 0) {
      g.bindFramebuffer(g.FRAMEBUFFER, null);
      g.viewport(0, 0, cv.width, cv.height);
      g.clearColor(r, gg, b, a);
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    },
    floor(o) {
      o = { ...D, floorZ: -0.16, fc: [0.0135, 0.013, 0.0135], soft: 0.35, boxes: [], ...o };
      g.useProgram(fp);
      g.uniformMatrix4fv(F.uVP, false, vp(o.cam, o.at, o.up, o.fov, cv.width / cv.height, o.sx, o.sy));
      g.uniform1f(F.uZ, o.floorZ);
      g.uniform2f(F.uC, o.cam[0], o.cam[1]);
      g.uniform4f(F.uSpot, ...o.spot);
      g.uniform3f(F.uFc, ...o.fc);
      g.uniform3f(F.uSun, ...o.sun);
      g.uniform1f(F.uSoft, o.soft);
      g.uniform1i(F.uN, o.boxes.length);
      if (o.boxes.length) g.uniform4fv(F.uBox, o.boxes.flat());
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      g.useProgram(pr);
    },
    pts(a) {
      const va = g.createVertexArray();
      g.bindVertexArray(va);
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
      g.bufferData(g.ARRAY_BUFFER, a, g.STATIC_DRAW);
      g.enableVertexAttribArray(0);
      g.vertexAttribPointer(0, 3, g.FLOAT, false, 0, 0);
      g.vertexAttribDivisor(0, 1);
      g.bindVertexArray(mva);
      return { va, n: a.length / 3 };
    },
    threads(tx, P, o) {
      o = { ...D, amt: 1, h: 0.42, wd: 0.0055, ...o };
      if (o.amt <= 0) return;
      g.useProgram(tp);
      g.bindVertexArray(P.va);
      g.uniformMatrix4fv(Q.uVP, false, vp(o.cam, o.at, o.up, o.fov, cv.width / cv.height, o.sx, o.sy));
      const s = o.size || [(4 * tx.w) / tx.h, 4];
      g.uniform2f(Q.uSize, ...s);
      for (const [k, v] of Object.entries({
        uT: o.t,
        uFold: o.fold,
        uRoll: o.roll,
        uRollR: o.rollR,
        uSeed: o.seed,
        uSag: o.sag,
        uAmt: o.amt,
        uH: o.h,
        uWd: o.wd,
      }))
        Q[k] && g.uniform1f(Q[k], v);
      g.uniform3f(Q.uOff, ...o.off);
      g.uniform2f(Q.uRot, Math.cos(o.rot), Math.sin(o.rot));
      g.uniform3f(Q.uCam, ...o.cam);
      g.uniform4f(Q.uSpot, ...o.spot);
      g.uniform4f(Q.uGlowC, ...o.glow);
      g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 28, P.n);
      g.bindVertexArray(mva);
      g.useProgram(pr);
    },
    warm(tx, o) {
      o = { ...D, ...o };
      tx.sh ??= shade(o, o.size);
    },
    draw(tx, o) {
      o = { ...D, ...o };
      const s = o.size || [(4 * tx.w) / tx.h, 4];
      tx.sh ??= shade(o, s);
      g.activeTexture(g.TEXTURE2);
      g.bindTexture(g.TEXTURE_2D, tx.sh);
      g.uniform1i(U.uShT, 2);
      const m = vp(o.cam, o.at, o.up, o.fov, cv.width / cv.height, o.sx, o.sy);
      g.uniformMatrix4fv(U.uVP, false, m);
      g.uniform2f(U.uSize, ...s);
      g.uniform1f(U.uPile, o.pile);
      g.uniform3f(U.uOff, ...o.off);
      g.uniform2f(U.uRot, Math.cos(o.rot), Math.sin(o.rot));
      g.uniform1f(U.uL, o.layers);
      g.uniform1f(U.uT, o.t);
      g.uniform1f(U.uFold, o.fold);
      g.uniform1f(U.uRoll, o.roll);
      g.uniform1f(U.uRollR, o.rollR);
      g.uniform1f(U.uSh, o.shadow);
      g.uniform1f(U.uSeed, o.seed);
      g.uniform1f(U.uSag, o.sag);
      g.uniform3f(U.uSun, ...o.sun);
      g.uniform3f(U.uCam, ...o.cam);
      g.uniform2f(U.uGrid, tx.w, tx.h);
      g.uniform1f(U.uWoven, o.woven);
      g.uniform1f(U.uDim, o.dim);
      g.uniform1f(U.uFib, o.fib);
      g.uniform1f(U.uExp, o.exp);
      g.uniform3f(U.uFog, ...o.fog);
      g.uniform1f(U.uFogD, o.fogD);
      g.uniform4f(U.uGlowC, ...o.glow);
      g.uniform3f(U.uDye, ...o.dye);
      g.uniform4f(U.uSpot, ...o.spot);
      g.uniform1i(U.uTex, 0);
      g.uniform1i(U.uNap, 1);
      g.activeTexture(g.TEXTURE1);
      g.bindTexture(g.TEXTURE_2D, o.nap === false ? flat : nap);
      g.activeTexture(g.TEXTURE0);
      g.bindTexture(g.TEXTURE_2D, tx.t);
      g.drawElementsInstanced(g.TRIANGLES, nI, g.UNSIGNED_INT, 0, o.layers);
      return m;
    },
  };
}
