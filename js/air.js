// The computed air around the car: loads the averaged flow field and turns it into smoke, yarn tufts, surface pressure and a slice.
// Speeds in the field are fractions of the free wind, so one field serves every road speed.
import * as THREE from 'three';
import { clamp, lerp } from './kin.js';
export const SLOW = 10; // everything on this page runs ten times slower than real life
const V3 = THREE.Vector3;
export async function loadAir() {
  const res = await fetch('assets/wind.bin.gz'); if (!res.ok) throw new Error('wind ' + res.status); const blob = await res.blob(), head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  const buf = head[0] === 0x1f && head[1] === 0x8b ? await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : await blob.arrayBuffer(), hl = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), D = new Uint8Array(buf, 4 + hl);
  return Air.unpack(H, D);
}
export class Air {
  static unpack(H, D) { const C = {};
  for (const c of H.cases) { const n = H.nx * H.ny * c.nz, ch = []; for (let k = 0; k < 5; k++) { const s = D.subarray(c.at + k * n, c.at + (k + 1) * n), o = k === 4 ? new Uint8Array(n) : new Int8Array(n); let p = 0; for (let i = 0; i < H.nx * H.ny; i++) { let v = 0; for (let j = 0; j < c.nz; j++) { v = (v + s[p]) & 255; o[p++] = v; } } ch.push(o); } C[c.roof + c.yaw] = { ...c, ch }; } return new Air(H, C); }
  constructor(H, C) { this.H = H; this.C = C; this.roof = 'up'; this.yaw = 0; this.a = new Float64Array(5); this.b = new Float64Array(5); this.tex = {}; }
  // side wind is mixed from the two computed cases, straight on and 12 degrees; from the left is the mirror image
  set(roof, yaw) { this.roof = roof; this.yaw = clamp(yaw, -16, 16); }
  one(c, x, y, z, out) {
    const H = this.H; let s = 1; if (!c.yaw && z < 0) { z = -z; s = -1; } const fx = clamp((x - H.x0) / H.dx, 0, H.nx - 1.001), fy = clamp((y - H.y0) / H.dx, 0, H.ny - 1.001), fz = clamp((z - c.z0) / H.dx, 0, c.nz - 1.001), i = fx | 0, j = fy | 0, k = fz | 0, u = fx - i, v = fy - j, w = fz - k, a = H.ny * c.nz, q = i * a + j * c.nz + k;
    const w0 = (1 - u) * (1 - v), w1 = (1 - u) * v, w2 = u * (1 - v), w3 = u * v, n = c.nz; for (let e = 0; e < 5; e++) { const f = c.ch[e]; out[e] = (w0 * (f[q] * (1 - w) + f[q + 1] * w) + w1 * (f[q + n] * (1 - w) + f[q + n + 1] * w) + w2 * (f[q + a] * (1 - w) + f[q + a + 1] * w) + w3 * (f[q + a + n] * (1 - w) + f[q + a + n + 1] * w)) * (e < 3 ? H.sv : e === 3 ? H.sp : H.st); } out[2] *= s; return out;
  }
  // [vx, vy, vz, pressure coefficient, unsteadiness]
  at(x, y, z, out = this.a) {
    const t = Math.abs(this.yaw) / 12, m = this.yaw < 0 ? -1 : 1; this.one(this.C[this.roof + 0], x, y, z, out); if (t > .01) { const b = this.one(this.C[this.roof + 12], x, y, z * m, this.b); b[2] *= m; for (let e = 0; e < 5; e++) out[e] += (b[e] - out[e]) * t; } return out;
  }
  // the path a puff of smoke takes from here: points, the time it needs, how fast, how churned up
  // (smoke spreads where the air is ragged, above all in the slow air the car leaves behind)
  path(p, ds = .035, max = 250) {
    const P = []; let [x, y, z] = p, tau = 0, mix = 0, slow = 0; for (let i = 0; i < max; i++) {
      let a = this.at(x, y, z), s = Math.hypot(a[0], a[1], a[2]); const k = a[4]; mix += (Math.max(0, k - .11) * 1.3 + (x < -.6 ? clamp((.82 - s) / .6) * .15 : 0)) * ds; P.push([x, y, z, tau, s, k, mix]); if (x < -4.35 || Math.abs(z) > 1.55 || y > 2.0) break; const u = Math.max(s, .06); slow = s < .035 ? slow + 1 : 0; if (slow > 40) break;
      const h = ds * clamp(.35 + u, .35, 1), mx = x + a[0] / u * h * .5, my = y + a[1] / u * h * .5, mz = z + a[2] / u * h * .5; a = this.at(mx, my, mz); s = Math.max(.06, Math.hypot(a[0], a[1], a[2])); const nx = a[0] / s * h, ny = a[1] / s * h, nz = a[2] / s * h; x += nx; y = Math.max(.02, y + ny); z += nz; tau += h / Math.max(s, .05); } return P;
  }
  // pressure and speed as a 3D picture for the graphics card
  volume(key) {
    if (this.tex[key]) return this.tex[key]; const c = this.C[key], H = this.H, n = H.nx * H.ny * c.nz, d = new Uint8Array(n * 4), sp = new Float32Array(n), na = H.ny * c.nz; for (let q = 0; q < n; q++) sp[q] = Math.hypot(c.ch[0][q], c.ch[1][q], c.ch[2][q]) * H.sv;
    // carry the air speed a few cells into the body, so the sheet has no staircase where it meets the car
    for (let pass = 0; pass < 2; pass++) { const f = []; for (let q = na; q < n - na; q++) if (!sp[q]) { let s = 0, w = 0; for (const o of [na, -na, c.nz, -c.nz, 1, -1]) if (sp[q + o] > 0) { s += sp[q + o]; w++; } if (w) f.push([q, s / w]); } for (const [q, v] of f) sp[q] = v; }
    for (let i = 0; i < H.nx; i++) for (let j = 0; j < H.ny; j++) for (let k = 0; k < c.nz; k++) { const q = (i * H.ny + j) * c.nz + k, o = (i * H.ny + j) * c.nz + k; d[o * 4] = clamp(sp[q] / 2 * 255, 0, 255); d[o * 4 + 1] = clamp(c.ch[3][q] * H.sp / 3.2 * 255 + 170, 0, 255); d[o * 4 + 2] = c.ch[4][q]; d[o * 4 + 3] = 255; }
    const t = new THREE.Data3DTexture(d, c.nz, H.ny, H.nx); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return this.tex[key] = t;
  }
}
/* ---- color by real speed: still air is violet-blue, 100 mph is white, 200 mph is red ---- */
export const RAMP = [[0, [.16, .16, .62]], [30, [.10, .42, .95]], [60, [.16, .80, .92]], [90, [.80, .95, .86]], [120, [1.0, .82, .34]], [155, [1.0, .42, .14]], [200, [.92, .10, .16]]];
const GL_RAMP = `vec3 ramp(float m){${RAMP.slice(1).map(([b, c], i) => { const [a, d] = RAMP[i]; return `if(m<${b.toFixed(1)})return mix(vec3(${d}),vec3(${c}),(m-${a.toFixed(1)})/${(b - a).toFixed(1)});`; }).join('')}return vec3(${RAMP.at(-1)[1]});}`;
const NOISE = 'float h1(vec2 p){return fract(sin(dot(p,vec2(41.7,289.3)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}float fb(vec2 p){return n2(p)*.55+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.15;}';
const css = c => `rgb(${c.map(v => Math.round(Math.pow(clamp(v), 1 / 1.6) * 255)).join()})`; export const rampCSS = `linear-gradient(90deg,${RAMP.map(([m, c]) => css(c) + ' ' + m / 2 + '%').join()})`;
// shared by every shader here: clock (in metres the free wind has travelled), road speed, day or night
export const mkU = () => ({ t: { value: 0 }, mph: { value: 65 }, ink: { value: 1 } });

