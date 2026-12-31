// Painted panels, lamps, trim and glass
import { panel, sp, sstep, lerp, gauss, clamp, curve, sweep, tube, wire, circ, lathe, cyl, extrude, box, surf, join, Mesh, rpoly, inPoly, resample, torus, ball, rod, weld, inset, PI, TAU, THREE } from './kernel.mjs';
import { F, body, nor, side, front, back, top, capF, capR, L, CAR, h0, opt } from './shape.mjs';
import * as X from './lines.mjs';
import { Node } from './pack.mjs';
const { rev, flipZ } = X;
const at2 = (view, pts, per = 8) => L(view, pts, per);
const toF = P => P.map(capF.inv), toR = P => P.map(capR.inv);
const H = .013, GAP = .0036;
const offm = (map, d) => d ? (s, v) => { const p = map(s, v), n = nor(p), k = typeof d === 'function' ? d(p) : d; return [p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k]; } : map;
const fd = (map) => (() => { let c = null; return map; })();
const pF = (out, o = {}) => panel({ cuts: (o.cuts || []).map(toF), map: offm(capF.map, o.off), nor: o.nor || nor, out: toF(out), holes: (o.holes || []).map(toF), h: o.h || H, gap: o.gap ?? GAP, depth: o.depth || .012, r: o.r });
const pR = (out, o = {}) => panel({ map: offm(capR.map, o.off), nor: o.nor || nor, out: toR(out), holes: (o.holes || []).map(toR), h: o.h || H, gap: o.gap ?? GAP, depth: o.depth || .012, r: o.r });
// pieces of polylines by predicate
const cut = (P, f) => P.filter(p => f(p));
const near = (P, q) => { let b = 0, d = 1e9; P.forEach((p, i) => { const e = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (e < d) { d = e; b = i; } }); return b; };

/* ----- shared seams ----- */
const seamF = [top(1.392, .5722), ...at2(side, [[1.3950, .752], [1.3890, .700], [1.3770, .652], [1.3545, .604]], 8)]; // bumper to fender
const hs = X.hoodSide, iSeam = near(hs, seamF[0]);
const doorF = at2(side, X.doorFront), doorB = at2(side, X.doorBottom), doorR = at2(side, X.doorRear);
const beltZ = sp([[.42, .722], [.30, .722], [.15, .720], [0, .722], [-.45, .727], [-.76, .724], [-1.0, .688], [-1.13, .632], [-1.205, .575]]);
const belt = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const x = lerp(a, b, i / n); return top(x, beltZ(x)); });
const doorT = belt(.334, -.745, 40);
export const lines = { doorF, doorB, doorR, doorT, belt, beltZ };

export function hood() {
  const E = X.hoodFront, S = X.hoodSide, Rr = X.hoodRear, right = [...E, ...S.slice(1), ...Rr.slice(1)];
  const out = [...right, ...rev(flipZ(right)).slice(1, -1)].map(p => [p[0], p[2]]);
  const skin = panel({ map: (x, z) => top(x, z), nor, out, h: .013, gap: GAP, depth: .014 }), dn = p => nor(p).map(v => -v);
  const web = (x, z) => { const a = Math.abs(z), r = Math.min(Math.abs(a - .30), Math.abs(x - 1.08)); return .016 + .016 * sstep(.050, .030, r) * 0 + .014 * sstep(.022, .050, r); }; // stamped inner frame
  const inner = panel({ map: (x, z) => push(top(x, z), -web(x, z)), nor: dn, out: inset2(out, .010), h: .015, edge: false }), pad = panel({ map: (x, z) => push(top(x, z), -.034), nor: dn, out: rpoly([[1.44, -.40], [1.44, .40], [.66, .52], [.66, -.52]], .07, 6), h: .03, r: .004, depth: .006 });
  return { paint2: skin, paint: inner, trim: pad };
}
const archTop = (A, x0, x1) => cut(A, p => p[0] <= x0 && p[0] >= x1);
export function fender() { // front fender, right side
  const A = X.archF, i0 = near(A, seamF.at(-1)), seam = L(side, X.sillSeamF, 6);
  const out = [...hs.slice(iSeam), top(.366, .690), top(.348, .710), ...doorF, ...rev(seam).slice(1), ...rev(A.slice(i0)).filter(p => p[1] > .258)];
  return pF([...out, ...rev(seamF).slice(1)]);
}
// one painted piece from arch to arch: up to the door in front, up to the quarter behind it
export function sill() { const f = X.archF.filter(p => p[1] <= .252 && p[1] > .150 && p[0] < 1.0), r = X.archR.filter(p => p[1] <= .431 && p[1] > .152 && p[0] > -1.0);
  return pF([...L(side, X.sillSeamF, 6), ...doorB.slice(1), ...doorR.filter(p => p[1] < .417).slice(1), ...L(side, X.sillSeamR, 5), ...rev(r), ...rev(L(side, X.sillLow, 6)), ...rev(f)].filter((p, i, a) => i === 0 || Math.hypot(...p.map((v, k) => v - a[i - 1][k])) > .002)); }
export function door() { const dish = p => { const n = nor(p), k = cupD(p); return [p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k]; }, nn = p => { const q = ((p[0] - CUP[0]) / CUP[2]) ** 2 + ((p[1] - CUP[1]) / CUP[3]) ** 2; if (q > 1.05) return nor(p); const e = .003, a = V(dish(side(p[0] - e, p[1])), dish(side(p[0] + e, p[1]))), b = V(dish(side(p[0], p[1] - e)), dish(side(p[0], p[1] + e))), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) * (n[2] < 0 ? -1 : 1); return n.map(v => v / l); };
  const O = [...doorF, ...doorB.slice(1), ...doorR.slice(1), ...rev(doorT).slice(1, -1)], hole = Array.from({ length: 60 }, (_, i) => { const a = i / 60 * TAU; return side(CUP[0] + Math.cos(a) * CUP[2] * 1.03, CUP[1] + Math.sin(a) * CUP[3] * 1.03); });
  // the skin around the dish is ordinary panel; the dish itself is a finer patch that shares its rim
  const dishP = surf((u, v) => { const a = u * TAU, r = v * 1.03; return dish(side(CUP[0] + Math.cos(a) * CUP[2] * r, CUP[1] + Math.sin(a) * CUP[3] * r)); }, 60, 16, { dir: [0, 0, 1] }); dishP.n = dishP.n.map((_, i) => i % 3 ? null : nn([dishP.p[i], dishP.p[i + 1], dishP.p[i + 2]])).filter(Boolean).flat();
  return [pF(O, { cuts: [hole] }), dishP]; }
// black skirt: starts and ends in a point under the painted sill, leans out toward the ground, then turns under the car
export const skirt = () => { const t = L(side, X.sillLow, 8).filter(p => p[0] < .742 && p[0] > -.762), n = t.length, at = u => { const i = u * (n - 1), a = Math.floor(i), b = Math.min(n - 1, a + 1); return [0, 1, 2].map(k => lerp(t[a][k], t[b][k], i - a)); };
  const face = surf((u, v) => { const p = at(u), h = Math.max(.0015, p[1] - .1475), w = Math.min(1, h / .078), k = v < .62 ? v / .62 : 1, q = v < .62 ? 0 : (v - .62) / .38; return [p[0], p[1] + .004 - (h + .004) * k - .006 * Math.sin(q * PI / 2), p[2] - .0045 + .0195 * w * Math.pow(k, 1.25) * (1 - .30 * k) - .075 * q]; }, 110, 14, { dir: [0, 0, 1], thick: .003 });
  const lip = sweep(t.map((p, i) => [p[0], Math.max(.151, p[1] - .0015), p[2] - .0035]), circ(.0022, 6), { cap: true }); return [face, lip]; };
