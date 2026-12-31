// Pure mechanics: crank train, MultiAir valve lift, gear train, suspension and roof. No drawing here.
import * as THREE from 'three';
export const RAD = Math.PI / 180, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mod = (a, n) => ((a % n) + n) % n;
/* ---------- crank train ---------- */
export const FIRE = [0, 540, 180, 360]; // crank angle at which cylinders 1..4 fire: order 1-3-4-2
export const pistonY = (deg, R = .042, L = .129) => { const a = deg * RAD; return R * Math.cos(a) + Math.sqrt(L * L - (R * Math.sin(a)) ** 2); }; // above the crank axis
/* ---------- valves, degrees after that cylinder's firing dead center ---------- */
export const EX = { c: 250, h: 125, L: .0085 }, IN = { c: 470, h: 140, L: .0080 };
const bump = (p, o) => { const d = Math.abs(p - o.c); return d < o.h ? Math.cos(d / o.h * Math.PI / 2) ** 2 : 0; };
export const exLift = p => EX.L * bump(mod(p, 720), EX), pump = p => bump(mod(p, 720), IN); // pump: 0..1, what the cam asks for
// windows: solenoid closed (oil trapped) between these angles; outside them the oil escapes and the spring shuts the valve
export const MODES = {
  full: { n: 'Full lift', w: [[320, 620]], when: 'Full power, high rpm', t: 'The solenoid stays shut for the whole stroke. The trapped oil acts like a steel rod, so the valve copies the cam.' },
  early: { n: 'Early closing', w: [[320, 505]], when: 'Hard pull from low rpm', t: 'The solenoid opens before the cam has finished. The valve drops shut early, so no charge gets pushed back out as the piston starts up.' },
  partial: { n: 'Partial load', w: [[320, 420]], when: 'Cruising', t: 'The solenoid opens much sooner. The valve makes a small, short lift and lets in only the air the engine needs, with little throttling.' },
  late: { n: 'Late opening', w: [[415, 620]], when: 'Idle and warm-up', t: 'The solenoid shuts after the cam has already started moving. The valve opens late and only a little, so air rushes in fast and mixes well.' },
  multi: { n: 'Multilift', w: [[320, 392], [440, 620]], when: 'Very low load, in town', t: 'Two lifts in one stroke: a small early one, then a second late one. The extra swirl helps a very thin charge burn.' }
};
export function intakeCurve(windows, rpm = 2500, out = new Float32Array(721)) { // integrate the hydraulic link through one cycle
  let y = 0, ref = 0; const fall = .0135 * Math.pow(2500 / Math.max(rpm, 800), .55); // lift lost per degree once the oil is released
  for (let d = 0; d <= 720; d++) { const p = pump(d), shut = windows.some(([a, b]) => d >= a && d < b); if (shut) { const dp = p - pump(d - 1); y = Math.max(0, y + dp); } else { const brake = y < .16 ? .25 + y * 4.6 : 1; y = Math.max(0, y - fall * brake); } out[d] = y * IN.L; }
  return out;
}
export const airTrapped = c => { let a = 0, f = 0; const full = c; let last = 0; for (let d = 340; d < 700; d++) { const s = Math.sin((d - 360) * RAD), v = c[d]; if (v > .0002) { a += Math.max(-1, Math.min(1, s)) * Math.min(1, v / .0036); last = d; } } return clamp(a / 118, 0, 1); };
export const volume = deg => { const r = .042, s = .171 - pistonY(deg); return (Math.PI * .036 * .036 * s + 342e-6 / 8.8) * 1e6; }; // cc
/* ---------- pressure in one cylinder (bar), simple but shaped right ---------- */
export function pressure(p, load, boost) { p = mod(p, 720); const pi = lerp(.35, 1 + boost, load), g = 1.32, V = volume(p), Vb = volume(540), Vc = volume(0); if (p >= 360 && p < 540) return pi; if (p >= 540) return pi * Math.pow(Vb / V, g); const pc = pi * Math.pow(Vb / Vc, g), pk = pc * (1.6 + 1.5 * load); if (p < 14) return lerp(pc, pk, sm(-4, 14, p)); if (p < 180) return Math.max(1.05, pk * Math.pow(volume(14) / V, 1.28)); return lerp(Math.max(1.1, pk * Math.pow(volume(14) / volume(180), 1.28)), 1.1 + boost * .6, sm(150, 230, p)); }
/* ---------- published torque, shaped between the two published points ---------- */
const interp = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 0; i < T.length - 1; i++) if (x <= T[i + 1][0]) { const t = (x - T[i][0]) / (T[i + 1][0] - T[i][0]); return lerp(T[i][1], T[i + 1][1], t); } return T.at(-1)[1]; };
const TS = [[800, 78], [1200, 104], [1600, 138], [2000, 168], [2500, 184], [3200, 184], [4000, 181], [4500, 174], [5000, 166], [5500, 156.6], [6000, 139], [6250, 128], [6600, 60], [6800, 0]], TN = TS.map(([r, t]) => [r, r < 3200 ? Math.min(t, interp([[800, 78], [1600, 128], [2500, 168], [3200, 184]], r)) : t]);
export const torque = (rpm, sport = true) => interp(sport ? TS : TN, rpm), hp = (rpm, sport = true) => torque(rpm, sport) * rpm / 5252;
export const boostAt = (rpm, load) => 1.35 * load * sm(1100, 2500, rpm) * (1 - .22 * sm(4500, 6500, rpm)); // bar above atmosphere, estimate below FCA's 22 psi peak
/* ---------- gears ---------- */
export const RATIO = { R: 3.863, 1: 4.363, 2: 2.348, 3: 1.647, 4: 1.262, 5: 1, 6: .844 }, FINAL = 3.454, ROLL = 1609.344 / 856 / (2 * Math.PI); // rolling radius from 856 revs per mile
export const mphAt = (rpm, g) => rpm / RATIO[g] / FINAL * 60 / 856;
export const rpmAt = (mph, g) => mph * 856 / 60 * RATIO[g] * FINAL;
/* ---------- upright solver: six length constraints, Newton's method ---------- */
const V = a => new THREE.Vector3(a[0], a[1], a[2]);
export class Upright {
  constructor(hub, links) { this.h = V(hub); this.links = links.map(([a, b]) => ({ a: V(a), b: V(b).sub(V(hub)), L: V(a).distanceTo(V(b)) })); this.x = [0, 0, 0, 0, 0, 0]; }
  pose(x) { const w = new THREE.Vector3(x[3], x[4], x[5]), t = w.length(); return { p: this.h.clone().add(new THREE.Vector3(x[0], x[1], x[2])), q: t > 1e-9 ? new THREE.Quaternion().setFromAxisAngle(w.divideScalar(t), t) : new THREE.Quaternion() }; }
  solve(travel, rack = 0, ri = -1) {
    const f = x => { const { p, q } = this.pose(x), r = this.links.map((l, i) => { const a = i === ri ? l.a.clone().add(new THREE.Vector3(0, 0, rack)) : l.a; return a.distanceTo(l.b.clone().applyQuaternion(q).add(p)) - l.L; }); r.push(x[1] - travel); return r; };
    let x = this.x.slice(); for (let it = 0; it < 7; it++) { const r = f(x); if (Math.hypot(...r) < 1e-7) break; const J = []; for (let j = 0; j < 6; j++) { const y = x.slice(); y[j] += 1e-5; const s = f(y); J.push(s.map((v, i) => (v - r[i]) / 1e-5)); } const A = r.map((v, i) => [...J.map(c => c[i]), -v]); for (let i = 0; i < 6; i++) { let k = i; for (let j = i + 1; j < 6; j++) if (Math.abs(A[j][i]) > Math.abs(A[k][i])) k = j;[A[i], A[k]] = [A[k], A[i]]; if (Math.abs(A[i][i]) < 1e-9) return this.pose(this.x); for (let j = 0; j < 6; j++) if (j !== i) { const m = A[j][i] / A[i][i]; for (let c = i; c < 7; c++) A[j][c] -= m * A[i][c]; } } const d = A.map((q, i) => q[6] / q[i]); x = x.map((v, i) => v + clamp(d[i], -.15, .15)); }
    if (x.some(v => !Number.isFinite(v))) x = [0, travel, 0, 0, 0, 0]; this.x = x; const o = this.pose(x), ax = new THREE.Vector3(0, 0, 1).applyQuaternion(o.q); o.camber = Math.asin(clamp(ax.y, -1, 1)) / RAD * -1; o.toe = Math.atan2(ax.x, ax.z) / RAD; return o;
  }
  point(o, i) { return this.links[i].b.clone().applyQuaternion(o.q).add(o.p); }
}
export const aim = (a, b, hint) => { const y = b.clone().sub(a).normalize(), x = hint.clone().addScaledVector(y, -hint.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
/* ---------- soft top: three stiff sections that fold in a Z ---------- */
// Folding roof. Three sections between four points: C (fixed at the trunk edge), B, A and H (the header).
// B rises over the roll hoops and drops behind them; the middle section flips over; the front section lands on top.
//            t    B.x    B.y    middle  front   length of middle, front
const FOLD = [[0, -.875, 1.158, null, null, 1, 1], [.10, -.892, 1.174, 17, 6, 1, 1], [.28, -.955, 1.196, 47, 11, 1, 1], [.48, -1.000, 1.120, 86, 7, 1, 1], [.68, -.985, .995, 134, 20, 1, .95], [.84, -.955, .915, 163, 30, .92, .80], [1, -.945, .888, 176, 5, .86, .74]];
export class Roof {
  constructor(T) { this.T = T; const L = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), A = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]); this.r = { R: L(T.C, T.B), aR: A(T.C, T.B), M: L(T.B, T.A), aM: A(T.B, T.A), F: L(T.A, T.H), aF: A(T.A, T.H) }; this.K = FOLD.map(k => [k[0], k[1], k[2], k[3] === null ? this.r.aM : k[3] * RAD, k[4] === null ? this.r.aF : k[4] * RAD, k[5], k[6]]); }
  key(t, c) { const K = this.K, n = K.length - 1; let i = 0; while (i < n - 1 && t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = clamp((t - K[i][0]) / h), m = j => j <= 0 || j >= n ? 0 : (K[j + 1][c] - K[j - 1][c]) / (K[j + 1][0] - K[j - 1][0]), a = K[i][c], b = K[i + 1][c], u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * m(i) + (3 * u2 - 2 * u3) * b + (u3 - u2) * h * m(i + 1); }
  // t = 0 latched, 1 folded
  pose(t) { const { T, r } = this, B = [this.key(t, 1), this.key(t, 2)], aM = this.key(t, 3), aF = this.key(t, 4), sM = this.key(t, 5), sF = this.key(t, 6), A = [B[0] + Math.cos(aM) * r.M * sM, B[1] + Math.sin(aM) * r.M * sM], aR = Math.atan2(B[1] - T.C[1], B[0] - T.C[0]), sR = Math.hypot(B[1] - T.C[1], B[0] - T.C[0]) / r.R; return { C: T.C, B, A, aR, aM, aF, sR, sM, sF, dR: aR - r.aR, dM: aM - r.aM, dF: aF - r.aF, H: [A[0] + Math.cos(aF) * r.F * sF, A[1] + Math.sin(aF) * r.F * sF] }; }
  // how much each point of the cloth belongs to the front, middle and rear sections, and to the edge sewn to the body
  weights(P) { const T = this.T, n = P.length / 3, W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], f = sm(T.A[0] - .035, T.A[0] + .035, x), r = 1 - sm(T.B[0] - .03, T.B[0] + .05, x), fix = (1 - sm(.905, 1.03, y)) * r; W[i * 4] = f; W[i * 4 + 1] = Math.max(0, 1 - f - r); W[i * 4 + 2] = r - fix; W[i * 4 + 3] = fix; } return W; }
  skin(t, P, N, W, p, q) {
    const T = this.T, r = this.r, o = this.pose(t), M = (rest, now, L, d, su, sv) => ({ ca: Math.cos(L), sa: Math.sin(L), c: Math.cos(L + d), s: Math.sin(L + d), dc: Math.cos(d), ds: Math.sin(d), rx: rest[0], ry: rest[1], x: now[0], y: now[1], su, sv }), k1 = lerp(1, .30, sm(.45, 1, t)), B = [M(T.A, o.A, r.aF, o.dF, o.sF, lerp(1, .42, sm(.6, 1, t))), M(T.B, o.B, r.aM, o.dM, o.sM, k1), M(T.C, o.C, r.aR, o.dR, o.sR, k1), M(T.C, [T.C[0], T.C[1] - .05 * sm(.35, 1, t)], 0, 0, 1, 1)];
    for (let i = 0, n = P.length / 3; i < n; i++) { let x = 0, y = 0, nx = 0, ny = 0; for (let k = 0; k < 4; k++) { const w = W[i * 4 + k]; if (!w) continue; const b = B[k], dx = P[i * 3] - b.rx, dy = P[i * 3 + 1] - b.ry, u = (dx * b.ca + dy * b.sa) * b.su, v = (-dx * b.sa + dy * b.ca) * b.sv; x += w * (u * b.c - v * b.s + b.x); y += w * (u * b.s + v * b.c + b.y); nx += w * (N[i * 3] * b.dc - N[i * 3 + 1] * b.ds); ny += w * (N[i * 3] * b.ds + N[i * 3 + 1] * b.dc); } p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = P[i * 3 + 2]; q[i * 3] = nx; q[i * 3 + 1] = ny; q[i * 3 + 2] = N[i * 3 + 2]; } return o; }
}

