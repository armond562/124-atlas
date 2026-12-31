// The body as one smooth implicit solid F(x, y, z) < 0, with x forward, y up, z to the car's right.
// Key heights and widths were triangulated from photographs, then checked by overlaying the model on them.
import { sp, smax, sstep, gauss, clamp, lerp, Solid, PI, curve } from './kernel.mjs';
export const CAR = { xf: 1.1545, xr: -1.1545, tf: .748, tr: .7515, r: .308, w: .205 };

export const opt = { lid: false }; // the trunk lid is cut from the body before the plate recess is pressed in, so it overhangs it
export const TAB = {};
const reg = (n, t) => { TAB[n] = t; };
export let h0; reg('h0', [[2.2, .50], [2.08, .565], [1.988, .618], [1.88, .674], [1.69, .744], [1.42, .800], [1.154, .840], [.885, .872], [.6, .897], [.3, .912], [-.3, .922], [-.9, .936], [-1.2, .943], [-1.35, .943], [-1.536, .934], [-1.7, .921], [-1.82, .910], [-1.93, .902], [-2.05, .893]]);
let w0; reg('w0', [[2.15, .74], [1.9, .775], [1.7, .792], [1.52, .804], [1.15, .817], [.75, .803], [.45, .800], [0, .802], [-.4, .809], [-.75, .822], [-1.15, .836], [-1.5, .827], [-1.75, .806], [-2.0, .775], [-2.2, .75]]);
let ym; reg('ym', [[2, .52], [1.5, .53], [1.15, .55], [.45, .575], [-.3, .61], [-.8, .665], [-1.15, .69], [-1.6, .69], [-2, .67]]);
let wb; reg('wb', [[2, .034], [1.15, .030], [.45, .027], [-.4, .027], [-.9, .030], [-1.5, .034], [-2, .036]]);
let wa; reg('wa', [[2, .004], [1.15, .006], [0, .003], [-.8, .005], [-1.5, .006], [-2, .006]]);
// the hollow around the corner slot: a crease above it and a lip below, both dying out toward the middle
const pocket = (x, y, z) => .025 * sstep(.482, .455, y) * sstep(.305, .355, y) * sstep(.50, .655, z) * sstep(-1.705, -1.775, x);
// the pressing around the plate: a wide shallow bowl from lamp to lamp. It runs up behind the trunk lid in the middle and fades out before it reaches the lamps
const recess = (y, z) => { if (z > .52 || y < .56 || y > .90) return 0; const bowl = sstep(1.12, .50, Math.pow(z / .462, 5) + Math.pow(clamp((.805 - y) / .205, 0, 3), 2.4)), lamp = sstep(.004, -.075, z - .372 - (.785 - y) * .80), k = sstep(.20, .36, z), lid = sstep(lerp(.850, .782, k), lerp(.812, .706, k), y); return .040 * bowl * lamp * lid; };
let dwt; reg('dwt', [[.24, .030], [.32, .025], [.40, .013], [.48, .002], [.56, -.010], [.63, -.022], [.70, -.012], [.78, 0]]);
export const arch = (x, y, s) => { const dx = x - (s > 0 ? CAR.xf : CAR.xr), dy = y - CAR.r; return Math.hypot(dx * 1.03, dy) - .371; };
function W(x, y) {
  const t = (y - ym(x)) / .125; let w = w0(x) - wb(x) * (Math.sqrt(1 + t * t) - 1) - wa(x) * t;
  const s = x > 0 ? 1 : -1, d = arch(x, y, s), g = Math.exp(-(d > 0 ? d * d / .0110 : d * d / .02)) * sstep(.15, .37, y);
  w += g * (s > 0 ? .038 : .030);                                            // wheel-arch lips
  const mid = sstep(.92, .70, x) * sstep(-.86, -.66, x);
  w += mid * .020 * sstep(.315, .20, y);                                      // sill kicks out under the door
  // rear corners: the real car stays square and wide low down, then pulls in under the lamps (photo outlines)
  if (x < -1.42) w += dwt(y) * sstep(-1.40, lerp(-1.56, -1.74, sstep(.34, .54, y)), x) - pocket(x, y, .62);
  return w;
}
let crest; reg('crest', [[2, .004], [1.75, .016], [1.55, .026], [1.15, .024], [.7, .014], [.35, .006], [0, 0], [-.5, 0], [-1.0, .004], [-1.5, .004], [-2, 0]]);
let crestZ; reg('crestZ', [[2, .60], [1.6, .635], [1.15, .665], [.6, .70], [0, .72], [-1, .72], [-2, .66]]);
let crown; reg('crown', [[2.1, .05], [1.6, .06], [1.15, .075], [.6, .085], [0, .09], [-.8, .095], [-1.3, .11], [-1.8, .13], [-2, .14]]);
export const bulge = (x, z) => { // the two raised strips on the hood
  const zc = lerp(.245, .215, sstep(1.5, .5, x)), hw = lerp(.112, .128, sstep(1.5, .5, x)); const nose = sstep(1.50, 1.36, x + 1.4 * (z - zc) * (z - zc) * 3);
  return nose * .0135 * (sstep(hw + .030, hw - .030, Math.abs(z - zc)));
};
function H(x, z) {
  const xs = x + K.sw * z * z * sstep(.9, 1.7, x);
  let y = h0(xs) - crown(x) * z * z + crest(x) * gauss(z - crestZ(x), .125);
  if (x > .1) y += bulge(x, z);
  return y;
}
let n0; reg('n0', [[.05, 1.93], [.16, 1.972], [.22, 1.986], [.33, 2.006], [.433, 2.016], [.52, 2.012], [.60, 1.992], [.70, 1.955], [.85, 1.88]]);
const N = (y, z) => n0(y) - K.nz * z * z - K.nq * z * z * z * z;
let r0; reg('r0', [[.05, 1.90], [.15, 1.938], [.22, 1.965], [.30, 1.996], [.38, 2.021], [.46, 2.034], [.55, 2.030], [.63, 2.008], [.70, 1.974], [.76, 1.944], [.82, 1.930], [.88, 1.936], [.95, 1.946], [1.05, 1.95]]);
const R = (y, z) => r0(y) - K.rz * z * z - K.rq * z * z * z * z - pocket(-2, y, z) - (opt.lid ? 0 : recess(y, z));
export const K = { sw: .45, nz: .53, nq: .10, rz: .30, rq: .05, kef: .085, ker: .125, ktd: .080, ktf: .125, ktr: .125 };
export function build() { h0 = sp(TAB.h0); w0 = sp(TAB.w0); dwt = sp(TAB.dwt); ym = sp(TAB.ym); wb = sp(TAB.wb); wa = sp(TAB.wa); crest = sp(TAB.crest); crestZ = sp(TAB.crestZ); crown = sp(TAB.crown); n0 = sp(TAB.n0); r0 = sp(TAB.r0); }
export function F(x, y, z) {
  const a = Math.abs(z), S = a - W(x, y), T = y - H(x, a);
  const E = x > 0 ? x - N(y, a) : -x - R(y, a), ke = x > 0 ? K.kef * sstep(.2, 1.2, x) : K.ker * sstep(-.2, -1.2, x);
  const side = ke > 0 ? smax(S, E, ke) : Math.max(S, E);
  let kt = x > .2 ? lerp(K.ktd, K.ktf, sstep(.3, 1.1, x)) : lerp(K.ktd, K.ktr, sstep(-.5, -1.2, x));
  if (x > 1.5) kt = lerp(kt, .055, sstep(1.55, 1.9, x) * sstep(.6, .3, a)); if (x < -1.6) kt = lerp(kt, .016, sstep(-1.6, -1.85, x) * sstep(.70, .46, a));
  return smax(side, T, kt);
}
try { const f = (await import('./shape-fit.mjs')).default; Object.assign(TAB, f.TAB); Object.assign(K, f.K); } catch { /* first run: hand-measured tables above */ }
build();
export const body = new Solid(F), nor = p => body.grad(p[0], p[1], p[2]);

