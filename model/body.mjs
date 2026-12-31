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
const pF = (out, o = {}) => panel({ map: offm(capF.map, o.off), nor: o.nor || nor, out: toF(out), holes: (o.holes || []).map(toF), h: o.h || H, gap: o.gap ?? GAP, depth: o.depth || .012, r: o.r });
const pR = (out, o = {}) => panel({ map: offm(capR.map, o.off), nor: o.nor || nor, out: toR(out), holes: (o.holes || []).map(toR), h: o.h || H, gap: o.gap ?? GAP, depth: o.depth || .012, r: o.r });
// pieces of polylines by predicate
const cut = (P, f) => P.filter(p => f(p));
const near = (P, q) => { let b = 0, d = 1e9; P.forEach((p, i) => { const e = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (e < d) { d = e; b = i; } }); return b; };

/* ----- shared seams ----- */
const seamF = at2(side, [[1.475, .80], [1.44, .74], [1.375, .685], [1.3095, .638]].slice(1), 8);                       // bumper to fender
const hs = X.hoodSide, iSeam = near(hs, seamF[0]);
const doorF = at2(side, X.doorFront), doorB = at2(side, X.doorBottom), doorR = at2(side, X.doorRear);
const beltZ = sp([[.42, .737], [0, .737], [-.45, .737], [-.76, .729], [-1.0, .69], [-1.13, .632], [-1.205, .575]]);
const belt = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const x = lerp(a, b, i / n); return top(x, beltZ(x)); });
const doorT = belt(.405, -.762, 40);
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
  const A = X.archF, i0 = near(A, seamF.at(-1)), low = [side(.782, .173), side(.60, .200), side(.45, .222), side(.375, .235)];
  const doorEdge = rev(doorF), out = [...hs.slice(iSeam), ...L(side, [[.36, .853], [.385, .850], [.405, .846]], 3).slice(1), ...doorF.slice(1), side(.386, .265), ...L(side, [[.386, .262], [.55, .262], [.765, .262]], 6).slice(1), ...rev(A.slice(i0)).filter(p => p[1] > .262)];
  return pF([...out, ...rev(seamF).slice(1)]);
}
export function sill() { const f = X.archF.filter(p => p[1] <= .262 && p[0] < 1.0), r = X.archR.filter(p => p[1] <= .325 && p[0] > -1.0);
  const bot = L(side, [[.782, .174], [.70, .196], [.58, .212], [.2, .218], [-.3, .216], [-.60, .205], [-.72, .186], [-.783, .174]], 6);
  return pF([...L(side, [[.765, .262], [.386, .262]], 6), ...doorB.slice(1), ...L(side, [[-.50, .292], [-.58, .315], [-.62, .325], [-.77, .325]], 5).slice(1), ...r, ...rev(bot), ...rev(f)].filter((p, i, a) => i === 0 || Math.hypot(...p.map((v, k) => v - a[i - 1][k])) > .002)); }
export function door() { return pF([...doorF, ...doorB.slice(1), ...doorR.slice(1), ...rev(doorT).slice(1, -1)]); }
export const skirt = () => { const t = L(side, [[.700, .196], [.56, .211], [.2, .216], [-.3, .214], [-.58, .206], [-.705, .194]], 8), n = t.length; // black side skirt
  return surf((u, v) => { const i = u * (n - 1), a = Math.floor(i), b = Math.min(n - 1, a + 1), f = i - a, p = [0, 1, 2].map(k => lerp(t[a][k], t[b][k], f)), e = sstep(0, .14, u) * sstep(1, .86, u); return [p[0], p[1] - v * .055 * (.05 + .95 * e), p[2] - .004 - .020 * (1 - e) + Math.sin(v * PI) * .012 * e - v * v * .03]; }, 60, 8, { thick: .004 }); };