// ---- rear quarter ----
const seamR = L(side, [[-1.700, .732], [-1.638, .729], [-1.535, .712], [-1.430, .690], [-1.382, .655], [-1.3605, .588]], 8);
const archRtop = X.archR.filter(p => p[0] >= seamR.at(-1)[0] && p[1] > .4335);
export const fuelDoor2 = curve([[-1.345, .858], [-1.405, .8675], [-1.475, .8675], [-1.525, .857], [-1.552, .831], [-1.578, .798], [-1.565, .782], [-1.500, .777], [-1.437, .794], [-1.388, .824], [-1.350, .848]], 7, true);
const K0 = near(X.tailamp, X.deckSide.at(-1));
export function quarter(fuel) {
  const lampTop = X.tailamp.slice(K0, near(X.tailamp, seamR[0]) + 1), dk = X.deckSide.slice(0, -1);
  const drLow = doorR.filter(p => p[1] >= .4172);
  const o2 = [...drLow, ...belt(-.745, -1.205, 18), ...dk.slice(1), ...lampTop, ...seamR.slice(1), ...rev(archRtop), ...rev(L(side, X.sillSeamR, 5)).slice(0, -1)];
  return pR(o2, { holes: fuel ? [fuelDoor2.map(p => side(...p))] : [] });
}
// body-colored strip across the car between the roof cloth and the trunk lid
export const deckStrip = () => { const s = [...X.deckEdge, ...X.deckSide.filter(p => p[0] < -1.206 && p[0] > -1.3145), ...rev(X.deckFront)]; return panel({ map: (x, z) => top(x, z), nor, out: [...s, ...rev(flipZ(s)).slice(1, -1)].map(p => [p[0], p[2]]), h: .012, gap: GAP, depth: .012 }); };
const lidSide = X.deckSide.filter(p => p[0] < -1.3165);
export const fuelLid = () => pR(fuelDoor2.map(p => side(...p)), { depth: .01 });
// ---- deck lid: fan of rays from an axis inside the tail, so it wraps over the ducktail edge ----
const AX = [-1.45, .50], AR = .45, deckMap = (z, v) => { const f = v / AR; return body.hit([AX[0], AX[1], z], [Math.sin(f), Math.cos(f), 0], .05, .9); }, deckInv = p => [p[2], Math.atan2(p[0] - AX[0], p[1] - AX[1]) * AR];
const asLid = f => (...a) => { opt.lid = true; try { return f(...a); } finally { opt.lid = false; } };
export const deck = asLid(() => {
  const r = [...X.deckFront, ...lidSide, ...rev(X.tailamp.slice(0, K0)), ...L(back, X.lidLow, 6)];
  const out = [...r, ...rev(flipZ(r)).slice(1, -1)].map(deckInv), bl = curve([[-.1555, .8685], [.1555, .8685], [.1555, .8890], [-.1555, .8890]], 1, true).map(p => back(...p)).map(deckInv);
  const dn = p => nor(p).map(v => -v); return { paint2: panel({ map: deckMap, nor, out, h: .012, gap: GAP, depth: .014, holes: [rpoly(bl, .006, 3)] }), paint: panel({ map: (z, v) => push(deckMap(z, v), -.018), nor: dn, out: inset2(out, .012), h: .02, edge: false }), trim: panel({ map: (z, v) => push(deckMap(z, v), -.024), nor: dn, out: rpoly([[-.40, .13], [.40, .13], [.36, .50], [-.36, .50]], .05, 5), h: .03, r: .003, depth: .005 }) };
});
const onR = P => P.map(p => capR.map(...p));
export function bumperR() {
  const A = X.archR, i1 = near(A, seamR.at(-1)), arc = A.slice(i1).filter(p => p[1] > .243), lampB = rev(X.tailamp.slice(near(X.tailamp, seamR[0])));
  const r = [...L(back, [[0, .796], [.28, .796], [.325, .789], [.350, .7815]], 6), ...lampB, ...seamR.slice(1), ...arc.slice(1), ...L(side, X.lowSide, 5), ...onR(X.bandTop)], sl = [onR(X.slotUV), onR(X.ventUV)];
  return pR([...r, ...rev(flipZ(r)).slice(1, -1)], { holes: [...sl, ...sl.map(flipZ)], h: .0072 });
}
// ---- front fascia ----
const slot = (x0, x1, y0, y1, lean = 0) => rpoly([[x0, y0], [x1, y0], [x1 + lean, y1], [x0 + lean, y1]], .008, 4).map(p => side(...p));
export const ventF = () => slot(1.548, 1.595, .345, .455, .006), ventR = () => onR(X.ventUV);
export const grillePts = [...at2(front, X.grille2.slice(0, 3)), ...at2(front, X.grille2.slice(2, 5), 5).slice(1), ...at2(front, X.grille2.slice(4)).slice(1)];
export const bezelPts = () => [...at2(front, X.lower2), ...at2(front, X.bezel2, 6).slice(1)];
export function fascia() {
  const A = X.archF, i0 = near(A, seamF.at(-1)), arc = rev(A.slice(0, i0 + 1)).filter(p => p[1] > .184);
  const r = [...X.hoodFront, ...hs.slice(1, iSeam + 1), ...seamF.slice(1), ...arc.slice(1), ...L(side, [[1.5460, .1800], [1.575, .1830], [1.610, .1880]], 4), ...rev(bezelPts()).filter(p => p[1] > .201)];
  const hl = X.headlamp, G = [...grillePts, ...rev(flipZ(grillePts)).slice(1, -1)], v = ventF();
  return pF([...r, ...rev(flipZ(r)).slice(1, -1)], { holes: [G, hl, flipZ(hl), v, flipZ(v)] });
}

/* ================= lamps, grilles, trim ================= */
const push = (p, d) => { const n = nor(p); return [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d]; };
const V = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
// bars along a polyline: rectangular section w x d, standing on the local surface normal
export function bars(P, w, d, off = 0, o = {}) { return sweep(P.map(p => push(p, off)), rpoly([[-d / 2, -w / 2], [d / 2, -w / 2], [d / 2, w / 2], [-d / 2, w / 2]], w * .3, 2), { cap: true, ...o }); }
const nbar = (P, w, d, off) => { const m = new Mesh(), n = P.length, S = [[-1, 0], [-1, 1], [1, 1], [1, 0]]; const rows = P.map((p, i) => { const N = nor(p), a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], t = V(a, b), l = Math.hypot(...t) || 1; t.forEach((v, k) => t[k] = v / l); const B = [t[1] * N[2] - t[2] * N[1], t[2] * N[0] - t[0] * N[2], t[0] * N[1] - t[1] * N[0]]; return S.map(([s, h]) => [0, 1, 2].map(k => p[k] + N[k] * (off - d * (1 - h)) + B[k] * s * w / 2)).concat([N, B]); });
  for (let i = 0; i < n - 1; i++) { const A = rows[i], C = rows[i + 1]; for (const [a, b, q, s] of [[0, 1, 5, -1], [1, 2, 4, 1], [2, 3, 5, 1]]) { const k = m.count, na = A[q], nc = C[q]; m.v(...A[a], ...na.map(v => v * s)); m.v(...A[b], ...na.map(v => v * s)); m.v(...C[b], ...nc.map(v => v * s)); m.v(...C[a], ...nc.map(v => v * s)); m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3); m.t(k, k + 2, k + 1); m.t(k, k + 3, k + 2); } } return m; };