/* ---- smoke: a handful of streams from nozzles on a rake ---- */
export class Smoke {
  constructor(air, U, n = 11, len = 250) {
    this.air = air; this.n = n; this.len = len; const c = n * len * 2, g = this.g = new THREE.BufferGeometry(), at = (k, s) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(c * s), s).setUsage(THREE.DynamicDrawUsage)); at('position', 3); at('tn', 3); at('d', 4); at('e', 2); const I = [], e = g.attributes.e.array; for (let q = 0; q < n; q++) for (let i = 0; i < len; i++) { const o = (q * len + i) * 2; for (const s of [0, 1]) { e[(o + s) * 2] = s * 2 - 1; e[(o + s) * 2 + 1] = q; } if (i) I.push(o - 2, o - 1, o + 1, o - 2, o + 1, o); } g.setIndex(I);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { ...U, on: { value: 1 } }, vertexShader: `attribute vec3 tn;attribute vec4 d;attribute vec2 e;uniform float t,mph;varying vec4 vd;varying vec3 ve;
void main(){vd=d;float ph=(d.x-t)*2.6+e.y*17.,am=min(.16,d.w*.20)*smoothstep(0.,.5,d.x)*(.55+.45*min(1.,mph/70.));vec3 p=position,a=normalize(cross(tn,vec3(.02,1.,.03))),b=cross(tn,a);
p+=a*am*(sin(ph)+.5*sin(ph*2.3+1.7))+b*am*(cos(ph*.83+2.)+.5*cos(ph*2.1));p.y=max(p.y,.012);
vec4 m=viewMatrix*vec4(p,1.);vec3 q=normalize((viewMatrix*vec4(tn,0.)).xyz),n=normalize(cross(q,normalize(-m.xyz)));float w=.0105+min(.085,d.w*.115+d.x*.0012);m.xyz+=n*e.x*w;ve=vec3(e,w);gl_Position=projectionMatrix*m;}`, fragmentShader: `varying vec4 vd;varying vec3 ve;uniform float t,mph,ink,on;${GL_RAMP}${NOISE}
void main(){float r=abs(ve.x),k=1.-r*r;k*=k;float u=(vd.x-t)*3.1,f=fb(vec2(u,ve.y*9.+ve.x*1.4)),lump=smoothstep(.18,.86,f),thin=.0125/ve.z;float a=k*(.30+1.05*lump)*(.34+.66*thin)*on*smoothstep(0.,.10,vd.z);vec3 c=ramp(vd.y*mph);c=mix(c,c*c*.38,1.-ink);c+=vec3(.10,.16,.20)*ink*smoothstep(.45,.10,vd.y);gl_FragColor=vec4(c*mix(1.,1.55,ink)*(.75+.5*lump),clamp(a*mix(1.7,1.0,ink),0.,.95));}` })); this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.userData.nomirror = true;
  }
  seed(S) { const g = this.g.attributes, P = g.position.array, T = g.tn.array, D = g.d.array, L = this.len; S.forEach((s, q) => { const A = this.air.path(s, .035, L), n = A.length; for (let i = 0; i < L; i++) { const k = Math.min(i, n - 1), p = A[k], a = A[Math.max(0, k - 1)], b = A[Math.min(n - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, life = i < n ? Math.min(1, (n - 1 - i) / 34) : 0; for (const e of [0, 1]) { const o = (q * L + i) * 2 + e; P[o * 3] = p[0]; P[o * 3 + 1] = p[1]; P[o * 3 + 2] = p[2]; T[o * 3] = (b[0] - a[0]) / l; T[o * 3 + 1] = (b[1] - a[1]) / l; T[o * 3 + 2] = (b[2] - a[2]) / l; D[o * 4] = p[3]; D[o * 4 + 1] = p[4]; D[o * 4 + 2] = life; D[o * 4 + 3] = p[6]; } } }); for (const k of ['position', 'tn', 'd']) g[k].needsUpdate = true; }
}
/* ---- specks of dust all through the air, so you see how fast it is moving ---- */
export class Dust {
  constructor(air, U, n = 130) {
    this.air = air; this.n = n; this.p = Array.from({ length: n }, () => this.born([], Math.random() * 7.4 - 4)); const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3)); g.setAttribute('v', new THREE.BufferAttribute(new Float32Array(n * 16), 4)); g.setAttribute('e', new THREE.BufferAttribute(Float32Array.from({ length: n * 8 }, (_, i) => [-1, 0, 1, 0, -1, 1, 1, 1][i % 8]), 2)); g.setIndex(Array.from({ length: n }, (_, i) => [0, 1, 3, 0, 3, 2].map(k => i * 4 + k)).flat());
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { ...U, on: { value: 1 } }, vertexShader: `attribute vec4 v;attribute vec2 e;uniform float mph;varying float s,a;varying vec2 ve;void main(){float l=length(v.xyz);s=l;ve=e;float len=.012+l*mph*.0028;vec3 p=position-v.xyz/max(l,.01)*len*e.y;vec4 m=viewMatrix*vec4(p,1.);vec3 q=normalize((viewMatrix*vec4(v.xyz,0.)).xyz),n=normalize(cross(q,normalize(-m.xyz)));m.xyz+=n*e.x*.0021;a=v.w;gl_Position=projectionMatrix*m;}`, fragmentShader: `varying float s,a;varying vec2 ve;uniform float mph,ink,on;${GL_RAMP}void main(){vec3 c=ramp(s*mph);c=mix(c*.55,c*1.3,ink);gl_FragColor=vec4(c,a*on*(1.-ve.x*ve.x)*(1.-ve.y*.85)*.62);}` })); this.m.frustumCulled = false; this.m.renderOrder = 5; this.m.userData.nomirror = true;
  }
  born(p, x) { p[0] = x; const r = Math.random(); p[1] = .05 + 1.75 * r; p[2] = (Math.random() * 2 - 1) * 1.45; p[3] = 0; return p; }
  tick(dt, ms) { const P = this.g.attributes.position.array, V = this.g.attributes.v.array; for (let i = 0; i < this.n; i++) { const p = this.p[i], a = this.air.at(p[0], p[1], p[2]), s = Math.hypot(a[0], a[1], a[2]); p[0] += a[0] * ms * dt; p[1] = Math.max(.03, p[1] + a[1] * ms * dt); p[2] += a[2] * ms * dt; p[3] += dt; if (p[0] < -4.3 || s < .03 && p[3] > .2 || Math.abs(p[2]) > 1.6) this.born(p, 3.3 + Math.random() * .3); const f = clamp((3.4 - p[0]) * 1.4) * clamp((p[0] + 4.3) * 1.2) * clamp(p[3] * 4); for (let k = 0; k < 4; k++) { const o = i * 4 + k; P[o * 3] = p[0]; P[o * 3 + 1] = p[1]; P[o * 3 + 2] = p[2]; V[o * 4] = a[0]; V[o * 4 + 1] = a[1]; V[o * 4 + 2] = a[2]; V[o * 4 + 3] = f; } } this.g.attributes.position.needsUpdate = this.g.attributes.v.needsUpdate = true; }
}
/* ---- yarn tufts: taped to the skin at one end, they lie along the air that reaches them ---- */
export class Tufts {
  constructor(air, U) {
    this.air = air; const T = this.T = air.H.tufts, S = 7, n = T.length, g = this.g = new THREE.BufferGeometry(), c = n * (S + 1) * 2, B = new Float32Array(c * 3), N = new Float32Array(c * 3), E = new Float32Array(c * 3), I = []; T.forEach((t, i) => { for (let k = 0; k <= S; k++) for (const s of [0, 1]) { const o = (i * (S + 1) + k) * 2 + s; B.set([t[0] + t[3] * .004, t[1] + t[4] * .004, t[2] + t[5] * .004], o * 3); N.set([t[3], t[4], t[5]], o * 3); E.set([k / S, s * 2 - 1, i], o * 3); if (k && s) { const q = o - 1; I.push(q - 2, q - 1, q + 1, q - 2, q + 1, q); } } }); g.setAttribute('position', new THREE.BufferAttribute(B, 3)); g.setAttribute('nn', new THREE.BufferAttribute(N, 3)); g.setAttribute('e', new THREE.BufferAttribute(E, 3)); g.setAttribute('w', new THREE.BufferAttribute(new Float32Array(c * 4), 4)); g.setAttribute('on', new THREE.BufferAttribute(new Float32Array(c), 1)); g.setIndex(I); this.S = S;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: 2, uniforms: { ...U, time: { value: 0 } }, vertexShader: `attribute vec3 nn,e;attribute vec4 w;attribute float on;uniform float mph,time;varying float loose,sh;varying vec2 ve;
void main(){float s=length(w.xyz),q=s*mph/17.;q=q*q;float pull=q/(1.+q);vec3 f=w.xyz/max(s,.02);f=normalize(f-nn*min(0.,dot(f,nn))+nn*.06);vec3 g=vec3(0.,-1.,0.);g=normalize(g-nn*min(0.,dot(g,nn))+nn*.10);vec3 side=normalize(cross(nn,f)+vec3(1e-4));
float a=e.x,churn=clamp(w.w*2.6,0.,1.),ph=time*(2.+min(26.,s*mph*.22))+e.z*2.4;vec3 d=normalize(mix(g,f,pull));float sw=(.10+1.25*churn)*pull;float L=.098;
vec3 p=position+d*L*a+side*L*sw*a*(.62*sin(ph-a*4.2)+.38*sin(ph*1.7-a*7.+1.))*a+nn*L*sw*.55*a*abs(sin(ph*.83-a*3.));p+=vec3(0.,-1.,0.)*(1.-pull)*.012*a*a;loose=max(churn,smoothstep(.55,.22,s))*smoothstep(12.,30.,mph);sh=.72+.28*a;ve=e.xy;
vec4 m=viewMatrix*vec4(p,1.);vec3 t=normalize((viewMatrix*vec4(d,0.)).xyz),n=normalize(cross(t,normalize(-m.xyz)));m.xyz+=n*e.y*.0024*(1.-.45*a*a)*on;gl_Position=projectionMatrix*m;gl_Position.z-=.0006*gl_Position.w;if(on<.5)gl_Position=vec4(2.,2.,2.,1.);}`, fragmentShader: `varying float loose,sh;varying vec2 ve;void main(){vec3 c=mix(vec3(.98,.93,.62),vec3(1.,.22,.10),smoothstep(.30,.85,loose));float r=1.-ve.y*ve.y*.65;gl_FragColor=vec4(c*sh*r*1.1,1.);}` })); this.m.frustumCulled = false; this.m.renderOrder = 4; this.m.userData.nomirror = true;
  }
  feel(roofUp) { const W = this.g.attributes.w.array, O = this.g.attributes.on.array, S = this.S; let loose = 0, n = 0; this.T.forEach((t, i) => { const a = this.air.at(t[0] + t[3] * .075, t[1] + t[4] * .075, t[2] + t[5] * .075), on = !t[6] || roofUp ? 1 : 0; if (on) { n++; if (a[4] > .19 || Math.hypot(a[0], a[1], a[2]) < .38) loose++; } for (let k = 0; k < (S + 1) * 2; k++) { const o = i * (S + 1) * 2 + k; W[o * 4] = a[0]; W[o * 4 + 1] = a[1]; W[o * 4 + 2] = a[2]; W[o * 4 + 3] = a[4]; O[o] = on; } }); this.g.attributes.w.needsUpdate = this.g.attributes.on.needsUpdate = true; return loose / n; }
}
/* ---- pressure painted on the skin, in real units: neutral when slow, stronger with the square of the speed ---- */
const VOL = `precision highp sampler3D;uniform sampler3D v0,v1;uniform vec4 g0,g1;uniform vec3 gd;uniform float mixY,mir;
vec4 vol(vec3 p){vec3 a=vec3(abs(p.z)-g0.x,p.y-g0.y,p.x-g0.z)/gd.x,b=vec3(p.z*mir-g1.x,p.y-g1.y,p.x-g1.z)/gd.x;vec3 s0=vec3(g0.w,gd.y,gd.z),s1=vec3(g1.w,gd.y,gd.z);return mix(texture(v0,(a+.5)/s0),texture(v1,(b+.5)/s1),mixY);}`;
export class Volume { // uniforms that point the shaders at the right pair of fields
  constructor(air) { this.air = air; const H = air.H; this.u = { v0: { value: null }, v1: { value: null }, g0: { value: new THREE.Vector4() }, g1: { value: new THREE.Vector4() }, gd: { value: new V3(H.dx, H.ny, H.nx) }, mixY: { value: 0 }, mir: { value: 1 } }; }
  sync() { const { air, u } = this, H = air.H, a = air.C[air.roof + 0], b = air.C[air.roof + 12]; u.v0.value = air.volume(air.roof + 0); u.v1.value = air.volume(air.roof + 12); u.g0.value.set(a.z0, H.y0, H.x0, a.nz); u.g1.value.set(b.z0, H.y0, H.x0, b.nz); u.mixY.value = Math.abs(air.yaw) / 12; u.mir.value = air.yaw < 0 ? -1 : 1; }
}
export const pressMat = (U, vol) => new THREE.ShaderMaterial({ side: 2, uniforms: { ...U, ...vol.u }, vertexShader: 'varying vec3 n,p,q;void main(){q=(modelMatrix*vec4(position,1.)).xyz;n=normalize(mat3(modelMatrix)*normal);vec4 m=modelViewMatrix*vec4(position,1.);p=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: `varying vec3 n,p,q;uniform float mph,ink;${VOL}
vec3 col(float x){vec3 z=vec3(.30,.31,.33);return x>0.?mix(mix(z,vec3(1.,.60,.16),min(1.,x*1.8)),vec3(.95,.07,.07),smoothstep(.45,1.,x)):mix(mix(z,vec3(.20,.62,.98),min(1.,-x*1.8)),vec3(.22,.14,.86),smoothstep(.45,1.,-x));}
void main(){vec3 N=normalize(n);if(!gl_FrontFacing)N=-N;float cp=0.;cp+=vol(q+N*.055).g+vol(q+N*.085).g;cp=(cp*.5*255.-170.)/255.*3.2;float psf=cp*.00256*mph*mph,x=psf/17.;x=x/(1.+abs(x)*.35);x=clamp(x*1.35,-1.,1.);
float b=psf/2.,w=fwidth(b),l=1.-smoothstep(0.,1.4,abs(fract(b+.5)-.5)/max(w,1e-4));l*=smoothstep(.6,.05,w);float V=abs(dot(N,normalize(p))),li=.50+.36*V+.22*max(0.,N.y)+.35*pow(1.-V,4.);vec3 c=pow(col(x),vec3(1.55))*li*.78;c=mix(c,c*.42,l*.55*min(1.,mph/30.));gl_FragColor=vec4(c,1.);}` });
// the same colors for the key on the page: -25 to 25 pounds per square foot
const pc = psf => { let x = psf / 17; x = clamp(x / (1 + Math.abs(x) * .35) * 1.35, -1, 1); const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * clamp(t)), st = (a, b, q) => { q = clamp((q - a) / (b - a)); return q * q * (3 - 2 * q); }, z = [.30, .31, .33]; return x > 0 ? mix(mix(z, [1, .60, .16], x * 1.8), [.95, .07, .07], st(.45, 1, x)) : mix(mix(z, [.20, .62, .98], -x * 1.8), [.22, .14, .86], st(.45, 1, -x)); };
export const pressCSS = `linear-gradient(90deg,${Array.from({ length: 21 }, (_, i) => `rgb(${pc(-25 + i * 2.5).map(v => Math.round(Math.pow(v, .85) * 255)).join()})`).join()})`;
/* ---- a sheet of light through the air: only disturbed air shows ---- */
export class Slice {
  constructor(U, vol) { this.m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { ...U, ...vol.u, time: { value: 0 } }, vertexShader: 'varying vec3 q;varying vec2 u;void main(){u=uv;q=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}', fragmentShader: `varying vec3 q;varying vec2 u;uniform float t,mph,ink,time;${VOL}${GL_RAMP}${NOISE}
void main(){vec3 o=vec3(.022);vec4 a=(vol(q+o)+vol(q-o)+vol(q+o*vec3(1.,-1.,-1.))+vol(q-o*vec3(1.,-1.,-1.)))*.25;float churn=a.b/255.*255./200.;vec2 w=(vec2(n2(q.zy*7.+vec2(t*.9,time*1.3)),n2(q.yx*7.+vec2(4.-time*1.1,t*.8)))-.5)*churn*.34;a=vol(q+vec3(w.x*.6,w.y,w.x));float s=a.r*2.,m=s*mph;float d=abs(s-1.);float al=s<1.?smoothstep(.07,.45,d)*.88:smoothstep(.10,.62,d)*.80;vec2 e=min(u,1.-u);al=max(0.,al+(h1(gl_FragCoord.xy)-.5)*.05*step(.004,al));al*=smoothstep(0.,.16,min(e.x,e.y*(u.y>.5?1.:9.)));vec3 c=ramp(m);c=mix(c*.8,c*1.25,ink);if(s<.004)al=.0;gl_FragColor=vec4(c,al);}` })); this.m.renderOrder = 6; this.m.userData.nomirror = true; this.m.frustumCulled = false; }
  across(x) { this.m.rotation.set(0, Math.PI / 2, 0); this.m.scale.set(3.0, 1.9, 1); this.m.position.set(x, .97, 0); }
  along(z) { this.m.rotation.set(0, 0, 0); this.m.scale.set(7.4, 1.9, 1); this.m.position.set(-.55, .97, z); }
}
/* ---- the road running past underneath, as the belt in a wind tunnel does ---- */
export const belt = U => { const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.7).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, road: { value: 0 } }, vertexShader: 'varying vec3 q;void main(){q=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 q;uniform float road,ink,mph;${NOISE}void main(){float x=q.x+road,g=n2(vec2(x*1.6,q.z*46.)),d=step(.5,fract(x*.5))*smoothstep(.034,.026,abs(abs(q.z)-1.18)),e=smoothstep(4.4,1.8,abs(q.x))*smoothstep(1.35,1.2,abs(q.z));float a=e*(.055+.17*smoothstep(.55,.9,g)*min(1.,mph/40.)+.45*d);gl_FragColor=vec4(vec3(mix(.12,.62,ink)),a);}` })); m.position.set(-.3, .0022, 0); m.renderOrder = -3; m.userData.nomirror = m.userData.nopick = true; return m; };
