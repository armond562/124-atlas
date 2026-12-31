import * as THREE from 'three';
import { tex } from './textures.js';
export const G = { uAO: { value: 1 }, uTime: { value: 0 } };
const C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
const AO_F = `
float bAO=mix(1.,vAo,uAO);reflectedLight.indirectDiffuse*=bAO;reflectedLight.directDiffuse*=mix(1.,bAO,.35);
float sAO=clamp(pow(saturate(dot(normal,normalize(vViewPosition)))+bAO,exp2(-16.*roughnessFactor-1.))-1.+bAO,0.,1.);reflectedLight.indirectSpecular*=mix(sAO,1.,.12);reflectedLight.directSpecular*=mix(1.,bAO,.5);
#ifdef USE_CLEARCOAT
clearcoatSpecularIndirect*=mix(1.,sAO,.85);
#endif
`;
export function withAO(m, extra) {
  m.onBeforeCompile = s => {
    s.uniforms.uAO = G.uAO; s.uniforms.uTime = G.uTime; if (m.userData.u) Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao;varying float vAo;varying vec3 vObj;varying vec3 vObjN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=ao;vObj=position;vObjN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo;uniform float uAO,uTime;varying vec3 vObj;varying vec3 vObjN;\n' + (extra && extra.pars || '')).replace('#include <aomap_fragment>', '#include <aomap_fragment>' + AO_F);
    if (extra) for (const [a, b] of extra.rep || []) s.fragmentShader = s.fragmentShader.replace(a, a + '\n' + b);
  };
  m.customProgramCacheKey = () => 'ao' + (extra ? extra.key : ''); return m;
}
const NOISE = `float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){return vec3(h13(p),h13(p+17.3),h13(p+41.7))*2.-1.;}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+1.),f.x),f.y),f.z);}
`;
const FLAKE = { key: 'flake', pars: NOISE + 'uniform float uFlake;uniform vec3 uFlop;', rep: [['#include <normal_fragment_maps>', 'if(uFlake>0.){float dd=length(vViewPosition),near=smoothstep(2.2,.35,dd);if(near>0.){vec3 k=h33(floor(vObj*2600.));normal=normalize(normal+k*uFlake*.085*near);}}'], ['#include <color_fragment>', 'float nvf=saturate(dot(normalize(vNormal),normalize(vViewPosition)));diffuseColor.rgb=mix(diffuseColor.rgb*uFlop,diffuseColor.rgb,pow(nvf,.8));']] };
const std = (c, r, m, o = {}) => withAO(new THREE.MeshStandardMaterial({ color: C(c), roughness: r, metalness: m, ...o }));
const phy = (c, r, m, o = {}, x) => withAO(new THREE.MeshPhysicalMaterial({ color: C(c), roughness: r, metalness: m, ...o }), x);
const pane = (c, o, e) => { const m = new THREE.MeshPhysicalMaterial({ color: C(c), roughness: .0, metalness: 0, ior: 1.52, transparent: true, opacity: o, envMapIntensity: e, side: 2, depthWrite: false, premultipliedAlpha: true }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <premultiplied_alpha_fragment>', ''); }; m.customProgramCacheKey = () => 'pane'; return m; };
const paintMat = () => { const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, clearcoat: 1, clearcoatRoughness: .025 }); m.userData.u = { uFlake: { value: 0 }, uFlop: { value: C(0xffffff) } }; return withAO(m, FLAKE); };
const grain = (c, r, m, sc, amp, o = {}) => withAO(new THREE.MeshStandardMaterial({ color: C(c), roughness: r, metalness: m, ...o }), { key: 'grain' + sc + '_' + amp, pars: NOISE, rep: [['#include <normal_fragment_maps>', `{vec3 q=vObj*${sc.toFixed(1)};float e=.35;float n0=vn(q);vec3 g=vec3(vn(q+vec3(e,0,0))-n0,vn(q+vec3(0,e,0))-n0,vn(q+vec3(0,0,e))-n0);float fade=1./(1.+length(vViewPosition)*.8);normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*${amp.toFixed(2)}*fade*2.);}`]] });
// pleated seat center: channels run across the seat
const PLEAT = { key: 'pleat', pars: NOISE, rep: [['#include <normal_fragment_maps>', '{float t=(abs(vObjN.y)>.6?vObj.x:vObj.y)*42.;float s=cos(t*3.14159*2.);vec3 a=abs(vObjN.y)>.6?vec3(1,0,0):vec3(0,1,0);normal=normalize(normal+(viewMatrix*vec4(a,0.)).xyz*s*.33);}'], ['#include <color_fragment>', '{float t=(abs(vObjN.y)>.6?vObj.x:vObj.y)*42.;diffuseColor.rgb*=.72+.28*smoothstep(0.,.22,abs(fract(t+.25)-.5)*2.*.5+.02);}']] };
const WEAVE = { key: 'weave', pars: NOISE, rep: [['#include <color_fragment>', '{vec3 q=vObj*900.;float a=sin(q.x+q.y)*sin(q.z-q.y);float fd=1./(1.+length(vViewPosition)*1.2);diffuseColor.rgb*=1.+a*.35*fd;}']] };
const DEF = {
  paint: paintMat, paint2: paintMat, stripe: paintMat, mirrorcap: () => phy(0x3f4045, .32, .85, { clearcoat: 1, clearcoatRoughness: .04 }), chinlip: () => phy(0x3b3d42, .4, .5, { clearcoat: .6 }), towcap: () => phy(0x8c0210, .4, 0, { clearcoat: 1 }),
  black: () => std(0x17171a, .52, 0), gloss: () => phy(0x070708, .12, 0, { clearcoat: 1, clearcoatRoughness: .03 }), gunmetal: () => phy(0x4a4b50, .34, .85, { clearcoat: .8, clearcoatRoughness: .08 }), trim: () => std(0x232326, .68, 0), underbody: () => std(0x1c1c1e, .85, 0, { side: 2 }),
  wheel: () => phy(0x4a4c52, .25, .92, { clearcoat: .7, clearcoatRoughness: .1 }), wheelcut: () => std(0xb9bcc2, .24, 1), tire: () => std(0x141415, .86, 0), rubber: () => std(0x111112, .72, 0), hose: () => std(0x151517, .5, 0), belt: () => std(0x101012, .62, 0),
  chrome: () => std(0xdfe2e6, .07, 1), steel: () => std(0x9da1a7, .33, 1), dark: () => std(0x3b3d42, .42, .9), disc: () => std(0xa3a6ab, .28, 1), castal: () => grain(0xa9acb0, .50, .92, 900, .5), castal2: () => grain(0x8d9196, .56, .9, 700, .5), iron: () => grain(0x4c4e52, .62, .72, 700, .55), ironrust: () => grain(0x5a4a42, .74, .55, 600, .6), alu: () => std(0xc9ccd1, .22, 1), brass: () => std(0xcda553, .28, 1), copper: () => std(0xc8764a, .26, 1), bronze: () => std(0x9c7a4c, .34, 1), zinc: () => std(0xb7ad8c, .38, .9),
  redcal: () => phy(0xb3101a, .30, .15, { clearcoat: .9, clearcoatRoughness: .08 }), red: () => phy(0xb0121c, .4, 0, { clearcoat: .5 }), yellow: () => std(0xf2bd1b, .45, 0), white: () => std(0xe9e7e2, .5, 0), blue: () => std(0x1f4fa8, .45, 0), green: () => std(0x2a7a3c, .5, 0), bilstein: () => std(0xf0bd10, .4, .1),
  head: () => grain(0xb4b7ba, .46, .9, 900, .45), plenum: () => std(0x222327, .5, .1), cover: () => std(0x28292d, .44, .15, { side: 2 }), tank: () => phy(0xe5e3d8, .42, 0, { transparent: true, opacity: .82 }),
  glass: () => pane(0x0b1312, .16, 1.0), glassrear: () => pane(0x0c1010, .50, .8), lens: () => phy(0x05070a, .02, 0, { transparent: true, opacity: .10, envMapIntensity: 1.2, depthWrite: false, clearcoat: 1 }), lensred: () => pane(0x4a0207, .74, 1.15), lampbody: () => std(0x0c0c0e, .3, .3), tailbed: () => phy(0x3a0409, .34, .35, { side: 2 }), reflector: () => std(0xd6d8dc, .12, 1), mirrorg: () => std(0xd8dde2, .02, 1), crystal: () => phy(0xf4f6f8, .06, .1, { transparent: true, opacity: .5, clearcoat: 1 }),
  drl: () => { const m = std(0xe9edf2, .3, 0); m.emissive = C(0xffffff); m.emissiveIntensity = .15; return m; }, led: () => { const m = std(0xf0f4ff, .15, 0); m.emissive = C(0xeaf1ff); m.emissiveIntensity = .05; return m; }, ledred: () => { const m = std(0xb00c14, .35, 0); m.emissive = C(0xff1408); m.emissiveIntensity = .12; return m; }, brake: () => { const m = std(0x7a0a10, .35, 0); m.emissive = C(0xff1206); m.emissiveIntensity = .05; return m; }, amber: () => { const m = phy(0xe0892a, .25, 0, { transparent: true, opacity: .9 }); m.emissive = C(0xff7a10); m.emissiveIntensity = 0; return m; }, reverse: () => { const m = std(0xeef0f2, .25, 0); m.emissive = C(0xffffff); m.emissiveIntensity = 0; return m; },
  leather: () => grain(0x1a1a1c, .58, 0, 520, .55), softdash: () => grain(0x1b1b1d, .74, 0, 620, .5), leatherred: () => withAO(new THREE.MeshStandardMaterial({ color: C(0x9d1119), roughness: .56 }), PLEAT), alcantara: () => std(0x26262a, .95, 0), stitch: () => std(0xc4141f, .7, 0), carpet: () => std(0x121213, .97, 0), cloth: () => withAO(new THREE.MeshStandardMaterial({ color: C(0x101012), roughness: .93, side: 2 }), WEAVE), headliner: () => std(0x26262a, .95, 0, { side: 2 }), satin: () => std(0x9a9ca1, .36, .95), pedal: () => std(0xc0c2c6, .3, 1), grille: () => std(0x0e0e10, .42, .1), plate: () => std(0xf1efe9, .5, 0),
  exh: () => std(0xb3aca3, .30, 1), exhhot: () => std(0x8a6f5c, .42, .95), wool: () => std(0xd8cfae, .95, 0), monolith: () => std(0xcdb89a, .7, .1), foil: () => std(0xc7c9cc, .42, .9), oil: () => phy(0xc98a1c, .08, 0, { transparent: true, opacity: .62, depthWrite: false }), screen: () => new THREE.MeshBasicMaterial({ color: 0x0b0d10 }),
  gearA: () => std(0xb9bdc4, .25, 1), gearB: () => std(0xa88f6a, .3, 1), synchro: () => std(0xd0a04a, .3, 1), hub: () => std(0x6d7179, .32, 1), friction: () => std(0x7a5a3c, .85, .1), casing: () => grain(0x9ea2a7, .52, .9, 700, .5), spring: () => std(0x1d1e22, .4, .5), springb: () => std(0x2b5fb5, .4, .3), bush: () => std(0x161618, .8, 0), piston: () => std(0xc4c6ca, .3, .95), wire: () => std(0x1b1b1e, .6, 0), wirey: () => std(0xd9a21d, .6, 0), fluid: () => phy(0x37a8d8, .1, 0, { transparent: true, opacity: .55, depthWrite: false })
};
const printed = (k, o) => () => { const m = std(0xffffff, o.r ?? .4, o.m ?? 0, { transparent: !!o.a, alphaTest: o.a ? .35 : 0, map: tex(k), side: 2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); if (o.e) { m.emissive = C(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = o.e; } return m; };
Object.assign(DEF, { badge: printed('badge', { a: 1, r: .25, m: .2 }), sidebadge: printed('sidebadge', { a: 1, r: .25, m: .2 }), wheelbadge: printed('wheelbadge', { a: 1, r: .25, m: .2 }), capbadge: printed('capbadge', { a: 1, r: .25, m: .2 }), script124: printed('script124', { a: 1, r: .30, m: .25 }), plateface: printed('plateface', { r: .5 }), multiairtxt: printed('multiairtxt', { a: 1, r: .35, m: .6 }), knobtxt: printed('knobtxt', { a: 1, r: .5 }), screenui: printed('screenui', { r: .15, e: .8 }), gTach: printed('gTach', { a: 1, r: .5, e: .35 }), gSpeed: printed('gSpeed', { a: 1, r: .5, e: .25 }), gLcd: printed('gLcd', { a: 1, r: .4, e: .7 }), belt: () => { const m = std(0xffffff, .7, 0, { map: tex('belt') }); m.map.repeat.set(125, 1); return m; } });
const cache = {};
DEF.paintin = () => { const m = paintMat(); m.side = 2; return m; };
DEF.clearopt = () => phy(0xe9ecef, .16, .82, { emissive: C(0xdfe6ec), emissiveIntensity: .035, side: 2 }); DEF.reflexred = printed('reflexred', { r: .16 }); DEF.reflexclear = printed('reflexclear', { r: .14, m: .2 }); DEF.soot = () => std(0x0b0a0a, .78, .1, { side: 2 });
DEF.ribbelt = () => { const m = std(0xffffff, .66, 0, { map: tex('ribbelt') }); m.map.repeat.set(1 / .18, 1); return m; };
DEF.frit = () => std(0x060607, .3, 0, { side: 2 }); DEF.seattxt = printed('seattxt', { a: 1, r: .8 }); DEF.tiretxt = () => { const m = std(0xffffff, .72, 0, { transparent: true, map: tex('tiretxt'), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); return m; };
DEF.tire = () => withAO(new THREE.MeshStandardMaterial({ color: C(0x17171a), roughness: .84 }), { key: 'tire', pars: NOISE, rep: [['#include <color_fragment>', `{float r=length(vObj.xy),a=atan(vObj.y,vObj.x);float tr=smoothstep(.296,.302,r);float z=vObj.z;float sh=smoothstep(.052,.060,abs(z));float k=sh>.5?46.:58.;float f=fract(a*k/6.28318+(z>0.?1.:-1.)*abs(z)*(sh>.5?4.:9.)+(sh>.5?0.:.5*step(0.,z)));float g=1.-smoothstep(.030,.075,abs(f-.5));g*=sh>.5?1.:step(.024,abs(z))*step(abs(z),.047)*.9;diffuseColor.rgb*=1.-.72*g*tr;float side=1.-tr;float rib=smoothstep(.35,.5,abs(fract(r*260.)-.5))*smoothstep(.283,.286,r)*side;diffuseColor.rgb*=1.-.30*rib;float dust=vn(vObj*vec3(60.,60.,30.));diffuseColor.rgb*=.86+.28*dust;}`]] });
DEF.leatherred = () => grain(0x8e0f17, .56, 0, 520, .5); DEF.black = () => grain(0x17171a, .56, 0, 1100, .16);
export const mat = k => cache[k] || (cache[k] = Object.assign((DEF[k] || (() => { console.warn('no material ' + k); return std(0xff00ff, .5, 0); }))(), { name: k }));
export const matNames = Object.keys(DEF);
/* ---- ghost: x-ray shell ---- */
const ghosts = {};
export function ghost(key = 'a', color = 0x7fa6c4, power = 2.2, base = .05, gain = .75) {
  if (key === 'thin' && !ghosts.thin) { base = .018; gain = .34; power = 2.6; }
  if (ghosts[key]) return ghosts[key];
  return ghosts[key] = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { c: { value: C(color) }, k: { value: new THREE.Vector3(power, base, gain) }, o: { value: 1 } }, vertexShader: 'varying vec3 n,v;void main(){n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,v;uniform vec3 c,k;uniform float o;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),k.x);gl_FragColor=vec4(c*(.55+.9*f),(k.y+f*k.z)*o);}' });
}
/* ---- paints ---- */
export const PAINTS = [
  { g: '2019 Abarth colors', id: 'hypnotique', n: 'Hypnotique Red', c: 0x8c0210, m: 0, f: 0 }, { id: 'brillante', n: 'Brillante White', c: 0xe6e6dd, m: 0, f: 0 }, { id: 'forte', n: 'Forte Black Metallic', c: 0x08080b, m: .4, f: .5 }, { id: 'chiaro', n: 'Chiaro Silver Metallic', c: 0xb9bfc4, m: .74, f: .85, p: 0xbfc6d0 }, { id: 'ceramica', n: 'Ceramica Gray Metallic', c: 0x434745, m: .62, f: .8, p: 0x99a39f }, { id: 'mare', n: 'Mare Blue Metallic', c: 0x030a34, m: .5, f: .8, p: 0x7d8cd0 }, { id: 'puro', n: 'Puro White Tri-Coat Pearl', c: 0xe9ebea, m: .08, f: .5, p: 0xe6e8f4 },
  { g: 'On other 2019 Spiders, not the Abarth', id: 'magnetico', n: 'Magnetico Bronze Metallic', c: 0x43372f, m: .7, f: .95, p: 0xb59c84 }, { id: 'moda', n: 'Moda Gray Metallic', c: 0x55555c, m: .7, f: .9, p: 0x9ca0ac }
];
export function setPaint(p, matteTop) {
  const a = mat('paint'), b = mat('paint2'), put = m => { m.color.set(p.c); m.metalness = p.m; m.roughness = p.f ? .36 : .42; m.clearcoat = 1; m.clearcoatRoughness = .025; m.userData.u.uFlake.value = p.f; m.userData.u.uFlop.value.set(p.p || 0xffffff); };
  put(a); put(mat('paintin')); if (matteTop) { b.color.set(0x141416); b.metalness = 0; b.roughness = .62; b.clearcoat = .12; b.clearcoatRoughness = .55; b.userData.u.uFlake.value = 0; b.userData.u.uFlop.value.set(0xffffff); } else put(b);
  setTrim(p); mat('stripe').color.set(0x141416); mat('stripe').roughness = .62; mat('stripe').clearcoat = .12; mat('stripe').clearcoatRoughness = .55; mat('stripe').visible = !!matteTop;
}
// Veleno Appearance Group: red mirror caps, red lower lip, red cover over the tow eye
export function setTrim(p, veleno = setTrim.v) { setTrim.v = veleno; const m = mat('mirrorcap'), l = mat('chinlip'), t = mat('towcap'); m.color.set(veleno ? 0xa8060f : 0x3f4045); m.metalness = veleno ? 0 : .85; m.roughness = veleno ? .35 : .32; l.color.set(veleno ? 0xa8060f : 0x3b3d42); l.metalness = veleno ? 0 : .5; l.roughness = .4; t.color.set(veleno ? 0xa8060f : p ? p.c : 0x8c0210); t.metalness = veleno || !p ? 0 : p.m; t.roughness = .4; }