// ---- rear quarter ----
const seamR = L(side, [[-1.700, .732], [-1.638, .729], [-1.535, .712], [-1.430, .690], [-1.388, .655], [-1.3695, .598]], 8);
const archRtop = X.archR.filter(p => p[0] >= seamR.at(-1)[0] && p[1] > .325);
export const fuelDoor2 = curve([[-1.345, .858], [-1.405, .8675], [-1.475, .8675], [-1.525, .857], [-1.552, .831], [-1.578, .798], [-1.565, .782], [-1.500, .777], [-1.437, .794], [-1.388, .824], [-1.350, .848]], 7, true);
const K0 = near(X.tailamp, X.deckSide.at(-1));
export function quarter(fuel) {
  const lampTop = X.tailamp.slice(K0, near(X.tailamp, seamR[0]) + 1), dk = X.deckSide.slice(0, -1);
  const drLow = doorR.filter(p => p[1] >= .327);
  const o2 = [...drLow, ...belt(-.762, -1.205, 18).slice(1), ...dk.slice(1), ...lampTop, ...seamR.slice(1), ...rev(archRtop), side(-.77, .327)];
  return pR(o2, { holes: fuel ? [fuelDoor2.map(p => side(...p))] : [] });
}
export const fuelLid = () => pR(fuelDoor2.map(p => side(...p)), { depth: .01 });
// ---- deck lid: fan of rays from an axis inside the tail, so it wraps over the ducktail edge ----
const AX = [-1.45, .50], AR = .45, deckMap = (z, v) => { const f = v / AR; return body.hit([AX[0], AX[1], z], [Math.sin(f), Math.cos(f), 0], .05, .9); }, deckInv = p => [p[2], Math.atan2(p[0] - AX[0], p[1] - AX[1]) * AR];
const asLid = f => (...a) => { opt.lid = true; try { return f(...a); } finally { opt.lid = false; } };
export const deck = asLid(() => {
  const r = [...X.deckFront, ...X.deckSide.slice(1), ...rev(X.tailamp.slice(0, K0)), ...L(back, X.lidLow, 6)];
  const out = [...r, ...rev(flipZ(r)).slice(1, -1)].map(deckInv), bl = curve([[-.1555, .8685], [.1555, .8685], [.1555, .8890], [-.1555, .8890]], 1, true).map(p => back(...p)).map(deckInv);
  const dn = p => nor(p).map(v => -v); return { paint2: panel({ map: deckMap, nor, out, h: .012, gap: GAP, depth: .014, holes: [rpoly(bl, .006, 3)] }), paint: panel({ map: (z, v) => push(deckMap(z, v), -.018), nor: dn, out: inset2(out, .012), h: .02, edge: false }), trim: panel({ map: (z, v) => push(deckMap(z, v), -.024), nor: dn, out: rpoly([[-.40, .13], [.40, .13], [.36, .50], [-.36, .50]], .05, 5), h: .03, r: .003, depth: .005 }) };
});
const onR = P => P.map(p => capR.map(...p));
export function bumperR() {
  const A = X.archR, i1 = near(A, seamR.at(-1)), arc = A.slice(i1).filter(p => p[1] > .296), lampB = rev(X.tailamp.slice(near(X.tailamp, seamR[0])));
  const r = [...L(back, [[0, .796], [.28, .796], [.325, .789], [.350, .7815]], 6), ...lampB, ...seamR.slice(1), ...arc.slice(1), ...L(side, X.lowSide, 5), ...onR(X.bandTop)], sl = [onR(X.slotUV), onR(X.ventUV)];
  return pR([...r, ...rev(flipZ(r)).slice(1, -1)], { holes: [...sl, ...sl.map(flipZ)], h: .0072 });
}
// ---- front fascia ----
const slot = (x0, x1, y0, y1, lean = 0) => rpoly([[x0, y0], [x1, y0], [x1 + lean, y1], [x0 + lean, y1]], .008, 4).map(p => side(...p));
export const ventF = () => slot(1.548, 1.595, .345, .455, .006), ventR = () => onR(X.ventUV);
export const grillePts = [...at2(front, X.grille2.slice(0, 3)), ...at2(front, X.grille2.slice(2, 5), 5).slice(1), ...at2(front, X.grille2.slice(4)).slice(1)];
export const bezelPts = () => [...at2(front, X.lower2), ...at2(front, X.bezel2, 6).slice(1)];
export function fascia() {
  const A = X.archF, i0 = near(A, seamF.at(-1)), arc = rev(A.slice(0, i0 + 1)).filter(p => p[1] > .19);
  const r = [...X.hoodFront, ...hs.slice(1, iSeam + 1), ...seamF.slice(1), ...arc.slice(1), ...L(side, [[1.556, .197], [1.61, .200], [1.68, .212]], 4), ...rev(bezelPts())];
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
  return { trim: [back1, far], black: frame, grille: honey(front, ring, .118, .0385, .0042, .020, -.012) };
}
function inset2(P, d) { const Q = resample(P, .012), n = Q.length; let a = 0; for (let i = 0, j = n - 1; i < n; j = i++) a += Q[j][0] * Q[i][1] - Q[i][0] * Q[j][1]; const s = a > 0 ? 1 : -1; return Q.map((c, i) => { const p = Q[(i - 1 + n) % n], q = Q[(i + 1) % n], x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [c[0] - y / l * s * d, c[1] + x / l * s * d]; }).filter(p => distIn(Q, p) > d * .985); }
// lower intake, fog bezels and splitter
const low2 = curve(X.lower2, 6), bez2 = curve(X.bezel2, 6), inner2 = [[.37, .408], [.432, .335], [.482, .262], [.505, .236]];
export function lowerGrille() {
  const P = sym2([...low2, ...curve(inner2, 5).slice(1), [.42, .205], [0, .200]]);
  return { grille: honey(front, P, .070, .0255, .0032, .016, -.030), trim: [pF(inset2(P, .002).map(p => front(...p)), { off: -.050, h: .02, edge: false }), pF(inset2(P, -.030).map(p => front(...p)), { off: -.078, h: .03, edge: false })] };
}
export function bezel() { // right-hand fog lamp surround
  const O = [...bez2, [.69, .213], [.60, .208], [.52, .216], ...rev(curve(inner2, 5)).slice(0, -1)], pocket = [[.452, .392], [.560, .420], [.668, .420], [.706, .392], [.714, .335], [.698, .282], [.655, .262], [.560, .272], [.497, .322]], pk = curve(pocket, 6, true);
  const lift = p => { const q = [p[2], p[1]], d = distIn(pk, q), e = distIn(O, q); return .0155 * sstep(0, .035, e) - (inPoly(pk, ...q) ? .032 * sstep(0, .030, d) : 0); };
  const N = p => { const e = .010, f = (dz, dy) => { const s = front(p[2] + dz, p[1] + dy); return push(s, lift(s)); }, a = V(f(-e, 0), f(e, 0)), b = V(f(0, -e), f(0, e)); const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) * (n[0] < 0 ? -1 : 1); return n.map(v => v / l); };
  const fog = [.612, .345], c = push(front(...fog), -.012), rim = panel({ map: (z, y) => { const s = front(z, y); return push(s, lift(s)); }, nor: N, out: O, h: .0105, gap: .003, r: .003, depth: .02, holes: [rpoly(X.circle(fog, .043, 20), 0)] });
  const cup = lathe([[.047, .012], [.046, .016], [.043, .014], [.036, -.022], [0, -.030]], 30), lens = lathe([[0, .006], [.016, .004], [.031, -.003], [.034, -.010]], 28), ax = m => m.rot(0, 0, -PI / 2 + .12).rot(0, -.38, 0).at(...c);
  const mesh = honey(front, pk, .034, .0145, .0022, .010, -.0135, (z, y) => Math.hypot(z - fog[0], y - fog[1]) < .052);
  const slats = [.302, .335, .368].map(y => bars([.505 + (.36 - y) * .4, .545, .566].map(z => front(z, y)), .0052, .012, -.006, { up: null }));
  const ts = curve([[.548, .462], [.60, .480], [.665, .487], [.715, .472], [.728, .452], [.690, .444], [.62, .440], [.565, .444]], 5, true);
  const fill = pF(inset2(pk, -.012).map(p => front(...p)), { off: -.052, h: .02, edge: false });
  return { grille: mesh, trim: fill, black: [rim, slats, ax(cup), ax(torus(.0455, .0045, 34, 8).at(0, .012, 0))], reflector: ax(lathe([[.034, -.008], [.026, -.020], [.012, -.027], [0, -.028]], 24)), lens: ax(lens.clone()), crystal: pF(ts.map(p => front(...p)), { off: .0185, h: .008, r: .003, depth: .012 }), amber: ball(.009, 12, 8).at(...push(front(.70, .463), .004)) };
}
const distIn = (P, q) => { let d = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], ex = b[0] - a[0], ey = b[1] - a[1], t = clamp(((q[0] - a[0]) * ex + (q[1] - a[1]) * ey) / (ex * ex + ey * ey || 1e-12)), x = q[0] - a[0] - ex * t, y = q[1] - a[1] - ey * t; d = Math.min(d, x * x + y * y); } return Math.sqrt(d); };
export function splitter() { // chin: a lip that runs under the intake and steps forward in the middle
  const edge = z => { const a = Math.abs(z), p = front(Math.min(a, .70), .215); return [p[0], Math.sign(z || 1) * a]; }, m = surf((u, v) => { const z = lerp(-.70, .70, u), a = Math.abs(z), p = front(a, .222), c = sstep(.50, .455, a), out = .012 + .030 * c * (1 - .15 * (a / .5) ** 2), yT = .232 - .010 * c, yB = .158 + .022 * sstep(.46, .70, a); const k = v < .5 ? v / .5 : 1, w = v < .5 ? 0 : (v - .5) / .5; const x = p[0] + lerp(-.02, out, Math.sin(k * PI / 2)) - w * .02, y = lerp(yT, yB + .012, k) - Math.sin(w * PI / 2) * .012; return [x - w * .06, y, z]; }, 110, 12, { flip: true, thick: .004 });
  const lip = sweep(Array.from({ length: 61 }, (_, i) => { const z = lerp(-.44, .44, i / 60), p = front(Math.abs(z), .222); return [p[0] + .040 * (1 - .15 * (Math.abs(z) / .5) ** 2), .186, z]; }), rpoly([[-.004, -.02], [.004, -.02], [.004, .012], [-.004, .012]], .003, 2), { up: [0, 1, 0] });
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
  const proj = ax(lathe([[.040, -.012], [.040, .010], [.036, .013], [.033, .006], [.031, 0]], 34)), glass = ax(lathe([[0, .021], [.010, .0195], [.020, .015], [.028, .007], [.031, 0]], 30)), led = ax(cyl(.012, .003, 16)), wing = pF(curve([[.482, .596], [.545, .612], [.578, .600], [.560, .572], [.520, .570]], 5, true).map(p => front(...p)), { off: -.020, h: .012, r: .002, depth: .01 });
  const mk = pF(curve([[.728, .690], [.752, .664], [.746, .626], [.728, .610], [.722, .650]], 4, true).map(p => front(...p)), { off: -.012, h: .010, r: .002, depth: .008 });
  return { lens, lampbody: dsh, drl, dark: proj, crystal: [glass, wing], led, amber: mk };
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
export function liner(s) { const cx = s > 0 ? CAR.xf : CAR.xr; return join(surf((u, v) => { const a = lerp(-.18, PI + .18, u), r = .392, x = cx + Math.cos(a) * r, y = .308 + Math.sin(a) * r, z = lerp(.52, Math.min(.835, skinZ(x, Math.max(y, .30)) - .016), v); return [x, y, z]; }, 48, 6, { flip: true }), surf((u, v) => { const a = lerp(-.18, PI + .18, u), r = lerp(.12, .394, v); return [cx + Math.cos(a) * r, .308 + Math.sin(a) * r, .52]; }, 40, 3, { flip: true }), surf((u, v) => { const a = lerp(.35, PI - .35, u), r = lerp(.330, .394, v); return [cx + Math.cos(a) * r, .308 + Math.sin(a) * r, .605]; }, 36, 2, { flip: true })); }
/* ---- windscreen: base line on the cowl, header line above ---- */
export const WS = (() => { const base = z => { const a = Math.abs(z); return [.565 - .28 * a * a - .20 * a ** 4, .885 - .055 * a * a, z]; }, head = z => { const a = Math.abs(z); return [-.045 - .20 * a * a, 1.215 - .085 * a * a, z]; }; const zb = .665, zh = .535; return { base, head, zb, zh, at: (u, v) => { const a = base(u * zb), b = head(u * zh), k = Math.sin(v * PI) * .020; return [lerp(a[0], b[0], v) + k * .55, lerp(a[1], b[1], v) + k * .75, lerp(a[2], b[2], v)]; } }; })();
export function windscreen() {
  const P = WS.at, glass = surf((u, v) => P(u * 2 - 1, v), 40, 22, { dir: [1, .6, 0] }), frit = surf((u, v) => { const a = u * TAU, q = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? 1 / Math.abs(Math.cos(a)) : 1 / Math.abs(Math.sin(a)), k = lerp(.985, .945, v) * q, p = P(Math.cos(a) * k, .5 + Math.sin(a) * k * .5); return [p[0] - .002, p[1] - .0015, p[2]]; }, 96, 2, {});
  const pil = s => Array.from({ length: 17 }, (_, i) => { const v = lerp(-.05, 1, i / 16), p = P(s, v); return [p[0] - .012, p[1] + .001, p[2] + s * .012]; }), sec = [[-.013, -.030], [.004, -.032], [.014, -.018], [.016, .006], [.008, .022], [-.012, .020]];
  const hd = Array.from({ length: 41 }, (_, i) => { const u = i / 20 - 1, p = P(u, 1); return [p[0] - .012, p[1] + .004, p[2] * 1.022]; });
  const up = [.60, .80, 0], A = sweep(pil(1), rpoly(sec, .006, 3), { up }), hs = rpoly([[-.018, -.020], [.004, -.026], [.013, -.012], [.012, .024], [-.004, .036], [-.018, .030]], .007, 3), Hd = sweep(hd, hs, { up: [.45, .9, 0] });
  const seal = tube([...Array.from({ length: 21 }, (_, i) => P(1, i / 20)), ...Array.from({ length: 20 }, (_, i) => P(1 - (i + 1) / 10, 1)), ...Array.from({ length: 20 }, (_, i) => P(-1, 1 - (i + 1) / 20))].map(p => [p[0] + .002, p[1] + .001, p[2]]), .004, { raw: true, n: 6 });
  const mir = join(box(.030, .058, .212, .014, 3).rot(0, 0, .12).at(.075, 1.095, 0), rod([.075, 1.115, 0], [.035, 1.185, 0], .009)), mg = box(.004, .046, .196, .002).rot(0, 0, .12).at(.059, 1.094, 0);
  return { glass, frit, gunmetal: [A, A.mirror(), Hd], rubber: seal, black: mir, mirrorg: mg };
}
export function cowl() { const P = WS.base, m = surf((u, v) => { const z = lerp(-.70, .70, u), a = Math.abs(z), h = near2(a), b = P(z); return [lerp(h + .006, b[0] - .03, v), lerp(top(Math.min(h, .53), Math.min(a, .66))[1] - .010, b[1] - .012, v) - Math.sin(v * PI) * .018, z]; }, 60, 8, { dir: [0, 1, 0] });
  const arm = (z0, z1, y) => { const a = P(z0), n = []; for (let i = 0; i <= 12; i++) { const t = i / 12, z = lerp(z0, z1, t), p = WS.at(z / .655, .05 + t * .02 + y); n.push([p[0] + .012 - .0 * t, p[1] + .012, z]); } return join(sweep(n, rpoly([[-.004, -.007], [.004, -.007], [.004, .007], [-.004, .007]], .003, 2)), tube([[a[0] + .01, a[1] - .004, z0], n[2], n[7]], .0055, { n: 8 }), cyl(.013, .02, 16).at(a[0] + .008, a[1] - .014, z0)); };
  return { black: [m], trim: [arm(-.50, .08, .0), arm(.08, .60, .0)] }; }
const near2 = a => { const R = X.hoodRear; let b = R[0]; for (const p of R) if (Math.abs(p[2] - a) < Math.abs(b[2] - a)) b = p; return b[0]; };
/* ---- mirrors, glass, handle, hoops ---- */
export function mirror() {
  const sh = surf((u, v) => { const a = u * TAU, t = v, r = Math.sin(Math.min(1, t * 1.02) * PI / 2), w = Math.pow(r, .62); const x = .070 - .108 * (1 - Math.cos(t * PI / 2)) * 0 - lerp(0, .100, 1 - Math.cos(t * PI / 2)); return [x + (Math.cos(a) * 0), Math.sin(a) * .060 * w * (1 + .10 * Math.cos(a)), Math.cos(a) * .092 * w]; }, 48, 22, { closeU: true });
  const cap2 = curve([[.092, .0], [.070, .046], [.0, .060], [-.066, .050], [-.092, .006], [-.076, -.042], [0, -.056], [.074, -.044]], 6, true);
  const place = m => m.rot(0, -.10, -.10).at(.345, .945, .872), rim = sweep(cap2.map(([z, y]) => [-.030, y, z]), circ(.0045, 8), { closed: true }), gl = panel({ map: (z, y) => [-.0305, y, z], nor: () => [-1, 0, 0], out: cap2.map(p => p.map(v => v * .955)), h: .02, edge: false });
  const foot = sweep(curve([[.355, .905, .845], [.372, .872, .800], [.385, .848, .752]], 8), t => circ(lerp(.017, .022, t), 14, lerp(.034, .046, t)), { up: [0, 1, 0] });
  return { mirrorcap: place(sh), gloss: place(rim), mirrorg: place(gl), black: foot };
}
export const doorGlass = () => { const b = x => { const z = beltZ(x) - .012; return [x, .845 + .02 * sstep(-.45, -.76, x), z]; }, m = surf((u, v) => { const x0 = lerp(.36, -.745, u), p = b(x0), xt = lerp(-.085, -.700, u), yt = lerp(1.165, 1.120, u) + Math.sin(u * PI) * .022, zt = lerp(.560, .548, u); return [lerp(p[0], xt, v), lerp(p[1] - .01, yt, v), lerp(p[2], zt, v) + Math.sin(v * PI) * .012]; }, 30, 14, { thick: .0035 }); return m; };
export function handle() { const p = side(-.60, .742), P = curve([[-.525, .744], [-.56, .745], [-.61, .7455], [-.655, .745], [-.675, .744]], 6).map(([x, y]) => { const s = side(x, y); return push(s, .002 + .017 * sstep(-.518, -.545, x) * sstep(-.682, -.66, x)); });
  return { paint: sweep(P, t => { const w = .006 + .0065 * Math.sin(clamp(t * 1.04) * PI) ** .4; return circ(.006, 12, w * 1.25); }, { up: [0, 0, 1] }), dark: cyl(.0045, .002, 12).rot(PI / 2, 0, 0).at(...push(side(-.668, .744), .0205)) }; }
export function hoop() { // roll hoop, right. Height, position and forward lean from the side photographs; the raised roof has to clear it
  const P = curve([[-.884, .86, .505], [-.870, .950, .492], [-.856, 1.021, .455], [-.849, 1.052, .385], [-.848, 1.058, .335], [-.849, 1.052, .285], [-.856, 1.021, .215], [-.870, .950, .178], [-.884, .86, .165]], 8);
  return { gunmetal: sweep(P, rpoly([[-.021, -.036], [.017, -.030], [.022, 0], [.017, .030], [-.021, .036], [-.027, 0]], .010, 3), { up: [-1, 0, 0] }), black: extrude([[.462, .86], ...curve([[.462, .90], [.448, .968], [.408, 1.010], [.335, 1.026], [.262, 1.010], [.222, .968], [.208, .90]], 8), [.208, .86]], .026, { bev: .008 }).mat(new THREE.Matrix4().set(0, -.18, -1, -.688, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)) };
}
export function marker() { const c = curve([[.700, .655], [.735, .668], [.775, .660], [.765, .645], [.735, .640], [.708, .646]], 5, true).map(p => side(...p)); return { crystal: pF(c, { off: .003, h: .008, r: .0025, depth: .006 }) }; }
export const washer = () => box(.012, .010, .030, .004).at(...push(front(.60, .520), .002));
export const antenna = () => join(tube([[-1.66, .905, .62], [-1.74, 1.00, .63], [-1.85, 1.11, .64]], t => lerp(.0042, .0016, t), { n: 8 }), cyl(.011, .016, 14).at(-1.655, .893, .62));
export { push, pF, pR, offm, deckMap, deckInv, honey, inset2 };

// dark inner skins so nothing shows through a shut line
export const inner = () => { const lay = (f, a, b, c, d, o) => { const P = []; const n = 14; for (let i = 0; i <= n; i++) P.push(f(lerp(a, b, i / n), c)); for (let i = 1; i <= n; i++) P.push(f(b, lerp(c, d, i / n))); for (let i = 1; i <= n; i++) P.push(f(lerp(b, a, i / n), d)); for (let i = 1; i < n; i++) P.push(f(a, lerp(d, c, i / n))); return P; };
  return join(panel({ map: offm(capR.map, -.034), nor, out: lay((s, v) => [s, v], -.98, .98, .10, .285), h: .05, edge: false }), ...[1, -1].map(s => { const m = surf((u, v) => push(side(lerp(.74, -.77, u), lerp(.21, .37, v)), -.024), 40, 4, { dir: [0, 0, 1] }); return s > 0 ? m : m.mirror(); }), panel({ map: offm(capF.map, -.055), nor, out: lay((s, v) => [s, v], -.95, .95, .22, .275), h: .05, edge: false })); };
/* ---------- badges and lettering: small patches that lie on the paint, with UVs ---------- */
export function decal(f, nu = 14, nv = 10, dir = null) { const m = surf((u, v) => f(u, v), nu, nv, { dir }); m.uv = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) m.uv.push(i / nu, j / nv); return m; }
export const badges = asLid(() => {
  const hex = (view, z, y, k, off) => { const P = [[-.047, .024], [.047, .024], [.056, .006], [.034, -.030], [-.034, -.030], [-.056, .006]].map(([a, b]) => [z + a * k, y + b * k]); return P; };
  const f0 = [0, .688], base = panel({ map: (z, y) => { const s = front(z, y); return push(s, .0045); }, nor, out: rpoly(hex(front, ...f0, 1), .010, 5), h: .008, r: .003, gap: 0, depth: .008 }), shF = decal((u, v) => push(front(lerp(.031, -.031, u), f0[1] + lerp(-.0285, .0245, v)), .0066), 10, 10, [1, .3, 0]);
  const tb = (z, x) => top(x, z), b0 = -1.788, baseR = panel({ map: (z, x) => push(top(x, z), .0045), nor, out: rpoly([[-.049, b0 + .042], [.049, b0 + .042], [.0575, b0 + .010], [.036, b0 - .042], [-.036, b0 - .042], [-.0575, b0 + .010]], .012, 5), h: .008, r: .003, gap: 0, depth: .008 }), shR = decal((u, v) => push(top(b0 + lerp(-.0375, .036, v), lerp(-.0365, .0365, u)), .0066), 10, 10, [0, 1, 0]);
  const script = decal((u, v) => push(back(lerp(.250, .402, u), .8110 + lerp(-.0155, .0155, v) - .014 * u), .0018), 24, 6, [-1, 0, 0]);
  // US plate, 12 by 6 inches, standing in its recess
  opt.lid = false; const yp = .7070, hp = .0762, wp = .1524, a0 = back(0, yp + hp * .92), b1 = back(0, yp - hp * .92), tilt = Math.atan2(b1[0] - a0[0], a0[1] - b1[1]), cxp = (a0[0] + b1[0]) / 2 - .012, put = m => m.rot(0, 0, tilt).at(cxp, yp, 0), slab = (h2, w2, t, r) => extrude(rpoly([[-w2, -h2], [w2, -h2], [w2, h2], [-w2, h2]], r, 5), t, { bev: .0012 }).rot(0, -PI / 2, 0);
  const plate = [put(slab(hp + .006, wp + .006, .008, .010).at(.004, 0, 0)), ...[1, -1].map(q => put(slab(.010, .030, .012, .004).at(.010, hp * .4, q * .09)))], pl = put(decal((u, v) => [-.0052, lerp(-hp, hp, v), lerp(-wp, wp, u)], 1, 1, [-1, 0, 0])), scr = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([q, r]) => put(lathe([[0, .0022], [.0042, .0018], [.0052, 0]], 16).rot(0, 0, PI / 2).at(-.0055, q * .058, r * .089)));
  return [new Node('badgeF', { gunmetal: base, badge: shF }), new Node('badgeR', { gunmetal: baseR, badge: shR }), new Node('script', { script124: script }), new Node('plate', { black: plate, plateface: pl, chrome: scr })];
});
export const sideBadge = s => decal((u, v) => { const p = push(side(.735 + s * lerp(.036, -.036, u), .742 + lerp(-.030, .030, v)), .0022); return [p[0], p[1], p[2] * s]; }, 8, 6, [0, 0, s]);