// honeycomb between z and y limits, clipped to polygon `poly` in the front view
function honey(view, poly, cw, ch, w, d, off, skip = null) {
  const ms = [], seen = new Set(), key = (a, b) => [a, b].map(p => p.map(v => Math.round(v * 2e3)).join(',')).sort().join('|'), lim = poly.reduce((m, p) => [Math.max(m[0], Math.abs(p[0])), Math.min(m[1], p[1]), Math.max(m[2], p[1])], [0, 9, -9]);
  const dx = cw * .75, clipSeg = (a, b) => { const A = inPoly(poly, ...a), B = inPoly(poly, ...b); if (A && B) return [a, b]; if (!A && !B) return null; let p = A ? a : b, q = A ? b : a; for (let k = 0; k < 14; k++) { const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; inPoly(poly, ...m) ? p = m : q = m; } return A ? [a, p] : [p, b]; };
  for (let i = -Math.ceil(lim[0] / dx); i <= Math.ceil(lim[0] / dx); i++) for (let j = -1; j <= Math.ceil((lim[2] - lim[1]) / ch) + 1; j++) { const cx = i * dx, cy = lim[1] + (j + (i & 1 ? .5 : 0)) * ch, H = [[-.5, 0], [-.25, -.5], [.25, -.5], [.5, 0], [.25, .5], [-.25, .5]].map(([a, b]) => [cx + a * cw, cy + b * ch]);
    for (let k = 0; k < 6; k++) { const a = H[k], b = H[(k + 1) % 6], id = key(a, b); if (seen.has(id)) continue; seen.add(id); const s = clipSeg(a, b); if (!s || (skip && skip((s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2))) continue; const n = Math.max(1, Math.round(Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]) / .03)); ms.push(nbar(Array.from({ length: n + 1 }, (_, q) => view(lerp(s[0][0], s[1][0], q / n), lerp(s[0][1], s[1][1], q / n))), w, d, off)); } }
  return join(ms);
}
const sym2 = P => [...P, ...rev(P).filter(p => p[0] > 1e-6).map(p => [-p[0], p[1]])];
const G2 = sym2([...curve(X.grille2.slice(0, 3), 6), ...curve(X.grille2.slice(2, 5), 5).slice(1), ...curve(X.grille2.slice(4), 6).slice(1)]);
export function grille() {
  const ring = inset2(G2, .012), frame = pF(G2.map(p => front(...p)), { holes: [ring.map(p => front(...p))], off: -.006, depth: .034, r: .003, gap: .004, h: .012 });
  // a dark plate right behind the mesh, so no daylight shows through at the ends where the nose curves away
  const back1 = pF(inset2(G2, -.006).map(p => front(...p)), { off: -.034, h: .02, edge: false }), far = pF(inset2(G2, -.060).map(p => front(...p)), { off: -.060, h: .03, edge: false });
  const wall = rim(capF.map, toF(inset2(G2, .003).map(p => front(...p))), [[0, .008], [.001, .036]]);
  return { trim: [back1, far, wall], black: frame, grille: honey(front, ring, .1045, .0370, .0032, .014, -.012) };
}
function inset2(P, d) { const Q = resample(P, .012), n = Q.length; let a = 0; for (let i = 0, j = n - 1; i < n; j = i++) a += Q[j][0] * Q[i][1] - Q[i][0] * Q[j][1]; const s = a > 0 ? 1 : -1; return Q.map((c, i) => { const p = Q[(i - 1 + n) % n], q = Q[(i + 1) % n], x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [c[0] - y / l * s * d, c[1] + x / l * s * d]; }).filter(p => distIn(Q, p) > d * .985); }
// lower intake, fog bezels and splitter
const low2 = curve(X.lower2, 6), bez2 = curve(X.bezel2, 6), inner2 = rev(X.blade);
export function lowerGrille() {
  const P = sym2([...low2, ...curve([[.355, .374], [.424, .296], [.456, .250]], 5).slice(1), [.30, .246], [0, .252]]);
  return { grille: honey(front, P, .070, .0240, .0026, .012, -.020), trim: [rim(capF.map, toF(inset2(P, -.002).map(p => front(...p))), [[0, .010], [0, .052]]), pF(inset2(P, .002).map(p => front(...p)), { off: -.050, h: .02, edge: false }), pF(inset2(P, -.030).map(p => front(...p)), { off: -.078, h: .03, edge: false })] };
}
export function bezel() { // right-hand fog lamp surround
  const O = [...bez2, ...curve(X.bezelLow, 5).slice(1), ...curve(X.blade, 5).slice(1, -1)], pk = curve(X.fogPocket, 6, true);
  const lift = p => { const q = [p[2], p[1]], d = distIn(pk, q), e = distIn(O, q); return .0155 * sstep(0, .035, e) - (inPoly(pk, ...q) ? .032 * sstep(0, .030, d) : 0); };
  const N = p => { const e = .010, f = (dz, dy) => { const s = front(p[2] + dz, p[1] + dy); return push(s, lift(s)); }, a = V(f(-e, 0), f(e, 0)), b = V(f(0, -e), f(0, e)); const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) * (n[0] < 0 ? -1 : 1); return n.map(v => v / l); };
  const fog = X.fogAt, c = push(front(...fog), -.010), rim = panel({ map: (z, y) => { const s = front(z, y); return push(s, lift(s)); }, nor: N, out: O, h: .0095, gap: .003, r: .003, depth: .02, holes: [X.circle(fog, .036, 26), rpoly(X.turnSig.map(p => [...p, .006]), .006, 5)] });
  const ax = m => m.rot(0, 0, -PI / 2 + .10).rot(0, -.52, 0).at(...c), cup = ax(surf((u, v) => { const P = [[.0350, -.004], [.0355, .010], [.040, .020], [.049, .0215], [.056, .012], [.058, -.012]], a = u * TAU, k = v * 5, i = Math.min(4, Math.floor(k)), f = k - i, r = lerp(P[i][0], P[i + 1][0], f), h = lerp(P[i][1], P[i + 1][1], f), w = lerp(1, 1.16, sstep(.036, .058, r)); return [Math.cos(a) * r, h, Math.sin(a) * r * w]; }, 48, 20, { closeU: true })), lens = lathe([[0, .010], [.014, .0088], [.026, .0050], [.0345, -.001]], 36);
  const refl = ax(lathe([[.0350, -.002], [.027, -.015], [.013, -.023], [0, -.025]], 36));
  const mesh = honey(front, pk, .034, .0145, .0020, .009, -.0135, (z, y) => Math.hypot(z - fog[0], y - fog[1]) < .056);
  // two pointed fins that run from the lamp toward the middle of the car
  const slats = [[.3270, .470, .6], [.2960, .494, .6]].map(([y, z0]) => { const Q = Array.from({ length: 13 }, (_, i) => push(front(lerp(z0, .612, i / 12), y - .006 * (i / 12)), -.004)); return sweep(Q, t => { const w = .0012 + .0058 * Math.pow(clamp(t * 2.2), .7); return rpoly([[-w, -.013], [w, -.013], [w * .6, .009], [-w * .6, .009]], .0008, 2); }, { up: [0, 1, 0] }); });
  const ts = rpoly(X.turnSig.map(p => [...p, .006]), .006, 5), ribs = panel({ map: (z, y) => { const s = front(z, y); return push(s, .0055 + .0026 * Math.abs(((z * 95) % 1) * 2 - 1)); }, nor: p => { const s = Math.floor(p[2] * 190) & 1 ? 1 : -1, n = nor(p), v = [n[0], n[1], n[2] + s * .55], l = Math.hypot(...v); return v.map(q => q / l); }, out: inset2(ts, .001), h: .0026, edge: false });
  const fill = pF(inset2(pk, -.012).map(p => front(...p)), { off: -.052, h: .02, edge: false });
  const edge2 = pF(inset2(O, -.012).map(p => front(...p)), { holes: [inset2(pk, .004).map(p => front(...p))], off: -.0135, h: .02, edge: false });
  return { grille: mesh, trim: [fill, edge2], black: [rim, slats, cup], reflector: refl, clearopt: ribs, lens: [ax(lens), pF(ts.map(p => front(...p)), { off: .0150, h: .010, r: .0025, depth: .012, gap: .001 })], amber: ball(.0062, 14, 10).at(...push(front(.606, .4150), .0088)) };
}
const distIn = (P, q) => { let d = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], ex = b[0] - a[0], ey = b[1] - a[1], t = clamp(((q[0] - a[0]) * ex + (q[1] - a[1]) * ey) / (ex * ex + ey * ey || 1e-12)), x = q[0] - a[0] - ex * t, y = q[1] - a[1] - ey * t; d = Math.min(d, x * x + y * y); } return Math.sqrt(d); };
export function splitter() { // chin: a ledge under the lower intake that steps out in front of each fog surround and ends against it
  const V2 = [[.0, -.012], [.12, .2], [.24, 1], [.62, 1.06], [.76, .86], [1, -2.2]], step = a => sstep(.300, .330, a), prof = (a, v) => { const top2 = lerp(.2585, .2500, sstep(0, .46, a)) + .003 * step(a), bot = lerp(.2130, .1935, sstep(.10, .495, a)), out = lerp(.0170, .0300, step(a)) * sstep(.4985, .470, a) + .004; const k = v < .30 ? v / .30 : 1, d = v < .30 ? 0 : v < .72 ? (v - .30) / .42 : 1, q = v < .72 ? 0 : (v - .72) / .28; return [lerp(-.012, out, Math.sin(k * PI / 2)) + .003 * d - .085 * q, lerp(top2 + .004, top2 - .004, k) - (top2 - .004 - bot) * d - .006 * Math.sin(q * PI / 2)]; };
  const at = (z, v, add = 0) => { const a = Math.abs(z), [o, y] = prof(a, v), p = front(Math.min(a, .74), .215); return [p[0] + o + add, y, z]; };
  const m = surf((u, v) => at(lerp(-.4985, .4985, u), v), 180, 26, { dir: [1, .2, 0], thick: .003 });
  // the strip in the middle that can be had in red
  const lip = surf((u, v) => { const y = lerp(.31, .71, v), w = lerp(.284, .270, v); return at(lerp(-w, w, u), y, .0014); }, 90, 6, { dir: [1, 0, 0], thick: .002 });
  return { black: m, chinlip: lip };
}
// an opening in the bumper: painted lip, dark walls, a back plate and thin louvers
const louver = (P, n, lean = 0) => { const v0 = Math.min(...P.map(p => p[1])), v1 = Math.max(...P.map(p => p[1])); return Array.from({ length: n }, (_, i) => { const v = lerp(v0, v1, (i + .7) / (n + .4)), S = []; for (let k = 0; k <= 60; k++) { const q = lerp(Math.min(...P.map(p => p[0])), Math.max(...P.map(p => p[0])), k / 60); if (inPoly(P, q, v + lean * (q - .67))) S.push(q); } return S.length > 3 ? bars([S[0], S[S.length >> 1], S.at(-1)].map(q => capR.map(q, v + lean * (q - .67))), .0045, .020, -.020) : null; }).filter(Boolean); };
const opening = (P, n) => ({ trim: [rim(capR.map, P, [[.0002, .011], [.003, .018], [.006, .046]], null, .004), panel({ map: offm(capR.map, -.044), nor, out: P, h: .02, edge: false })], black: louver(P, n) });
export function vents() { const f = ventF(); return { f: { gloss: pF(f, { off: -.016, h: .02, gap: 0 }), black: [0, 1, 2, 3].map(i => bars([1.553, 1.572, 1.592].map(x => side(x, .360 + i * .027)), .004, .012, -.010)) }, r: opening(X.ventUV, 5) }; }
/* ---- headlamp, right ---- */
export function headlamp() {
  const O = X.headlamp, lens = pF(O, { off: .0008, h: .010, gap: .005, r: .002, depth: .010 }), rimIn = O.map(p => [p[2], p[1]]), c2 = [.628, .640], sc = (k, d, w = [1, 1]) => rimIn.map(([z, y]) => push(front(c2[0] + (z - c2[0]) * k * w[0], c2[1] + (y - c2[1]) * k * w[1]), d));
  const n = rimIn.length, dish = new Mesh(), rings = [[1, -.004], [.97, -.022], [.90, -.034], [.62, -.050], [.30, -.062], [.01, -.064]].map(([k, d]) => sc(k, d)); for (const r of rings) for (const p of r) dish.v(...p, 1, 0, 0); for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; dish.t(a, b, b + n); dish.t(a, b + n, a + n); } const dsh = weldFace(dish);
  // daytime light: a C that wraps the projector, open toward the grille, plus the lower return
  const arc = (r0, r1, a0, a1, d, w) => sweep(Array.from({ length: 41 }, (_, i) => { const a = lerp(a0, a1, i / 40); return push(front(.662 + Math.cos(a) * r0, .640 + Math.sin(a) * r1), d); }), rpoly([[-.004, -w], [.004, -w], [.004, w], [-.004, w]], .0025, 2));
  const drl = [arc(.088, .072, .30, 2.55, -.017, .0085), arc(.092, .070, 3.45, 5.60, -.017, .0085)];
  const pc = push(front(.668, .640), -.030), ax = m => m.rot(0, 0, -PI / 2 + .10).rot(0, -.30, 0).at(...pc);
  const proj = ax(lathe([[.040, -.012], [.040, .010], [.036, .013], [.033, .006], [.031, 0]], 34)), glass = ax(lathe([[0, .021], [.010, .0195], [.020, .015], [.028, .007], [.031, 0]], 30)), led = ax(cyl(.012, .003, 16)), wing = panel({ map: (z, y) => push(front(z, y), -.022 + .0030 * Math.abs(((z * 90) % 1) * 2 - 1)), nor: p => { const s = Math.floor(p[2] * 180) & 1 ? 1 : -1, n = nor(p), v = [n[0], n[1], n[2] + s * .5], l = Math.hypot(...v); return v.map(q => q / l); }, out: curve([[.482, .596], [.545, .614], [.580, .604], [.566, .574], [.522, .569]], 5, true), h: .0030, edge: false });
  const mk = pF(curve([[.728, .690], [.752, .664], [.746, .626], [.728, .610], [.722, .650]], 4, true).map(p => front(...p)), { off: -.012, h: .010, r: .002, depth: .008 });
  return { lens, lampbody: dsh, drl, dark: proj, crystal: glass, reflector: wing, led, amber: mk };
}
const weldFace = m => { // flat-ish normals pointing outward (+x-ish) for lamp interiors
  const o = m.clone(); o.n.fill(0); const P = o.p; for (let t = 0; t < o.i.length; t += 3) { let [a, b, c] = [o.i[t], o.i[t + 1], o.i[t + 2]]; const u = V(P.slice(a * 3, a * 3 + 3), P.slice(b * 3, b * 3 + 3)), v = V(P.slice(a * 3, a * 3 + 3), P.slice(c * 3, c * 3 + 3)); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const s = nor(P.slice(a * 3, a * 3 + 3)); if (n[0] * s[0] + n[1] * s[1] + n[2] * s[2] < 0) { n = n.map(q => -q); o.i[t] = b; o.i[t + 1] = a; } for (const k of [a, b, c]) for (let q = 0; q < 3; q++) o.n[k * 3 + q] += n[q]; } for (let i = 0; i < o.n.length; i += 3) { const l = Math.hypot(o.n[i], o.n[i + 1], o.n[i + 2]) || 1; o.n[i] /= l; o.n[i + 1] /= l; o.n[i + 2] /= l; } return o; };
