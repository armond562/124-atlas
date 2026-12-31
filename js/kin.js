// Pure mechanics: crank train, MultiAir valve lift, gear train, suspension and roof. No drawing here.
import * as THREE from 'three';
export const RAD = Math.PI / 180, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mod = (a, n) => ((a % n) + n) % n;
/* ---------- crank train ---------- */
export const FIRE = [0, 540, 180, 360]; // crank angle at which cylinders 1..4 fire: order 1-3-4-2
export const pistonY = (deg, R = .042, L = .129) => { const a = deg * RAD; return R * Math.cos(a) + Math.sqrt(L * L - (R * Math.sin(a)) ** 2); }; // above the crank axis
/* ---------- valves, degrees after that cylinder's firing dead centre ---------- */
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
export class Roof {
  constructor(T) { this.T = T; const L = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), A = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]); this.r = { R: L(T.C, T.B), aR: A(T.C, T.B), M: L(T.B, T.A), aM: A(T.B, T.A), F: L(T.A, T.H), aF: A(T.A, T.H) }; }
  // t = 0 latched, 1 folded
  pose(t) { const { T, r } = this, k = sm(.06, 1, t), up = sm(0, .16, t) * (1 - sm(.16, .5, t)) * .05; const aR = lerp(r.aR, 2 * RAD, sm(.10, .98, t)), B = [T.C[0] + Math.cos(aR) * r.R, T.C[1] - .010 * k + Math.sin(aR) * r.R - .045 * sm(.6, 1, t)]; const aM = lerp(r.aM, 168.5 * RAD, sm(.08, .97, t)), A = [B[0] + Math.cos(aM) * r.M, B[1] + Math.sin(aM) * r.M]; const aF = r.aF + up * 1.1 + .42 * Math.sin(Math.PI * sm(.15, .95, t)) - (r.aF - .9 * RAD) * sm(.7, 1, t); return { C: T.C, B, A, aR, aM, aF, dR: aR - r.aR, dM: aM - r.aM, dF: aF - r.aF, H: [A[0] + Math.cos(aF) * r.F, A[1] + Math.sin(aF) * r.F] }; }
}