// the hand-painted stripe carries on from the hood down the nose to the grille corners
export const noseBand = () => { const e = X.hoodFront.at(-1), g = X.grille2, edge = L(front, [[e[2], e[1]], [.445, .655], [.402, .602]], 8), topG = L(front, [[.395, .6005], [.20, .6125], [0, .6145]], 8), r = [...X.hoodFront, ...edge.slice(1), ...topG]; return panel({ map: offm(capF.map, .0009), nor, out: toF([...r, ...rev(flipZ(r)).slice(1, -1)]), h: .014, gap: .004, r: .0006, depth: .0015 }); };
export const towCap = () => pF([[.300, .418], [.352, .418], [.352, .448], [.300, .448]].map(p => front(...p)), { off: .0011, h: .01, gap: 0, r: .0012, depth: .003 });

/* ================= frames: what you see when something is open ================= */
// a stepped rim that follows an outline inward: stages are [inset, depth below the paint]
// soft: round the corners of the inner steps, so a sharp corner in the outline does not crumple
function rim(map, P, stages, skip = null, step = .02, soft = 0) { const m = new Mesh(), Q = resample(P, step); let S = Q; for (let k = 0; k < soft; k++) S = S.map((p, i) => { const a = S[(i - 1 + S.length) % S.length], b = S[(i + 1) % S.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; }); const rows = stages.map(([d, o], si) => inset(si ? S : Q, d).map(q => { const p = map(...q), n = nor(p); return m.v(p[0] - n[0] * o, p[1] - n[1] * o, p[2] - n[2] * o, 0, 1, 0); })); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < Q.length; j++) { const k = (j + 1) % Q.length; if (skip && skip(m.p.slice(rows[0][j] * 3, rows[0][j] * 3 + 3), i) && skip(m.p.slice(rows[0][k] * 3, rows[0][k] * 3 + 3), i)) continue; m.t(rows[i][j], rows[i][k], rows[i + 1][k]); m.t(rows[i][j], rows[i + 1][k], rows[i + 1][j]); } return weld(m, 50); }
const topMap = (x, z) => top(x, z), symXZ = r => [...r, ...rev(flipZ(r)).slice(1, -1)].map(p => [p[0], p[2]]);
const doorUV = () => toF([...doorF, ...doorB.slice(1), ...doorR.slice(1), ...rev(doorT).slice(1, -1)]);
export const doorFrame = () => { const O = doorUV(); return rim(capF.map, O, [[-.012, .010], [.012, .026], [.014, .050], [.026, .056], [.028, .118]], p => p[1] > .822 && p[0] < .400 && p[0] > -.765); };
export const hoodFrame = () => rim(topMap, symXZ([...X.hoodFront, ...X.hoodSide.slice(1), ...X.hoodRear.slice(1)]), [[-.014, .012], [.014, .030], [.034, .032], [.040, .050], [.090, .056], [.098, .20], [.100, .30]], (p, i) => i > 3 && p[0] < .66);
export const deckFrame = asLid(() => { const r = [...X.deckFront, ...X.deckSide.slice(1), ...rev(X.tailamp.slice(0, K0)), ...L(back, X.lidLow, 6)]; return rim(deckMap, [...r, ...rev(flipZ(r)).slice(1, -1)].map(deckInv), [[-.012, .012], [.016, .030], [.034, .032], [.040, .052], [.060, .056]], p => p[1] < .826 && p[0] < -1.80); });
// what you see between the bumper and the trunk when the lid is up
export const bootSill = () => surf((u, v) => { const z = lerp(-.47, .47, u), a = Math.abs(z), p = back(z, lerp(.796, .806, sstep(.30, .46, a))); return [p[0] + .004 + .13 * v, p[1] - .004 - .035 * v * v, z]; }, 40, 6, { dir: [0, 1, 0], thick: .003 });
// behind and below the engine: firewall top, inner aprons and undertray, all black, so the bay is closed off like the real one
export const bayWalls = () => { const O = symXZ([...X.hoodFront, ...X.hoodSide.slice(1), ...X.hoodRear.slice(1)]), rear = rim(topMap, O, [[.088, .056], [.092, .16], [.092, .34]], p => p[0] >= .665), tray = surf((u, v) => { const x = lerp(.62, 1.74, u), w = lerp(.50, .60, sstep(1.46, 1.60, x)); return [x, .145 + .035 * sstep(1.55, 1.74, x), lerp(-w, w, v)]; }, 24, 10, { dir: [0, 1, 0] }), wall = s => surf((u, v) => { const x = lerp(.66, 1.60, u), z = lerp(.505, .545, v); return [x, lerp(.15, .56, v), s * z]; }, 14, 6, { dir: [0, 0, -s] }); return join(rear, tray, wall(1), wall(-1)); };
export const hoodSeal = () => { const P = inset(resample(symXZ([...X.hoodFront, ...X.hoodSide.slice(1), ...X.hoodRear.slice(1)]), .03), .036); return sweep(P.map(([x, z]) => push(top(x, z), -.030)), circ(.0065, 8), { closed: true }); };
// the door itself: painted return edge, then a trimmed card with an armrest, a pocket and a grab handle
export function doorInside() {
  const O = doorUV(), edge = rim(capF.map, O, [[.004, .010], [.007, .046], [.012, .080]]), base = p => .080 + 0;
  const relief = (x, y) => { const arm = Math.exp(-(((y - (.605 + .055 * sstep(-.25, .32, x))) / .036) ** 2)) * sstep(.34, .16, x) * sstep(-.70, -.52, x), pock = sstep(.46, .42, y) * sstep(.30, .33, y) * sstep(.30, .26, x) * sstep(-.40, -.34, x), up = sstep(.70, .735, y); return .046 * arm + .020 * pock - .010 * up; };
  const at = q => { const s = capF.map(...q), n = nor(s), d = base(s) + relief(s[0], s[1]); return [s[0] - n[0] * d, s[1] - n[1] * d, s[2] - n[2] * d]; }, N = p => { const q = capF.inv(p), e = .004, a = V(at([q[0] - e, q[1]]), at([q[0] + e, q[1]])), b = V(at([q[0], q[1] - e]), at([q[0], q[1] + e])), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) * (n[2] > 0 ? -1 : 1); return n.map(v => v / l); };
  const card = panel({ map: (s, v) => at([s, v]), nor: N, out: inset(resample(O, .014), .012), h: .013, edge: false }), pt = (x, y, k = 0) => { const p = at(capF.inv(side(x, y))); return [p[0], p[1], p[2] - k]; };
  const ins = panel({ map: (s, v) => { const p = at([s, v]), n = N(p); return p.map((c, i) => c + n[i] * .003); }, nor: N, out: toF([[.24, .735], [-.60, .745], [-.66, .665], [-.52, .650], [.10, .690], [.27, .705]].map(p => side(...p))), h: .013, r: .0025, depth: .004 });
  const pull = sweep(curve([pt(.215, .715, .012), pt(.165, .685, .050), pt(.075, .655, .058), pt(-.010, .640, .030)], 8), t => circ(.0085 + .002 * Math.sin(t * PI), 12, .015), { up: [0, 1, 0] }), leverP = pt(.205, .755), lever = join(sweep(curve([[leverP[0] + .045, leverP[1] - .004, leverP[2] - .004], [leverP[0], leverP[1], leverP[2] - .016], [leverP[0] - .050, leverP[1] + .003, leverP[2] - .010]], 6), circ(.0055, 10, .010), { up: [0, 1, 0] }));
  const sp = pt(.225, .385), spk = lathe([[.070, .003], [.066, .006], [0, .009]], 44).rot(-PI / 2, 0, 0).at(sp[0], sp[1], sp[2] - .002), ring = torus(.0715, .0032, 48, 8).rot(PI / 2, 0, 0).at(sp[0], sp[1], sp[2] - .004), sw0 = pt(-.045, .662), sw = [0, 1].map(i => box(.030, .007, .020, .002).at(sw0[0] - i * .036, sw0[1] + .002, sw0[2] - .006));
  const st = tube(Array.from({ length: 26 }, (_, i) => pt(lerp(.27, -.66, i / 25), .698 + .012 * sstep(.2, -.6, lerp(.27, -.66, i / 25)), .0012)), .0011, { raw: true, n: 5 }), seal = sweep(belt(.385, -.750, 40).map(p => [p[0], p[1] + .001, p[2] - .008]), rpoly([[-.005, -.006], [.0035, -.008], [.0045, .004], [-.005, .007]], .002, 3), { up: [0, 1, 0] });
  const dots = join(...Array.from({ length: 60 }, (_, i) => { const r = .0085 * Math.sqrt(i + .5), a = i * 2.39996; return r < .060 ? cyl(.0022, .0012, 6, .0002).rot(-PI / 2, 0, 0).at(sp[0] + Math.cos(a) * r, sp[1] + Math.sin(a) * r, sp[2] - .0095) : null; }).filter(Boolean));
  return { paintin: edge, softdash: card, leather: ins, satin: [pull, lever, ring], black: [spk, ...sw], trim: dots, stitch: st, rubber: seal };
}
export const beltSeal = () => sweep(belt(-.768, -1.195, 24).map(p => [p[0], p[1] + .001, p[2] - .006]), rpoly([[-.005, -.006], [.0035, -.007], [.0045, .004], [-.005, .006]], .002, 3), { up: [0, 1, 0] });
export const cornerSlot = () => opening(X.slotUV, 3);