/* ---- tail lamp, right ---- */
// Loops of the lamp are matched up by shooting rays from a short line down its middle, so ribs and highlights run straight across
const AX0 = [.470, .2405], AX1 = [.606, .2330], axisRay = u => { const L = Math.hypot(AX1[0] - AX0[0], AX1[1] - AX0[1]), c = .075, T = 2 * L + 2 * c, e = [(AX1[0] - AX0[0]) / L, (AX1[1] - AX0[1]) / L], n = [-e[1], e[0]]; let d = ((u % 1) + 1) % 1 * T; const on = f => [lerp(AX0[0], AX1[0], f), lerp(AX0[1], AX1[1], f)]; if (d < L) return [on(1 - d / L), n]; d -= L; if (d < c) { const a = d / c * PI; return [AX0, [n[0] * Math.cos(a) - e[0] * Math.sin(a), n[1] * Math.cos(a) - e[1] * Math.sin(a)]]; } d -= c; if (d < L) return [on(d / L), [-n[0], -n[1]]]; d -= L; const a = d / c * PI; return [AX1, [-n[0] * Math.cos(a) + e[0] * Math.sin(a), -n[1] * Math.cos(a) + e[1] * Math.sin(a)]]; };
const loopN = P => P ? u => { const [o, d] = axisRay(u); let best = 0; for (let i = 0, m = P.length; i < m; i++) { const p = P[i], q = P[(i + 1) % m], ex = q[0] - p[0], ey = q[1] - p[1], D = d[0] * ey - d[1] * ex; if (Math.abs(D) < 1e-12) continue; const wx = p[0] - o[0], wy = p[1] - o[1], t = (wx * ey - wy * ex) / D, w = (wx * d[1] - wy * d[0]) / D; if (w >= -1e-6 && w <= 1.000001 && t > best) best = t; } return [o[0] + d[0] * best, o[1] + d[1] * best]; } : u => axisRay(u)[0];
// surface between two loops: rows are [how far across, height above the body]
const between = (A, B, rows, n = 200, ribs = 0, amp = 0) => { const fa = loopN(A), fb = loopN(B), R = rows.length - 1; return surf((u, v) => { const k = Math.min(R - 1, Math.floor(v * R)), f = v * R - k, t = lerp(rows[k][0], rows[k + 1][0], f), o = lerp(rows[k][1], rows[k + 1][1], f), a = fa(u), b = fb(u), p = capR.map(lerp(a[0], b[0], t), lerp(a[1], b[1], t)), N = nor(p), r = ribs ? amp * (Math.abs(((u * ribs) % 1) * 2 - 1) - .5) * Math.sin(PI * clamp(v * 1.02)) : 0; return p.map((c, i) => c + N[i] * (o + r)); }, n, rows.length > 6 ? rows.length * 2 : R * 3, { closeU: true }); };
export function tailamp() {
  const O = X.tailampUV, R = X.lampRing, M = X.lampMid, un = P => P.map(q => capR.map(...q));
  return {
    trim: [between(O, inset2(O, .0040), [[0, -.012], [0, .0018], [.35, .0034], [1, .0030], [1, -.010]], 220), panel({ map: offm(capR.map, -.030), nor, out: O, h: .02, edge: false })],
    lensred: between(inset2(O, .0040), R, [[0, -.002], [.02, .0035], [.07, .0062], [.16, .0080], [.40, .0088], [.75, .0080], [.93, .0062], [1, .0030], [1, -.006]], 240),
    ledred: [between(inset2(O, .0155), inset2(O, .0200), [[0, -.0050], [.2, -.0030], [.8, -.0030], [1, -.0050]], 220), between(inset2(R, -.0065), inset2(R, -.0035), [[0, -.0060], [.5, -.0045], [1, -.0060]], 200)],
    tailbed: [between(inset2(O, .0030), R, [[0, -.004], [.10, -.014], [.55, -.020], [.92, -.014], [1, -.004]], 200)],
    clearopt: between(R, M, [[0, -.0010], [.18, -.0045], [.55, -.0085], [.90, -.0100], [1, -.0095]], 1200, 150, .0016),
    lens: between(R, M, [[0, .0042], [.12, .0050], [.88, .0038], [1, .0015]], 180),
    paint: [between(M, null, [[0, -.0110], [.02, .0002], [.06, .0020], [.14, .0026], [.5, .0030], [1, .0030]], 160)]
  };
}
export const rearBits = asLid(() => {
  const box2 = (a, y0, y1, r) => rpoly([[-a, y0], [a, y0], [a, y1], [-a, y1]], r, 5).map(p => deckInv(back(...p))), dm = d => (z, v) => { const p = deckMap(z, v); return push(p, d); };
  const lens = panel({ map: dm(.0012), nor, out: box2(.1535, .8700, .8875, .005), h: .010, r: .003, depth: .012 }), bed = panel({ map: dm(-.006), nor, out: box2(.150, .8715, .8860, .003), h: .010, edge: false }), leds = Array.from({ length: 14 }, (_, i) => { const z = lerp(-.128, .128, i / 13); return panel({ map: dm(-.0035), nor, out: rpoly([[z - .0070, .8755], [z + .0070, .8755], [z + .0070, .8822], [z - .0070, .8822]], .002, 3).map(p => deckInv(back(...p))), h: .004, r: .0008, depth: .002 }); });
  const along = (m, z, y) => { const p = back(z, y), n = nor(p); return m.along(p, p.map((v, k) => v + n[k])); };
  const S = [[.513, .5195], [.196, .5710], [-.196, .5710], [-.513, .5195]], sens = S.map(q => along(lathe([[0, .0014], [.0074, .0012], [.0084, .0004], [.0084, -.004]], 28), ...q)), loop = (z, y, r, w) => sweep(circ(r, 56).map(([a, c]) => push(back(z + a, y + c), .0001)), circ(w, 6), { closed: true }), ring = [...S.flatMap(q => [loop(...q, .0088, .0006), loop(...q, .0128, .00025)]), loop(.401, .5075, .0295, .0005)];
  return { lensred: lens, tailbed: bed, brake: leds, sens, ring };
});
export function diffuser() { // one thick black band that arches over each pair of tailpipes, comes down at the corners and frames the center lamp
  const T = X.bandTop, B = X.bandLow, poly = [...T.map(([a, b]) => [a, b]), ...rev(T).slice(1).map(([a, b]) => [-a, b]), ...rev(B).slice(1, -1).map(([a, b]) => [-a, b]), ...B.slice(0, -1)];
  const W0 = [[.1765, -.0720], [.1705, -.1035], [.1610, -.1240], [.1480, -.1310], [0, -.1335]], win = [...W0, ...rev(W0).slice(1).map(([a, b]) => [-a, b])], face = offm(capR.map, .0065);
  const band = panel({ map: face, nor, out: poly, holes: [win], h: .010, r: .0055, depth: .040 });
  const red = curve([[.0495, -.0740], [.0525, -.0965], [.0605, -.1200], [.0695, -.1275], [.0870, -.1288], [.1465, -.1272], [.1580, -.1215], [.1672, -.1030], [.1732, -.0740]], 1), mir = P => P.map(([a, b]) => [-a, b]), mid2 = [[-.0430, -.0740], [.0430, -.0740], [.0430, -.1060], [-.0430, -.1060]];
  const lens = P => { const m = panel({ map: offm(capR.map, .0010), nor, out: rpoly(P, .003, 3), h: .008, r: .002, depth: .010 }); m.uv = []; for (let i = 0; i < m.count; i++) { const q = capR.inv([m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2]]); m.uv.push(q[0] / .060, q[1] / .060); } return m; }, line = P => sweep(rpoly(P, .003, 4).map(p => push(capR.map(...p), .0022)), circ(.0011, 6), { closed: true });
  const fin = s => panel({ map: offm(capR.map, -.004), nor, out: [[.392, -.046], [.300, -.046], [.262, -.060], [.268, -.074], [.300, -.092], [.330, -.078], [.360, -.060]].map(([a, b]) => [a * s, b]), h: .012, r: .004, depth: .050 });
  const cave = panel({ map: offm(capR.map, -.075), nor, out: [[-.56, -.02], [.56, -.02], [.56, -.09], [.30, -.13], [-.30, -.13], [-.56, -.09]], h: .03, edge: false });
  return { black: [band, fin(1), fin(-1)], underbody: cave, tailbed: panel({ map: offm(capR.map, -.010), nor, out: win, h: .015, edge: false }), reflexred: [lens(red), lens(mir(red))], reflexclear: lens(mid2), chrome: [line(red), line(mir(red)), line(mid2)] };
}
/* ---- arch liners and floor ---- */
const skinZ = (x, y) => { const p = side(x, y); return p ? p[2] : .8; };
export function liner(s) { const cx = s > 0 ? CAR.xf : CAR.xr, a1 = s > 0 ? PI + .18 : PI + .08; return join(surf((u, v) => { const a = lerp(-.18, a1, u), r = .392, x = cx + Math.cos(a) * r, y = .308 + Math.sin(a) * r, z = lerp(.52, Math.min(.835, skinZ(x, Math.max(y, .30)) - .016), v); return [x, y, z]; }, 48, 6, { flip: true }), surf((u, v) => { const a = lerp(-.18, a1, u), r = lerp(.12, .394, v); return [cx + Math.cos(a) * r, .308 + Math.sin(a) * r, .52]; }, 40, 3, { flip: true }), surf((u, v) => { const a = lerp(.35, PI - .35, u), r = lerp(.268, .394, v); return [cx + Math.cos(a) * r, .308 + Math.sin(a) * r, .598]; }, 36, 2, { flip: true })); }
/* ---- windscreen frame: one loop from the foot of the left pillar over the header to the foot of the right one ----
   GL is its front edge, where the glass sits. RL is its back edge, where the side glass and the roof cloth sit.
   Both were fitted in 3D to nine photographs, so the pillars land where the real ones do. */