/* ---------- views: turn a point drawn in an elevation into a point on the surface ---------- */
export const side = (x, y) => body.hit([x, y, .3], [0, 0, 1], 0, .8);
export const front = (z, y) => body.hit([.9, y, z], [1, 0, 0], 0, 1.4);
export const back = (z, y) => body.hit([-.9, y, z], [-1, 0, 0], 0, 1.4);
export const top = (x, z) => body.hit([x, .3, z], [0, 1, 0], 0, .9);

/* ---------- capsule coordinates wrap the car end to end, s = 0 at the nose (or tail) centre, + to the right ---------- */
const CX = 1.10, CR = .8, Y0 = .45, VR = .75, Q = CR * PI / 2;
const cap = e => ({
  map: (s, v) => { const f = v / VR, c = Math.cos(f), u = Math.sin(f), q = Math.abs(s); let o, h; if (q <= Q) { const t = s / CR; o = [e * CX, Y0, 0]; h = [e * Math.cos(t), Math.sin(t)]; } else { o = [e * (CX - (q - Q)), Y0, 0]; h = [0, Math.sign(s)]; } return body.hit(o, [h[0] * c, u, h[1] * c], .12, 1.5); },
  inv: p => { const dx = (p[0] - e * CX) * e; let s, h; if (dx > 0) { s = Math.atan2(p[2], dx) * CR; h = Math.hypot(p[2], dx); } else { s = Math.sign(p[2] || 1) * (Q - dx); h = Math.abs(p[2]); } return [s, Math.atan2(p[1] - Y0, h) * VR]; }
});
export const capF = cap(1), capR = cap(-1);
// lines: each entry is either a 3D point or a list of 2D control points drawn in one view
export const L = (view, pts, per = 8) => curve(pts, per).map(p => view(...p));
