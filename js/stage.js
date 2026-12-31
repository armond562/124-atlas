// Renderer, studio light, blurred floor reflection, shadows, bloom and tone mapping
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const C = h => new THREE.Color(h);
export const LOOKS = {
  day: { floor: 0xc9c5bd, wall: 0xd6d2ca, ink: '#17130f', refl: .30, spec: .20, env: .86, key: 1.35, keyCol: 0xfff8ee, exp: .96, bloom: .08, shadow: .62 },
  night: { floor: 0x0d0c0e, wall: 0x141316, ink: '#f3eee6', refl: .50, spec: .5, env: 1.0, key: 1.1, keyCol: 0xffe2cc, exp: 1.08, bloom: .32, shadow: .85 },
  out: { floor: 0x77736c, wall: 0xaec3d6, ink: '#17130f', refl: 0, spec: 0, env: 1, key: 3.2, keyCol: 0xfff0dc, exp: .95, bloom: .12, shadow: 1 }
};
export class Stage {
  constructor(el) {
    const r = this.r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }); el.append(r.domElement); this.el = el;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(32, 1, .04, 900); this.cam.position.set(4.2, 1.5, 4.4);
    const o = this.ctl = new OrbitControls(this.cam, r.domElement); o.enableDamping = true; o.dampingFactor = .07; o.target.set(0, .55, 0); o.minDistance = .25; o.maxDistance = 16; o.maxPolarAngle = Math.PI * .497; o.zoomSpeed = .7; o.rotateSpeed = .62; o.enablePan = true; o.screenSpacePanning = true;
    this.free = false; this.pr = Math.max(1, Math.min(devicePixelRatio || 1, 2)); if (this.pr < 1.4 && innerWidth > 900) this.pr *= 1.5; /* sharpen up ordinary screens */ this.q = 1; this.fly = null; this.offset = [0, 0];
    this.pm = new THREE.PMREMGenerator(r); this.envs = {};
    const k = this.key = new THREE.DirectionalLight(0xffffff, 1); k.position.set(2.5, 7, 3.2); k.castShadow = true; k.shadow.mapSize.set(4096, 4096); Object.assign(k.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 1, far: 18 }); k.shadow.bias = -.0004; k.shadow.normalBias = .012; k.shadow.radius = 6; this.scene.add(k, k.target);
    this.floor(); this.post(); this.planar = false; this.look('day'); this.resize(); addEventListener('resize', () => this.resize());
    o.addEventListener('start', () => { this.fly = null; this.touched = true; });
  }
  /* ---- environment: soft boxes in a dark or light room, prefiltered for reflections ---- */
  // photographic soft boxes: bright in the middle, feathered at the edges, so highlights roll off instead of ending in a line
  studio(kind) {
    if (this.envs[kind]) return this.envs[kind]; const s = new THREE.Scene(), P = { day: { sky: [0x75736f, 0x26272b, 0x5b5854], box: 1, warm: 0xfff6ea, cool: 0xf1f6ff, top: 6.6, side: 5.0, end: 2.6 }, dusk: { sky: [0xd98a5c, 0x2f3a58, 0x3a2c2a], box: .8, warm: 0xffb07a, cool: 0xb9ccff, top: 3.8, side: 5.0, end: 3.4 }, night: { sky: [0x101014, 0x07070a, 0x08080a], box: .55, warm: 0xffe9d6, cool: 0xdfeaff, top: 11, side: 7, end: 3.2 } }[kind];
    const add = (w, h, x, y, z, c, i, fx = .32, fy = .32) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ side: 2, transparent: true, depthWrite: false, uniforms: { c: { value: C(c).multiplyScalar(i) }, f: { value: new THREE.Vector2(fx, fy) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform vec2 f;void main(){vec2 d=min(u,1.-u);float a=smoothstep(0.,f.x,d.x)*smoothstep(0.,f.y,d.y);gl_FragColor=vec4(c,a);}' })); m.position.set(x, y, z); m.lookAt(0, .5, 0); s.add(m); return m; };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(30, 64, 40), new THREE.ShaderMaterial({ side: 1, uniforms: { a: { value: C(P.sky[0]) }, b: { value: C(P.sky[1]) }, c: { value: C(P.sky[2]) } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b,c;void main(){float y=p.y;vec3 q=mix(c*.55,c,smoothstep(-.6,-.02,y));q=mix(q,a,smoothstep(-.03,.05,y));q=mix(q,b,smoothstep(.06,.55,y));gl_FragColor=vec4(q,1.);}' })); s.add(dome);
    const n = kind === 'night'; add(n ? 1.5 : 3.8, 15, n ? 0 : .3, 8.6, 0, 0xffffff, P.top, .42, .22); add(n ? .9 : 1.6, 15, 6.9, 5.6, 0, P.warm, P.side, .4, .2); add(n ? .9 : 1.6, 15, -6.9, 5.6, 0, P.cool, P.side * .9, .4, .2); add(17, 2.2, 0, 3.1, 15, 0xffffff, P.end, .16, .45); add(17, 2.2, 0, 3.1, -15, 0xffffff, P.end * .9, .16, .45); add(6, 4, 15, 3.6, 4, P.warm, P.end * .8); add(6, 3, -15, 3.2, -3, n ? 0xff4a34 : P.cool, P.end * .8); if (n) { add(10, .5, -3, 1.3, -13, 0xff3320, 3.2, .2, .5); add(.6, 9, 3.4, 8, 4, 0xffffff, 6, .4, .3); add(.6, 9, -3.4, 8, -4, 0xffffff, 6, .4, .3); }
    for (const q of [1, -1]) { add(40, 1.7, 0, .25, q * 14.4, 0x0b0a09, 1, .06, .5); add(40, 1.0, 0, 5.4, q * 14.6, 0x121212, 1, .06, .5); }
    const t = this.pm.fromScene(s, 0, .1, 60, { size: 512 }).texture; s.traverse(m => { m.geometry && m.geometry.dispose(); m.material && m.material.dispose(); }); return this.envs[kind] = t;
  }
  setEnv(kind, scene) { if (scene && !this.envs[kind]) this.envs[kind] = this.pm.fromScene(scene, .004, .1, 900).texture; this.scene.environment = this.envs[kind] || this.studio(kind); }
  look(n) { const L = this.L = LOOKS[n]; this.lookName = n; if (n !== 'out') this.setEnv(n); this.scene.environmentIntensity = L.env; this.key.intensity = L.key; this.key.color.set(L.keyCol); this.fu.uFloor.value.set(L.floor); this.fu.uWall.value.set(L.wall); this.fu.uRefl.value = L.refl; this.smesh.material.opacity = L.shadow * .5; this.smesh.visible = n !== 'out'; this.pu.uExp.value = L.exp; this.pu.uBloom.value = L.bloom; this.scene.background = C(L.wall); document.body.dataset.look = n === 'night' ? 'night' : 'day'; this.fmesh.visible = n !== 'out'; }
  /* ---- floor: color, contact shadow, and a mirror image that blurs with height ---- */
  floor() {
    this.rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.vcam = new THREE.PerspectiveCamera(); this.tm = new THREE.Matrix4();
    const u = this.fu = { uFloor: { value: C(0) }, uWall: { value: C(0) }, uRefl: { value: .3 }, tR: { value: this.rt.texture }, uM: { value: this.tm }, tC: { value: (() => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; })() }, uBox: { value: new THREE.Vector4(-2.6, -1.5, 5.2, 3) }, uCon: { value: 1 }, uCar: { value: new THREE.Matrix4() }, uLines: { value: 0 } };
    const m = this.fmat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: `varying vec3 w;varying vec4 q;uniform mat4 uM;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;q=uM*p;gl_Position=projectionMatrix*viewMatrix*p;}`, fragmentShader: `
varying vec3 w;varying vec4 q;uniform sampler2D tR,tC;uniform vec3 uFloor,uWall;uniform float uRefl,uCon;uniform vec4 uBox;uniform mat4 uCar;
float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){float d=length(w.xz);vec3 c=uFloor;
vec2 l=(uCar*vec4(w,1.)).xz;vec2 uv=(l-uBox.xy)/uBox.zw;float con=1.;if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.)con=mix(1.,texture2D(tC,uv).r,uCon);
c*=mix(1.,con,.96);
vec3 V=normalize(cameraPosition-w);float fr=pow(1.-max(V.y,0.),3.);vec2 r=q.xy/q.w;float rough=2.2+2.5*smoothstep(1.,7.,distance(cameraPosition,w))*.4;
vec3 R=vec3(0.);float W=0.;for(int i=0;i<8;i++){float a=float(i)*2.399+h2(gl_FragCoord.xy)*6.28;float k=sqrt(float(i)+.5)*.0052;R+=textureLod(tR,r+vec2(cos(a),sin(a))*k*vec2(.7,1.5),rough).rgb;W+=1.;}R/=W;
c=mix(c,R,clamp(uRefl*(.35+.9*fr),0.,.85));
c=mix(c,uWall,smoothstep(4.5,15.,d));gl_FragColor=vec4(c,1.);}` });
    const g = new THREE.CircleGeometry(40, 64), f = this.fmesh = new THREE.Mesh(g, m); f.rotation.x = -Math.PI / 2; f.renderOrder = -5; f.userData.nopick = true; this.scene.add(f);
    const h = this.smesh = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.ShadowMaterial({ opacity: .3 })); h.rotation.x = -Math.PI / 2; h.position.y = .0012; h.receiveShadow = true; h.renderOrder = -4; h.userData.nopick = h.userData.nomirror = true; this.scene.add(h);
  }
  mirror() {
    if (!(this.fmesh.visible && this.fu.uRefl.value > .01 || this.planar && this.lookName === 'out') || this.cam.position.y < .02) return; const r = this.r, c = this.cam, v = this.vcam; c.updateMatrixWorld();
    v.position.set(c.position.x, -c.position.y, c.position.z); const t = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion).add(c.position); t.y = -t.y; v.up.set(0, 1, 0).applyQuaternion(c.quaternion); v.up.y = -v.up.y; v.lookAt(t); v.projectionMatrix.copy(c.projectionMatrix); v.updateMatrixWorld(); v.matrixWorldInverse.copy(v.matrixWorld).invert();
    this.tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse); // looking up through the floor
    const p = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.002).applyMatrix4(v.matrixWorldInverse), pv = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), P = v.projectionMatrix, q = new THREE.Vector4((Math.sign(pv.x) + P.elements[8]) / P.elements[0], (Math.sign(pv.y) + P.elements[9]) / P.elements[5], -1, (1 + P.elements[10]) / P.elements[14]); pv.multiplyScalar(2 / pv.dot(q)); P.elements[2] = pv.x; P.elements[6] = pv.y; P.elements[10] = pv.z + 1; P.elements[14] = pv.w;
    const hid = []; this.scene.traverse(o => { if (o.visible && (o === this.fmesh || o.userData.nomirror)) { hid.push(o); o.visible = false; } }); const sa = r.shadowMap.autoUpdate, bg = this.scene.background; if (this.lookName === 'out') { this.scene.background = null; r.setClearColor(0, 0); } r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, v); r.setRenderTarget(null); this.scene.background = bg; r.shadowMap.autoUpdate = sa; hid.forEach(o => o.visible = true);
  }
  /* ---- post ---- */
  post() {
    const q = this.qs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); q.frustumCulled = false; const v = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', M = (f, U) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: U, depthTest: false, depthWrite: false });
    this.down = M(`varying vec2 u;uniform sampler2D t;uniform vec2 p;uniform float th;void main(){vec3 c=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float w=(i==0?2.:1.)*(j==0?2.:1.);vec3 s=min(texture2D(t,u+vec2(i,j)*p).rgb,vec3(24.));c+=s*w;}c/=16.;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th*2.2,l);}gl_FragColor=vec4(c,1.);}`, { t: { value: null }, p: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.up = M(`varying vec2 u;uniform sampler2D t,b;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float w=(i==0?2.:1.)*(j==0?2.:1.);c+=texture2D(t,u+vec2(i,j)*p).rgb*w;}gl_FragColor=vec4(texture2D(b,u).rgb+c/16.,1.);}`, { t: { value: null }, b: { value: null }, p: { value: new THREE.Vector2() } });
    const U = this.pu = { t: { value: null }, b: { value: null }, uExp: { value: 1 }, uBloom: { value: .1 }, uVig: { value: .16 }, uFade: { value: 0 }, uFadeC: { value: C(0) }, uT: { value: 0 } };
    this.out = M(`varying vec2 u;uniform sampler2D t,b;uniform float uExp,uBloom,uVig,uFade,uT;uniform vec3 uFadeC;
vec3 agx(vec3 v){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);const float lo=-12.47393,hi=4.026069;v=A*v;v=clamp(log2(max(v,1e-8)),lo,hi);v=(v-lo)/(hi-lo);vec3 x2=v*v,x4=x2*x2;return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;}
vec3 inv(vec3 v){const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return B*v;}
void main(){vec3 c=texture2D(t,u).rgb+texture2D(b,u).rgb*uBloom;c*=uExp*1.32;vec3 g=agx(c);float l=dot(g,vec3(.2126,.7152,.0722));g=pow(g,vec3(1.22))*1.10;l=dot(g,vec3(.2126,.7152,.0722));g=max(l+(g-l)*1.36,0.);g=inv(g);g=clamp(g,0.,1.);vec2 k=u-.5;g*=1.-uVig*dot(k,k)*1.8;g=mix(g,uFadeC,uFade);float n=fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(g+(n-.5)/255.,1.);}`, U);
  }
  targets(w, h) { for (const t of this.rts || []) t.dispose(); const f = { type: THREE.HalfFloatType }; this.main = new THREE.WebGLRenderTarget(w, h, { ...f, samples: this.q > .6 ? Math.min(8, this.r.capabilities.maxSamples) : 2 }); this.rts = [this.main]; this.D = []; this.Up = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); const d = new THREE.WebGLRenderTarget(a, b, { ...f, depthBuffer: false }), e = new THREE.WebGLRenderTarget(a, b, { ...f, depthBuffer: false }); this.D.push(d); this.Up.push(e); this.rts.push(d, e); } }
  resize() { const w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight; this.w = w; this.h = h; const pr = this.pr * this.q; this.r.setPixelRatio(pr); this.r.setSize(w, h, true); this.targets(Math.round(w * pr), Math.round(h * pr)); this.rt.setSize(Math.round(w * pr * .5), Math.round(h * pr * .5)); this.cam.aspect = w / h; this.view(); }
  // shift the picture so the car sits clear of the panel
  view() { const c = this.cam, [x, y] = this.offset; c.clearViewOffset(); if (x || y) c.setViewOffset(this.w, this.h, x * this.w, y * this.h, this.w, this.h); c.updateProjectionMatrix(); }
  pass(m, to) { this.qs.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc); }
  render() {
    const r = this.r; r.info.reset(); this.mirror(); r.setRenderTarget(this.main); r.clear(); r.render(this.scene, this.cam); const px = (m, t) => m.uniforms.p.value.set(1 / t.width, 1 / t.height);
    let s = this.main; this.D.forEach((d, i) => { this.down.uniforms.t.value = s.texture; this.down.uniforms.th.value = i ? 0 : .9; px(this.down, s); this.pass(this.down, d); s = d; });
    let b = this.D[5]; for (let i = 4; i >= 0; i--) { this.up.uniforms.t.value = b.texture; this.up.uniforms.b.value = this.D[i].texture; px(this.up, b); this.pass(this.up, this.Up[i]); b = this.Up[i]; }
    this.pu.t.value = this.main.texture; this.pu.b.value = b.texture; this.pu.uT.value = (performance.now() % 1000) | 0; this.pass(this.out, null);
  }
  /* ---- camera moves ---- */
  // how much further back the camera must sit so the car clears the panel
  get fit() { const free = this.w > 900 ? (this.w - (document.body.matches('.cine,.shut') ? 0 : 364)) / (this.h - 54) : this.w / (this.h * .5) * .60; return clamp(1.70 / free, .96, 2.8); }
  goto(pos, tgt, t = 1.4, fov, fit = true) { if (fit) { const k = fit === true ? this.fit : 1 + (this.fit - 1) * fit; // fit < 1 for close-ups
      pos = pos.map((v, i) => tgt[i] + (v - tgt[i]) * k); } this.fly = { t: 0, d: t, p0: this.cam.position.clone(), t0: this.ctl.target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...tgt), f0: this.cam.fov, f1: fov || 32 }; if (t <= 0) this.update(1); }
  update(dt) {
    const f = this.fly; if (f) { f.t = Math.min(1, f.t + dt / Math.max(f.d, .001)); const k = ease(f.t), a = f.p0.clone().sub(f.t0), b = f.p1.clone().sub(f.t1), sa = new THREE.Spherical().setFromVector3(a), sb = new THREE.Spherical().setFromVector3(b); let dth = sb.theta - sa.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth)); const s = new THREE.Spherical(lerp(sa.radius, sb.radius, k), lerp(sa.phi, sb.phi, k), sa.theta + dth * k); this.ctl.target.lerpVectors(f.t0, f.t1, k); this.cam.position.setFromSpherical(s).add(this.ctl.target); this.cam.fov = lerp(f.f0, f.f1, k); this.view(); if (f.t >= 1) this.fly = null; }
    if (!this.free) this.ctl.update(dt);
  }
}