const arc = (P, n) => { const c = curve(P, 14), L = [0]; for (let i = 1; i < c.length; i++) L.push(L[i - 1] + Math.hypot(...c[i].map((v, k) => v - c[i - 1][k]))); let j = 0; return Array.from({ length: n + 1 }, (_, i) => { const d = L.at(-1) * i / n; while (j < L.length - 2 && L[j + 1] < d) j++; const f = (d - L[j]) / (L[j + 1] - L[j]); return c[j].map((v, k) => lerp(v, c[j + 1][k], f)); }); };
const half = P => [...P, ...rev(P).slice(1).map(p => [p[0], p[1], -p[2]])];
export const headLine = z => { const a = Math.abs(z) / .557, c = Math.sqrt(Math.max(0, 1 - a * a)); return [lerp(-.200, -.205, Math.pow(a, 2.2)), 1.150 + .078 * c, z]; }; // back edge of the header, shared with the front edge of the cloth
const PF = [[.282, .832, .7030], [.255, .851, .6920], [.205, .888, .6680], [.135, .945, .6380], [.030, 1.036, .5960], [-.050, 1.103, .5560], [-.094, 1.143, .5080]], PB = [[.150, .832, .7090], [.128, .851, .6990], [.085, .893, .6740], [.030, .945, .6520], [-.066, 1.033, .6170], [-.146, 1.102, .5870], [-.196, 1.143, .5630]];
const NP = 26, NH = 22, GL = half([...arc(PF, NP), ...arc([PF.at(-1), [-.106, 1.1620, .4500], [-.102, 1.1740, .3500], [-.085, 1.1840, .1900], [-.076, 1.1880, 0]], NH).slice(1)]), RL = half([...arc(PB, NP), ...Array.from({ length: NH }, (_, i) => headLine(.557 * Math.cos((i + 1) / NH * PI / 2)))]), ML = GL.length - 1;
const FN = GL.map((g, i) => { const a = GL[Math.max(0, i - 1)], b = GL[Math.min(ML, i + 1)], t = V(a, b), w = V(g, RL[i]), n = [t[1] * w[2] - t[2] * w[1], t[2] * w[0] - t[0] * w[2], t[0] * w[1] - t[1] * w[0]], l = Math.hypot(...n), out = [g[0] + .35, g[1] - .80, g[2]], s = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? -1 : 1; return n.map(v => v / l * s); });
const FNs = FN.map((_, i) => { const o = [0, 0, 0]; for (let j = -3; j <= 3; j++) FN[clamp(i + j, 0, ML)].forEach((v, k) => o[k] += v); const l = Math.hypot(...o); return o.map(v => v / l); });
const on = (P, u) => { const x = clamp(u) * ML, i = Math.min(ML - 1, Math.floor(x)); return P[i].map((v, k) => lerp(v, P[i + 1][k], x - i)); };
const frame = (u, w, d) => { const a = on(GL, u), b = on(RL, u), n = on(FNs, u); return [0, 1, 2].map(k => lerp(a[k], b[k], w) + n[k] * d); };
export const WS = (() => {
  const base = z => { const a = Math.abs(z); return [.428 - .300 * a * a, .862 - .062 * a * a, z]; }, side2 = v => { const i = clamp(v) * NP, j = Math.min(NP - 1, Math.floor(i)); return GL[j].map((q, k) => lerp(q, GL[j + 1][k], i - j)); }, topC = t => { const i = NP + clamp(1 - t) * NH, j = Math.min(NP + NH - 1, Math.floor(i)); return GL[j].map((q, k) => lerp(q, GL[j + 1][k], i - j)); };
  const zb = GL[0][2], c0 = base(zb), c1 = topC(1), at = (u, v) => { const t = Math.abs(u), s = Math.sign(u) || 1, S = side2(v), S0 = [lerp(base(0)[0], topC(0)[0], v), lerp(base(0)[1], topC(0)[1], v), 0], T = topC(t), B = base(zb * t), q = [0, 1, 2].map(k => lerp(S0[k], S[k], t) + lerp(B[k], T[k], v) - (1 - t) * lerp(base(0)[k], topC(0)[k], v) - t * lerp(c0[k], c1[k], v)); const bow = Math.sin(v * PI) * .016 * (1 - t * t); return [q[0] + bow * .55 - .002, q[1] + bow * .80 - .0015, q[2] * s]; };
  const head = z => { const t = clamp(Math.abs(z) / .508), p = topC(t); return [p[0], p[1], z]; };
  return { base, head, zb, zh: .508, at };
})();
export function windscreen() {
  const P = WS.at, glass = surf((u, v) => P(u * 2 - 1, v), 56, 26, { dir: [1, .6, 0] }), frit = surf((u, v) => { const a = u * TAU, q = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? 1 / Math.abs(Math.cos(a)) : 1 / Math.abs(Math.sin(a)), k = lerp(.998, .955, v) * lerp(q, Math.min(q, 1.24), .8), p = P(clamp(Math.cos(a) * k, -1, 1), clamp(.5 + Math.sin(a) * k * .5)); return [p[0] - .002, p[1] - .0015, p[2]]; }, 140, 3, {});
  const cr = w => .0020 + .0080 * Math.pow(Math.sin(PI * clamp(w * .94 + .03)), .75), U = 150, d3 = [1, .8, 0];
  const outer = surf((u, v) => frame(u, v, cr(v)), U, 12, { dir: d3 }), back2 = surf((u, v) => frame(u, 1 - .02 * v, lerp(cr(1), -.024, v)), U, 2, { dir: [-1, .2, 0] }), under = surf((u, v) => frame(u, lerp(.98, .10, v), lerp(-.024, -.012, v)), U, 3, { dir: [-1, -.8, 0] }), lip = surf((u, v) => frame(u, .10 * (1 - v), lerp(-.012, cr(0), v)), U, 2, { dir: [1, -.2, 0] });
  const gasket = tube(Array.from({ length: 121 }, (_, i) => { const p = frame(lerp(.004, .996, i / 120), .012, .0030); return p; }), .0030, { raw: true, n: 6 });
  // black seal behind each pillar, for the side glass to close against
  const ps = s => surf((u, v) => { const t = lerp(0, (NP + 1) / ML, u), p = frame(s > 0 ? t : 1 - t, 1 + .20 * v, lerp(-.001, -.014, v)); return p; }, 40, 3, { dir: [0, .3, s], thick: .008 });
  const mx = -.090, my = 1.102, gm = P(.5 * 0, .90), mp = [gm[0] - .006, gm[1] - .010, 0], mir = join(box(.028, .056, .212, .013, 3).rot(0, 0, .14).at(mx, my, 0), rod([mx, my + .018, 0], [mp[0] - .004, mp[1] - .006, 0], .0085), cyl(.017, .005, 20).rot(0, 0, -.98).at(mp[0] - .006, mp[1] - .004, 0)), mg = box(.004, .044, .196, .002).rot(0, 0, .14).at(mx - .0150, my - .002, 0);
  return { glass, frit, gunmetal: [outer, back2, under, lip], rubber: [gasket, ps(1), ps(-1)], black: mir, mirrorg: mg };
}
// the black panel between the hood and the glass, with the wipers
export function cowl() { const P = WS.base, he = a => a < .668 ? near2(a) : lerp(.385, .300, sstep(.668, .706, a)), m = surf((u, v) => { const z = lerp(-.712, .712, u), a = Math.abs(z), h = he(a) - .001, b = P(Math.min(a, .69)), y0 = top(h, a)[1] - .0065, x1 = b[0] - .035; return [lerp(h, x1, v), lerp(y0, b[1] - .004, sstep(0, .75, v)) - Math.sin(v * PI) * .012 * sstep(.70, .60, a), z]; }, 84, 12, { dir: [0, 1, 0] });
  const slat = [.30, .52].map(v => tube(Array.from({ length: 41 }, (_, i) => { const z = lerp(-.56, .56, i / 40), a = Math.abs(z), h = near2(a), b = P(z); return [lerp(h, b[0] - .02, v), lerp(top(h, a)[1] - .0065, b[1] - .004, sstep(0, .75, v)) - Math.sin(v * PI) * .012 + .0005, z]; }), .0016, { raw: true, n: 5 }));
  const arm = (z0, z1) => { const a = P(z0), n = []; for (let i = 0; i <= 14; i++) { const t = i / 14, z = lerp(z0, z1, t), p = WS.at(z / .69, .045 + t * .022); n.push([p[0] + .009, p[1] + .011, z]); } return join(sweep(n, rpoly([[-.003, -.006], [.003, -.006], [.003, .006], [-.003, .006]], .002, 2)), tube([[a[0] + .032, a[1] + .012, z0], [n[3][0] + .010, n[3][1] + .010, n[3][2]], [n[7][0] + .002, n[7][1] + .005, n[7][2]]], .0050, { n: 8 }), cyl(.012, .020, 18).at(a[0] + .034, a[1] - .002, z0)); };
  return { black: [m, ...slat], trim: [arm(-.52, .10), arm(.06, .60)] }; }
const near2 = a => { const R = X.hoodRear; for (let i = 0; i < R.length - 1; i++) if (a <= R[i][2] && a >= R[i + 1][2]) return lerp(R[i][0], R[i + 1][0], (R[i][2] - a) / (R[i][2] - R[i + 1][2])); return a > R[0][2] ? R[0][0] : R.at(-1)[0]; };
/* ---- mirrors, glass, handle, hoops ---- */
export function mirror() {
  const sh = surf((u, v) => { const a = u * TAU, t = v, r = Math.sin(Math.min(1, t * 1.02) * PI / 2), w = Math.pow(r, .62); const x = .070 - .108 * (1 - Math.cos(t * PI / 2)) * 0 - lerp(0, .100, 1 - Math.cos(t * PI / 2)); return [x + (Math.cos(a) * 0), Math.sin(a) * .060 * w * (1 + .10 * Math.cos(a)), Math.cos(a) * .092 * w]; }, 48, 22, { closeU: true });
  const cap2 = curve([[.092, .0], [.070, .046], [.0, .060], [-.066, .050], [-.092, .006], [-.076, -.042], [0, -.056], [.074, -.044]], 6, true);
  const at = [-.012, .914, .874], place = m => m.clone().mat(new THREE.Matrix4().makeScale(1.05, 1.08, 1.06)).rot(0, -.10, -.06).at(...at), rim = sweep(cap2.map(([z, y]) => [-.030, y, z]), circ(.0045, 8), { closed: true }), gl = panel({ map: (z, y) => [-.0305, y, z], nor: () => [-1, 0, 0], out: cap2.map(p => p.map(v => v * .955)), h: .02, edge: false });
  // the arm grows out of the door skin just below the glass and reaches up into the housing
  const s0 = side(.044, .782), foot = sweep(curve([[.044, .776, s0[2] - .012], [.036, .800, .800], [.016, .844, .836], [.004, .870, .858]], 8), t => circ(lerp(.026, .019, sstep(0, .7, t)), 24, lerp(.054, .040, sstep(0, .8, t))), { up: [0, 1, 0] });
  const pad = pF(curve([[.096, .797], [.060, .8045], [.010, .8030], [-.016, .7930], [.006, .768], [.044, .7560], [.080, .7700]], 6, true).map(p => side(...p)), { off: .0040, h: .010, gap: 0, r: .003, depth: .006 });
  return { mirrorcap: place(sh), gloss: place(rim), mirrorg: place(gl), black: [foot, pad] };
}
/* ---- door glass: one curved sheet, cut to the pillar in front and to the roof opening behind ---- */
// edge of the roof cloth around the side window, measured on four photographs: [x, y, z] from the header corner to the foot on the body
export const OPEN = [[-.205, 1.150, .557], [-.250, 1.1555, .5505], [-.360, 1.1610, .5410], [-.500, 1.1560, .5370], [-.605, 1.1350, .5460], [-.683, 1.0930, .5720], [-.716, 1.0350, .6060], [-.720, .9750, .6380], [-.712, .9150, .6700]];
const zr = sp([[.80, .712], [.855, .706], [.915, .670], [.975, .638], [1.035, .606], [1.093, .572], [1.135, .546], [1.175, .520]].map(p => p)), zf = sp([[.80, .712], [.851, .699], [.893, .674], [.945, .652], [1.033, .617], [1.102, .587], [1.143, .563], [1.175, .540]]);
export const sheet = (x, y) => [x, y, lerp(zr(y), zf(y), sstep(-.62, .06, x)) + .001];
const DIV = [[-.0355, .990], [.0200, .840]]; // the bar between the small fixed pane and the window
const pillarX = y => { for (let i = 0; i < NP; i++) if (y >= RL[i][1] && y <= RL[i + 1][1]) return lerp(RL[i][0], RL[i + 1][0], (y - RL[i][1]) / (RL[i + 1][1] - RL[i][1])); return RL[NP][0]; };
const gn = p => { const e = .004, a = V(sheet(p[0] - e, p[1]), sheet(p[0] + e, p[1])), b = V(sheet(p[0], p[1] - e), sheet(p[0], p[1] + e)), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) * (n[2] < 0 ? -1 : 1); return n.map(v => v / l); };
const gp = (out, o = {}) => panel({ map: (x, y) => { const p = sheet(x, y), n = gn(p); return p.map((v, k) => v + n[k] * (o.off || 0)); }, nor: gn, out, h: .024, r: .0012, depth: .0034, ...o });
export const doorGlass = () => { const e = curve(OPEN, 8).map(p => [p[0], p[1]]), low = [[-.7020, .848], [-.45, .834], [-.10, .834], [DIV[1][0] - .010, .836]], pil = Array.from({ length: 12 }, (_, i) => { const y = lerp(1.000, 1.143, i / 11); return [pillarX(y) - .010, y]; }); return gp([...pil, ...e.map(([x, y], i) => i < 4 ? [x - .004, y - .002] : [x, y]), ...low, [DIV[0][0] - .010, .988]].filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > .0015)); };
export const quarterLight = () => { const pil = Array.from({ length: 12 }, (_, i) => { const y = lerp(.838, 1.008, i / 11); return [pillarX(y) - .008, y]; }), bar = [[DIV[1][0], DIV[1][1] - .004], [lerp(DIV[1][0], DIV[0][0], .5), lerp(DIV[1][1], DIV[0][1], .5)], [DIV[0][0] - .003, DIV[0][1] + .012]].map(([x, y]) => { const p = sheet(x, y), n = gn(p); return p.map((v, k) => v + n[k] * .001); }); return { glass: gp([...pil, [DIV[0][0], DIV[0][1]], [DIV[1][0], DIV[1][1]]]), black: sweep(curve(bar, 8), rpoly([[-.0055, -.0085], [.0055, -.0085], [.0055, .0085], [-.0055, .0085]], .002, 2), { up: [0, 0, 1] }) }; };
// a dish pressed into the door skin behind the handle, and a pull handle that bridges it
const CUP = [-.592, .7500, .0820, .0440], cupD = p => { const q = ((p[0] - CUP[0]) / CUP[2]) ** 2 + ((p[1] - CUP[1]) / CUP[3]) ** 2; return q >= 1 ? 0 : -.0150 * Math.pow(1 - q, 1.35); };
export function handle() { const P = curve([[-.482, .7480], [-.500, .7484], [-.560, .7500], [-.620, .7520], [-.655, .7535]], 8).map(([x, y]) => { const s = side(x, y); return push(s, .0035 + .0110 * sstep(-.482, -.530, x) * sstep(-.668, -.640, x)); }), E = curve([[-.6575, .7536], [-.680, .7545], [-.712, .7555]], 8).map(([x, y]) => push(side(x, y), .0085));
  const taper = (a, b, w0, w1, w2) => t => { const e = Math.pow(clamp(1 - Math.pow(Math.abs(2 * t - 1), 9)), .5) + .03; return circ(.0068 * e, 16, lerp(w0, t < .5 ? lerp(w0, w1, t * 2) : lerp(w1, w2, t * 2 - 1), 1) * e); }, lock = side(-.6720, .7542);
  return { paint: [sweep(P, taper(0, 1, .0050, .0115, .0125), { up: [0, 0, 1] }), sweep(E, taper(0, 1, .0125, .0122, .0080), { up: [0, 0, 1] })], dark: cyl(.0042, .0022, 16).rot(PI / 2, 0, 0).at(...push(lock, .0145)) }; }
export function hoop() { // roll hoop, right. Height, position and forward lean from the side photographs; the raised roof has to clear it
  const P = curve([[-.884, .86, .505], [-.870, .950, .492], [-.856, 1.021, .455], [-.849, 1.052, .385], [-.848, 1.058, .335], [-.849, 1.052, .285], [-.856, 1.021, .215], [-.870, .950, .178], [-.884, .86, .165]], 8);
  return { gunmetal: sweep(P, rpoly([[-.021, -.036], [.017, -.030], [.022, 0], [.017, .030], [-.021, .036], [-.027, 0]], .010, 3), { up: [-1, 0, 0] }), black: extrude([[.462, .86], ...curve([[.462, .90], [.448, .968], [.408, 1.010], [.335, 1.026], [.262, 1.010], [.222, .968], [.208, .90]], 8), [.208, .86]], .026, { bev: .008 }).mat(new THREE.Matrix4().set(0, -.18, -1, -.688, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)) };
}
export function marker() { const c = rpoly([[.7745, .6690], [.6680, .6705], [.7380, .6480]], .0065, 6).map(p => side(...p)), ring = sweep(resample(c, .004).map(p => push(p, .0004)), circ(.0022, 8, .0014), { closed: true }); return { satin: ring, crystal: pF(c, { off: .0016, h: .006, r: .0012, depth: .004 }), reflector: pF(c, { off: -.004, h: .008, gap: 0, r: .0008, depth: .002 }) }; }
export const washer = () => box(.012, .010, .030, .004).at(...push(front(.60, .520), .002));
export const antenna = () => { const b = top(-1.640, .575), n = nor(b), q = (h, k) => [b[0] - k, b[1] + h, b[2] + .004 * h]; return join(tube([q(.030, .004), q(.12, .040), q(.24, .092), q(.37, .152)], t => lerp(.0030, .0016, t), { n: 8 }), sweep([[b[0] + .002, b[1] - .004, b[2]], q(.012, .003), q(.040, .014), q(.062, .024)], t => circ(lerp(.0125, .0042, Math.pow(t, .6)), 18, lerp(.0165, .0042, Math.pow(t, .6))), { up: [1, 0, 0] })); };
export { push, pF, pR, offm, deckMap, deckInv, honey, inset2 };

// dark inner skins so nothing shows through a shut line
const behind = (P, d, w) => { const n = P.length; return surf((u, v) => { const x = u * (n - 1), i = Math.min(n - 2, Math.floor(x)), p = P[i].map((c, k) => lerp(c, P[i + 1][k], x - i)), N = nor(p), t = V(P[i], P[i + 1]), l = Math.hypot(...t) || 1, b = [t[1] * N[2] - t[2] * N[1], t[2] * N[0] - t[0] * N[2], t[0] * N[1] - t[1] * N[0]].map(q => q / l * (v - .5) * w); return [0, 1, 2].map(k => p[k] + b[k] - N[k] * d); }, 40, 2, { dir: nor(P[n >> 1]) }); };
export const inner = () => { const lay = (f, a, b, c, d, o) => { const P = []; const n = 14; for (let i = 0; i <= n; i++) P.push(f(lerp(a, b, i / n), c)); for (let i = 1; i <= n; i++) P.push(f(b, lerp(c, d, i / n))); for (let i = 1; i <= n; i++) P.push(f(lerp(b, a, i / n), d)); for (let i = 1; i < n; i++) P.push(f(a, lerp(d, c, i / n))); return P; };
  const bk = [behind(seamF, .0125, .034), behind(seamR, .0125, .034), behind(L(side, X.sillSeamF, 6), .0125, .03), behind(L(side, X.sillSeamR, 6), .0125, .03)]; return join(...bk, ...bk.map(m => m.mirror()), panel({ map: offm(capR.map, -.034), nor, out: lay((s, v) => [s, v], -.98, .98, .10, .285), h: .05, edge: false }), ...[1, -1].map(s => { const m = surf((u, v) => push(side(lerp(.74, -.77, u), lerp(.21, .37, v)), -.024), 40, 4, { dir: [0, 0, 1] }); return s > 0 ? m : m.mirror(); }), panel({ map: offm(capF.map, -.055), nor, out: lay((s, v) => [s, v], -.95, .95, .22, .275), h: .05, edge: false })); };
/* ---------- badges and lettering: small patches that lie on the paint, with UVs ---------- */
export function decal(f, nu = 14, nv = 10, dir = null) { const m = surf((u, v) => f(u, v), nu, nv, { dir }); m.uv = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) m.uv.push(i / nu, j / nv); return m; }
export const badges = asLid(() => {
  const hex = (view, z, y, k, off) => { const P = [[-.047, .024], [.047, .024], [.056, .006], [.034, -.030], [-.034, -.030], [-.056, .006]].map(([a, b]) => [z + a * k, y + b * k]); return P; };
  const f0 = [0, .662], base = panel({ map: (z, y) => { const s = front(z, y); return push(s, .0045); }, nor, out: rpoly(hex(front, ...f0, 1), .010, 5), h: .008, r: .003, gap: 0, depth: .008 }), shF = decal((u, v) => push(front(lerp(.031, -.031, u), f0[1] + lerp(-.0285, .0245, v)), .0066), 10, 10, [1, .3, 0]);
  const tb = (z, x) => top(x, z), b0 = -1.788, baseR = panel({ map: (z, x) => push(top(x, z), .0045), nor, out: rpoly([[-.049, b0 + .042], [.049, b0 + .042], [.0575, b0 + .010], [.036, b0 - .042], [-.036, b0 - .042], [-.0575, b0 + .010]], .012, 5), h: .008, r: .003, gap: 0, depth: .008 }), shR = decal((u, v) => push(top(b0 + lerp(-.0375, .036, v), lerp(-.0365, .0365, u)), .0066), 10, 10, [0, 1, 0]);
  const script = decal((u, v) => push(back(lerp(.250, .402, u), .8110 + lerp(-.0155, .0155, v) - .014 * u), .0018), 24, 6, [-1, 0, 0]);
  // US plate, 12 by 6 inches, standing in its recess
  opt.lid = false; const yp = .7070, hp = .0762, wp = .1524, a0 = back(0, yp + hp * .92), b1 = back(0, yp - hp * .92), tilt = Math.atan2(b1[0] - a0[0], a0[1] - b1[1]), cxp = (a0[0] + b1[0]) / 2 - .012, put = m => m.rot(0, 0, tilt).at(cxp, yp, 0), slab = (h2, w2, t, r) => extrude(rpoly([[-w2, -h2], [w2, -h2], [w2, h2], [-w2, h2]], r, 5), t, { bev: .0012 }).rot(0, -PI / 2, 0);
  const plate = [put(slab(hp + .006, wp + .006, .008, .010).at(.004, 0, 0)), ...[1, -1].map(q => put(slab(.010, .030, .012, .004).at(.010, hp * .4, q * .09)))], pl = put(decal((u, v) => [-.0052, lerp(-hp, hp, v), lerp(-wp, wp, u)], 1, 1, [-1, 0, 0])), scr = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([q, r]) => put(lathe([[0, .0022], [.0042, .0018], [.0052, 0]], 16).rot(0, 0, PI / 2).at(-.0055, q * .058, r * .089)));
  return [new Node('badgeF', { gunmetal: base, badge: shF }), new Node('badgeR', { gunmetal: baseR, badge: shR }), new Node('script', { script124: script }), new Node('plate', { black: plate, plateface: pl, chrome: scr })];
});
export const sideBadge = s => decal((u, v) => { const p = push(side(.729 + s * lerp(-.054, .054, u), .745 + lerp(-.0338, .0338, v)), .0022); return [p[0], p[1], p[2] * s]; }, 14, 9, [0, 0, s]);

// the hand-painted stripe carries on from the hood down the nose to the grille corners
export const noseBand = () => { const e = X.hoodFront.at(-1), g = X.grille2, edge = L(front, [[e[2], e[1]], [.445, .650], [.402, .586]], 8), topG = L(front, [[.395, .5850], [.20, .5980], [0, .6010]], 8), r = [...X.hoodFront, ...edge.slice(1), ...topG]; return panel({ map: offm(capF.map, .0009), nor, out: toF([...r, ...rev(flipZ(r)).slice(1, -1)]), h: .014, gap: .004, r: .0006, depth: .0015 }); };
export const towCap = () => pF([[.262, .392], [.312, .392], [.312, .428], [.262, .428]].map(p => front(...p)), { off: .0011, h: .01, gap: 0, r: .0012, depth: .003 });

/* ================= frames: what you see when something is open ================= */
// a stepped rim that follows an outline inward: stages are [inset, depth below the paint]
// soft: round the corners of the inner steps, so a sharp corner in the outline does not crumple
function rim(map, P, stages, skip = null, step = .02, soft = 0) { const m = new Mesh(), Q = resample(P, step); let S = Q; for (let k = 0; k < soft; k++) S = S.map((p, i) => { const a = S[(i - 1 + S.length) % S.length], b = S[(i + 1) % S.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; }); const rows = stages.map(([d, o], si) => inset(si ? S : Q, d).map(q => { const p = map(...q), n = nor(p); return m.v(p[0] - n[0] * o, p[1] - n[1] * o, p[2] - n[2] * o, 0, 1, 0); })); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < Q.length; j++) { const k = (j + 1) % Q.length; if (skip && skip(m.p.slice(rows[0][j] * 3, rows[0][j] * 3 + 3), i) && skip(m.p.slice(rows[0][k] * 3, rows[0][k] * 3 + 3), i)) continue; m.t(rows[i][j], rows[i][k], rows[i + 1][k]); m.t(rows[i][j], rows[i + 1][k], rows[i + 1][j]); } return weld(m, 50); }
const topMap = (x, z) => top(x, z), symXZ = r => [...r, ...rev(flipZ(r)).slice(1, -1)].map(p => [p[0], p[2]]);
const doorUV = () => toF([...doorF, ...doorB.slice(1), ...doorR.slice(1), ...rev(doorT).slice(1, -1)]);
export const doorFrame = () => { const O = doorUV(); return rim(capF.map, O, [[-.012, .010], [.012, .026], [.014, .050], [.026, .056]], p => p[1] > .822 && p[0] < .345 && p[0] > -.75); };
// black trim over the inner edge of the door opening
export const doorTrim = () => rim(capF.map, doorUV(), [[.027, .055], [.022, .062], [.026, .088], [.022, .124], [-.030, .130]], p => p[1] > .772 && p[0] < .345 && p[0] > -.75);
export const hoodFrame = () => rim(topMap, symXZ([...X.hoodFront, ...X.hoodSide.slice(1), ...X.hoodRear.slice(1)]), [[-.014, .012], [.014, .030], [.034, .032], [.040, .050], [.090, .056], [.098, .20], [.100, .30]], (p, i) => i > 3 && p[0] < .66);
export const deckFrame = asLid(() => { const r = [...X.deckFront, ...lidSide, ...rev(X.tailamp.slice(0, K0)), ...L(back, X.lidLow, 6)]; return rim(deckMap, [...r, ...rev(flipZ(r)).slice(1, -1)].map(deckInv), [[-.012, .012], [.016, .030], [.034, .032], [.040, .052], [.060, .056]], p => p[1] < .826 && p[0] < -1.80); });
// what you see between the bumper and the trunk when the lid is up
export const bootSill = () => surf((u, v) => { const z = lerp(-.47, .47, u), a = Math.abs(z), p = back(z, lerp(.796, .806, sstep(.30, .46, a))); return [p[0] + .004 + .13 * v, p[1] - .004 - .035 * v * v, z]; }, 40, 6, { dir: [0, 1, 0], thick: .003 });
// behind and below the engine: firewall top, inner aprons and undertray, all black, so the bay is closed off like the real one
export const bayWalls = () => { const O = symXZ([...X.hoodFront, ...X.hoodSide.slice(1), ...X.hoodRear.slice(1)]), rear = rim(topMap, O, [[.088, .056], [.092, .16], [.092, .34]], p => p[0] >= .665), tray = surf((u, v) => { const x = lerp(.62, 1.74, u), w = lerp(.50, .60, sstep(1.46, 1.60, x)); return [x, .145 + .035 * sstep(1.55, 1.74, x), lerp(-w, w, v)]; }, 24, 10, { dir: [0, 1, 0] }), wall = s => surf((u, v) => { const x = lerp(.66, 1.60, u), z = lerp(.505, .545, v); return [x, lerp(.15, .56, v), s * z]; }, 14, 6, { dir: [0, 0, -s] }); return join(rear, tray, wall(1), wall(-1)); };
export const hoodSeal = () => { const P = inset(resample(symXZ([...X.hoodFront, ...X.hoodSide.slice(1), ...X.hoodRear.slice(1)]), .03), .036); return sweep(P.map(([x, z]) => push(top(x, z), -.030)), circ(.0065, 8), { closed: true }); };
// the door itself: painted return edge, then a trimmed card with an armrest, a pocket and a grab handle
export function doorInside() {
  const O = doorUV(), edge = rim(capF.map, O, [[.004, .010], [.007, .046], [.012, .080]], p => p[1] > .842), base = p => .080 + 0;
  const relief = (x, y) => { const arm = Math.exp(-(((y - (.605 + .055 * sstep(-.25, .32, x))) / .036) ** 2)) * sstep(.34, .16, x) * sstep(-.70, -.52, x), pock = sstep(.46, .42, y) * sstep(.30, .33, y) * sstep(.30, .26, x) * sstep(-.40, -.34, x), up = sstep(.70, .735, y); return .046 * arm + .020 * pock - .010 * up; };
  const at = q => { const s = capF.map(...q), n = nor(s), d = base(s) + relief(s[0], s[1]); return [s[0] - n[0] * d, s[1] - n[1] * d, s[2] - n[2] * d]; }, N = p => { const q = capF.inv(p), e = .004, a = V(at([q[0] - e, q[1]]), at([q[0] + e, q[1]])), b = V(at([q[0], q[1] - e]), at([q[0], q[1] + e])), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) * (n[2] > 0 ? -1 : 1); return n.map(v => v / l); };
  const card = panel({ map: (s, v) => at([s, v]), nor: N, out: inset(resample(O, .014), .012), h: .013, edge: false }), pt = (x, y, k = 0) => { const p = at(capF.inv(side(x, y))); return [p[0], p[1], p[2] - k]; };
  const ins = panel({ map: (s, v) => { const p = at([s, v]), n = N(p); return p.map((c, i) => c + n[i] * .003); }, nor: N, out: toF([[.24, .712], [-.585, .7205], [-.640, .664], [-.52, .650], [.10, .680], [.27, .694]].map(p => side(...p))), h: .013, r: .0025, depth: .004 });
  const pull = sweep(curve([pt(.215, .715, .012), pt(.165, .685, .050), pt(.075, .655, .058), pt(-.010, .640, .030)], 8), t => circ(.0085 + .002 * Math.sin(t * PI), 12, .015), { up: [0, 1, 0] }), leverP = pt(.205, .755), lever = join(sweep(curve([[leverP[0] + .045, leverP[1] - .004, leverP[2] - .004], [leverP[0], leverP[1], leverP[2] - .016], [leverP[0] - .050, leverP[1] + .003, leverP[2] - .010]], 6), circ(.0055, 10, .010), { up: [0, 1, 0] }));
  const ledge = (() => { const B = belt(.330, -.738, 60), rows = [[-.0020, -.007], [.0030, -.020], [-.0010, -.044], [-.0180, -.064], [-.0480, -.076], [-.0920, -.0815], [-.1060, -.0640]], lf = (u, v) => { const x = u * 60, i = Math.min(59, Math.floor(x)), p = B[i].map((c, k) => lerp(c, B[i + 1][k], x - i)), y = v * (rows.length - 1), j = Math.min(rows.length - 2, Math.floor(y)), f = y - j; return [p[0], p[1] + lerp(rows[j][0], rows[j + 1][0], f), p[2] + lerp(rows[j][1], rows[j + 1][1], f)]; }; return { m: surf(lf, 60, 24, { dir: [0, .4, -1] }), st: tube(Array.from({ length: 61 }, (_, i) => { const p = lf(i / 60, .735); return [p[0], p[1], p[2] - .0006]; }), .0011, { raw: true, n: 5 }) }; })(), shell = panel({ map: offm(capF.map, -.046), nor, out: inset(resample(O, .02), .020), h: .03, edge: false }), sp = pt(.225, .385), spk = lathe([[.070, .003], [.066, .006], [0, .009]], 44).rot(-PI / 2, 0, 0).at(sp[0], sp[1], sp[2] - .002), ring = torus(.0715, .0032, 48, 8).rot(PI / 2, 0, 0).at(sp[0], sp[1], sp[2] - .004), sw0 = pt(-.045, .662), sw = [0, 1].map(i => box(.030, .007, .020, .002).at(sw0[0] - i * .036, sw0[1] + .002, sw0[2] - .006));
  const st = ledge.st, seal = sweep(belt(.331, -.733, 40).map(p => [p[0], p[1] + .001, p[2] - .008]), rpoly([[-.005, -.006], [.0035, -.008], [.0045, .004], [-.005, .007]], .002, 3), { up: [0, 1, 0] });
  const dots = join(...Array.from({ length: 60 }, (_, i) => { const r = .0085 * Math.sqrt(i + .5), a = i * 2.39996; return r < .060 ? cyl(.0022, .0012, 6, .0002).rot(-PI / 2, 0, 0).at(sp[0] + Math.cos(a) * r, sp[1] + Math.sin(a) * r, sp[2] - .0095) : null; }).filter(Boolean));
  return { paintin: edge, softdash: [card, ledge.m], underbody: shell, leather: ins, satin: [pull, lever, ring], black: [spk, ...sw], trim: dots, stitch: st, rubber: seal };
}
export const beltSeal = () => sweep(belt(-.768, -1.195, 24).map(p => [p[0], p[1] + .001, p[2] - .006]), rpoly([[-.005, -.006], [.0035, -.007], [.0045, .004], [-.005, .006]], .002, 3), { up: [0, 1, 0] });
export const cornerSlot = () => opening(X.slotUV, 3);
