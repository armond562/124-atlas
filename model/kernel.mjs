// Geometry kernel: splines, implicit-surface panels, sweeps and small solids. Runs in Node only; the site loads the baked result.
import * as THREE from 'three';
import Delaunator from 'delaunator';
export { THREE };
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const gauss = (x, s) => Math.exp(-(x * x) / (s * s));
export const smax = (a, b, k) => .5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k));
export const smin = (a, b, k) => -smax(-a, -b, k);
export const TAU = Math.PI * 2, PI = Math.PI;

// Natural cubic spline through [x, y] pairs (any order), linear outside its range
export function sp(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0]), n = p.length, X = p.map(q => q[0]), Y = p.map(q => q[1]);
  const m = new Float64Array(n), u = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) { const s = (X[i] - X[i - 1]) / (X[i + 1] - X[i - 1]), q = s * m[i - 1] + 2; m[i] = (s - 1) / q; u[i] = (6 * ((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]) - (Y[i] - Y[i - 1]) / (X[i] - X[i - 1])) / (X[i + 1] - X[i - 1]) - s * u[i - 1]) / q; }
  for (let i = n - 2; i >= 0; i--) m[i] = m[i] * m[i + 1] + u[i];
  const s0 = (Y[1] - Y[0]) / (X[1] - X[0]) - (X[1] - X[0]) * (m[1]) / 6, s1 = (Y[n - 1] - Y[n - 2]) / (X[n - 1] - X[n - 2]) + (X[n - 1] - X[n - 2]) * (m[n - 2]) / 6;
  return x => {
    if (x <= X[0]) return Y[0] + s0 * (x - X[0]); if (x >= X[n - 1]) return Y[n - 1] + s1 * (x - X[n - 1]);
    let i = 0; while (x > X[i + 1]) i++; const h = X[i + 1] - X[i], a = (X[i + 1] - x) / h, b = 1 - a;
    return a * Y[i] + b * Y[i + 1] + ((a * a * a - a) * m[i] + (b * b * b - b) * m[i + 1]) * h * h / 6;
  };
}
// Smooth curve through points of any dimension -> dense polyline
export function curve(pts, per = 10, closed = false, tension = .5) {
  const n = pts.length, out = [], g = i => closed ? pts[(i % n + n) % n] : pts[clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    const L = (p, q) => Math.max(1e-6, Math.sqrt(p.reduce((s, v, k) => s + (v - q[k]) ** 2, 0)) ** tension);
    const t0 = 0, t1 = t0 + L(a, b), t2 = t1 + L(b, c), t3 = t2 + L(c, d);
    for (let k = 0; k < per; k++) {
      const t = lerp(t1, t2, k / per);
      out.push(b.map((_, q) => {
        const A1 = ((t1 - t) * a[q] + (t - t0) * b[q]) / (t1 - t0), A2 = ((t2 - t) * b[q] + (t - t1) * c[q]) / (t2 - t1), A3 = ((t3 - t) * c[q] + (t - t2) * d[q]) / (t3 - t2);
        const B1 = ((t2 - t) * A1 + (t - t0) * A2) / (t2 - t0), B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1);
        return ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1);
      }));
    }
  }
  if (!closed) out.push(pts[n - 1].slice()); return out;
}
// Polygon with rounded corners: [x, y, r?]
export function rpoly(pts, r = .01, seg = 5) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[(i - 1 + n) % n], c = pts[i], q = pts[(i + 1) % n], rr = c[2] ?? r;
    if (rr <= 0) { out.push([c[0], c[1]]); continue; }
    let ax = p[0] - c[0], ay = p[1] - c[1], bx = q[0] - c[0], by = q[1] - c[1];
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by); ax /= la; ay /= la; bx /= lb; by /= lb;
    const ang = Math.acos(clamp(ax * bx + ay * by, -1, 1)), t = Math.min(rr / Math.tan(ang / 2), la * .49, lb * .49);
    for (let k = 0; k <= seg; k++) { const s = k / seg, u = 1 - s; out.push([u * u * (c[0] + ax * t) + 2 * u * s * c[0] + s * s * (c[0] + bx * t), u * u * (c[1] + ay * t) + 2 * u * s * c[1] + s * s * (c[1] + by * t)]); }
  }
  return out;
}
export const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
export const distPoly = (P, x, y, closed = true) => { let d = 1e9; for (let i = closed ? 0 : 1, j = closed ? P.length - 1 : 0; i < P.length; j = i++) { const ax = P[j][0], ay = P[j][1], ex = P[i][0] - ax, ey = P[i][1] - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1e-12)), dx = x - ax - ex * t, dy = y - ay - ey * t; d = Math.min(d, dx * dx + dy * dy); } return Math.sqrt(d); };
const area2 = P => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return a / 2; };

/* ---------- mesh container ---------- */
export class Mesh {
  constructor() { this.p = []; this.n = []; this.i = []; this.uv = null; }
  get count() { return this.p.length / 3; }
  v(x, y, z, a, b, c) { this.p.push(x, y, z); this.n.push(a, b, c); return this.p.length / 3 - 1; }
  t(a, b, c) { this.i.push(a, b, c); }
  add(m) { const o = this.count; for (const x of m.p) this.p.push(x); for (const x of m.n) this.n.push(x); for (const x of m.i) this.i.push(x + o); if (m.uv || this.uv) { this.uv ||= new Array(o * 2).fill(0); const u = m.uv || new Array(m.count * 2).fill(0); for (const x of u) this.uv.push(x); } return this; }
  static from(g) { // three BufferGeometry -> Mesh
    const m = new Mesh(), P = g.attributes.position, N = g.attributes.normal; if (!N) g.computeVertexNormals(); const M = g.attributes.normal;
    m.p = Array.from(P.array); m.n = Array.from(M.array); m.i = g.index ? Array.from(g.index.array) : Array.from({ length: P.count }, (_, k) => k); return m;
  }
  mat(M) { const q = new THREE.Vector3(), N = new THREE.Matrix3().getNormalMatrix(M), flip = M.determinant() < 0; for (let k = 0; k < this.p.length; k += 3) { q.set(this.p[k], this.p[k + 1], this.p[k + 2]).applyMatrix4(M); this.p[k] = q.x; this.p[k + 1] = q.y; this.p[k + 2] = q.z; q.set(this.n[k], this.n[k + 1], this.n[k + 2]).applyMatrix3(N).normalize(); this.n[k] = q.x; this.n[k + 1] = q.y; this.n[k + 2] = q.z; } if (flip) this.flip(); return this; }
  flip() { for (let k = 0; k < this.i.length; k += 3) { const t = this.i[k]; this.i[k] = this.i[k + 1]; this.i[k + 1] = t; } return this; }
  at(x = 0, y = 0, z = 0) { return this.mat(new THREE.Matrix4().makeTranslation(x, y, z)); }
  rot(x = 0, y = 0, z = 0, o = 'XYZ') { return this.mat(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, o))); }
  scale(x, y = x, z = x) { return this.mat(new THREE.Matrix4().makeScale(x, y, z)); }
  clone() { const m = new Mesh(); m.p = this.p.slice(); m.n = this.n.slice(); m.i = this.i.slice(); m.uv = this.uv && this.uv.slice(); return m; }
  mirror() { return this.clone().scale(1, 1, -1); }
  both() { return this.add(this.mirror()); }
  // point the local +y axis along b-a and move the origin to a
  along(a, b) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); return this.mat(new THREE.Matrix4().compose(new THREE.Vector3(...a), q, new THREE.Vector3(1, 1, 1))); }
}
export const join = (...m) => m.flat(9).filter(Boolean).reduce((a, b) => a.add(b), new Mesh());

/* ---------- implicit surface helpers ---------- */
export class Solid {
  constructor(F) { this.F = F; }
  grad(x, y, z, e = 6e-4) { const F = this.F, a = F(x + e, y, z) - F(x - e, y, z), b = F(x, y + e, z) - F(x, y - e, z), c = F(x, y, z + e) - F(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }
  // first sign change along o + d*t, t in [a, b]
  hit(o, d, a, b) {
    const f = t => this.F(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
    let fa = f(a), fb = f(b); if (fa > 0 || fb < 0) { let n = 40, ok = false; for (let k = 0; k < n; k++) { const t = lerp(a, b, (k + 1) / n), ft = f(t); if (fa <= 0 && ft > 0) { b = t; fb = ft; ok = true; break; } a = t; fa = ft; } if (!ok) { const t = fa > 0 ? a : b; return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; } }
    let s = 0; for (let k = 0; k < 40 && b - a > 1e-6; k++) { let t = (a * fb - b * fa) / (fb - fa); if (!(t > a && t < b)) t = (a + b) / 2; const ft = f(t); if (Math.abs(ft) < 2e-7) { a = b = t; break; } if (ft < 0) { a = t; fa = ft; if (s === -1) fb /= 2; s = -1; } else { b = t; fb = ft; if (s === 1) fa /= 2; s = 1; } }
    const t = (a + b) / 2; return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
  }
}
/* ---------- trimmed panels ---------- */
export function resample(P, h, closed = true, keep = 24) { // even spacing, corners sharper than `keep` degrees survive
  const n = P.length, cuts = []; const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  P = P.filter((p, i) => i === 0 || len(p, P[i - 1]) > 1e-7); if (closed && len(P[0], P.at(-1)) < 1e-7) P.pop(); const m = P.length;
  for (let i = 0; i < m; i++) { if (!closed && (i === 0 || i === m - 1)) { cuts.push(i); continue; } const a = P[(i - 1 + m) % m], b = P[i], c = P[(i + 1) % m]; const t = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))); if (t > keep * PI / 180) cuts.push(i); }
  if (!cuts.length) cuts.push(0); const out = [];
  const segs = closed ? cuts.length : cuts.length - 1;
  for (let k = 0; k < segs; k++) {
    const a = cuts[k], b = closed && k === cuts.length - 1 ? cuts[0] + m : cuts[k + 1], Q = []; for (let i = a; i <= b; i++) Q.push(P[i % m]);
    const L = [0]; for (let i = 1; i < Q.length; i++) L.push(L[i - 1] + len(Q[i], Q[i - 1])); const c = Math.max(1, Math.round(L.at(-1) / h)); let j = 0;
    for (let i = 0; i < c; i++) { const s = L.at(-1) * i / c; while (j < L.length - 2 && L[j + 1] < s) j++; const t = (s - L[j]) / (L[j + 1] - L[j] || 1); out.push(Q[j].map((v, q) => lerp(v, Q[j + 1][q], t))); }
  }
  if (!closed) out.push(P.at(-1).slice()); return out;
}
// inset a closed polygon by d (positive = shrink)
export function inset(P, d) { const n = P.length, s = area2(P) > 0 ? 1 : -1; return P.map((c, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n]; let ex = c[0] - a[0], ey = c[1] - a[1], fx = b[0] - c[0], fy = b[1] - c[1]; const la = Math.hypot(ex, ey) || 1, lb = Math.hypot(fx, fy) || 1; ex /= la; ey /= la; fx /= lb; fy /= lb; let nx = -(ey + fy), ny = ex + fx; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const k = Math.max(.35, nx * -ey + ny * ex); return [c[0] + nx * s * d / k, c[1] + ny * s * d / k]; }); }
// map(s, t) -> [x, y, z]; nor(p) -> unit normal. Outline and holes live in (s, t), metres-ish.
export function panel({ map, nor, out, holes = [], cuts = [], h = .014, gap = 0, r = .0016, depth = .012, edge = true, sign = 1, disp = null }) {
  const L0 = resample(gap ? inset(resample(out, h * .7), gap / 2 + r) : out, h * .8), H0 = holes.map(q => resample(gap ? inset(resample(q, h * .7), -(gap / 2 + r)) : q, h * .8));
  const nr = 1 + H0.length; H0.push(...cuts); const loops = [L0, ...H0], pts = [], m = new Mesh(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const l of loops) for (const p of l) pts.push(p); for (const p of L0) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const hy = h * .866; let row = 0; for (let y = y0; y <= y1; y += hy, row++) for (let x = x0 + (row & 1 ? h / 2 : 0); x <= x1; x += h) if (inPoly(L0, x, y) && !H0.some(q => inPoly(q, x, y)) && loops.every(l => distPoly(l, x, y) > h * .55)) pts.push([x, y]);
  const D = Delaunator.from(pts).triangles;
  for (const q of pts) { const p = map(q[0], q[1]), n = nor(p); m.v(...p, ...n); }
  for (let k = 0; k < D.length; k += 3) {
    const [a, b, c] = [D[k], D[k + 1], D[k + 2]], cx = (pts[a][0] + pts[b][0] + pts[c][0]) / 3, cy = (pts[a][1] + pts[b][1] + pts[c][1]) / 3;
    if (!inPoly(L0, cx, cy) || H0.some(q => inPoly(q, cx, cy))) continue;
    const P = m.p, ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const s = (uy * vz - uz * vy) * m.n[a * 3] + (uz * vx - ux * vz) * m.n[a * 3 + 1] + (ux * vy - uy * vx) * m.n[a * 3 + 2]; s > 0 ? m.t(a, b, c) : m.t(b, a, c);
  }
  if (edge) { let o = 0; for (const [li, l] of loops.entries()) { if (li < nr) roll(m, l.map((_, i) => o + i), r, depth, l === L0, cp => { }); o += l.length; } }
  return m;
}
// rounded flange along a closed loop of vertices already in the mesh
function roll(m, L, r, depth) {
  const n = L.length, P = m.p, N = m.n, rows = [L], q = (i, k) => [P[i * 3 + k]]; const E = [];
  // outward direction: away from triangles that use the edge
  const third = new Map(); for (let k = 0; k < m.i.length; k += 3) for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) { const A = m.i[k + a], B = m.i[k + b]; third.set(A < B ? A * 1e6 + B : B * 1e6 + A, m.i[k + c]); }
  for (let j = 0; j < n; j++) {
    const i = L[j], a = L[(j - 1 + n) % n], b = L[(j + 1) % n]; const tx = P[b * 3] - P[a * 3], ty = P[b * 3 + 1] - P[a * 3 + 1], tz = P[b * 3 + 2] - P[a * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
    let ex = ty * nz - tz * ny, ey = tz * nx - tx * nz, ez = tx * ny - ty * nx; const l = Math.hypot(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l;
    const w = third.get(i < b ? i * 1e6 + b : b * 1e6 + i); if (w !== undefined) { const d = (P[w * 3] - P[i * 3]) * ex + (P[w * 3 + 1] - P[i * 3 + 1]) * ey + (P[w * 3 + 2] - P[i * 3 + 2]) * ez; if (d > 0) { ex = -ex; ey = -ey; ez = -ez; } } E.push([ex, ey, ez]);
  }
  const st = [[.5, .134, .5], [.866, .5, .866], [1, 1, 1], [1, depth / r, 1]];
  for (const [o, d, k] of st) rows.push(L.map((i, j) => { const e = E[j], a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2], w = Math.sqrt(1 - k * k); let x = e[0] * k + a * w, y = e[1] * k + b * w, z = e[2] * k + c * w; return m.v(P[i * 3] + e[0] * r * o - a * r * d, P[i * 3 + 1] + e[1] * r * o - b * r * d, P[i * 3 + 2] + e[2] * r * o - c * r * d, x, y, z); }));
  for (let k = 0; k < rows.length - 1; k++) for (let j = 0; j < n; j++) { const a = rows[k][j], b = rows[k][(j + 1) % n], c = rows[k + 1][j], d = rows[k + 1][(j + 1) % n]; quad(m, a, b, d, c); }
}
export function quad(m, a, b, c, d) { // winding chosen from the stored normals
  const P = m.p, N = m.n, f = (i, j, k) => { const ux = P[j * 3] - P[i * 3], uy = P[j * 3 + 1] - P[i * 3 + 1], uz = P[j * 3 + 2] - P[i * 3 + 2], vx = P[k * 3] - P[i * 3], vy = P[k * 3 + 1] - P[i * 3 + 1], vz = P[k * 3 + 2] - P[i * 3 + 2]; const s = (uy * vz - uz * vy) * (N[i * 3] + N[j * 3] + N[k * 3]) + (uz * vx - ux * vz) * (N[i * 3 + 1] + N[j * 3 + 1] + N[k * 3 + 1]) + (ux * vy - uy * vx) * (N[i * 3 + 2] + N[j * 3 + 2] + N[k * 3 + 2]); s >= 0 ? m.t(i, j, k) : m.t(j, i, k); }; f(a, b, c); f(a, c, d);
}

/* ---------- sweeps and simple solids ---------- */
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
function frames(P, closed, up) {
  const n = P.length, T = P.map((_, i) => V3(P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]).sub(V3(P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)])).normalize()), N = [];
  let v = up ? V3(up) : Math.abs(T[0].y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < n; i++) { if (up) v = V3(up); v = v.clone().addScaledVector(T[i], -v.dot(T[i])).normalize(); N.push(v); }
  return { T, N, B: T.map((t, i) => t.clone().cross(N[i])) };
}
// sweep a 2D section ([a, b] along N and B) down a 3D polyline. sec may be a function of t in 0..1
export function sweep(P, sec, { closed = false, up = null, cap = true, smooth = true, round = true } = {}) {
  const { N, B } = frames(P, closed, up), n = P.length, m = new Mesh(), get = typeof sec === 'function' ? sec : () => sec, S0 = get(0), k = S0.length;
  const rows = P.map((p, i) => { const S = get(n > 1 ? i / (n - 1) : 0), s = area2(S) > 0 ? 1 : -1; return S.map((q, j) => { const a = S[(j - 1 + k) % k], b = S[(j + 1) % k]; let nx = (b[1] - a[1]) * s, ny = -(b[0] - a[0]) * s; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; return m.v(p[0] + N[i].x * q[0] + B[i].x * q[1], p[1] + N[i].y * q[0] + B[i].y * q[1], p[2] + N[i].z * q[0] + B[i].z * q[1], N[i].x * nx + B[i].x * ny, N[i].y * nx + B[i].y * ny, N[i].z * nx + B[i].z * ny); }); });
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < k; j++) quad(m, rows[i][j], rows[i][(j + 1) % k], rows[(i + 1) % n][(j + 1) % k], rows[(i + 1) % n][j]);
  if (cap && !closed) for (const e of [0, n - 1]) { const S = get(e ? 1 : 0), p = P[e], t = V3(P[e ? n - 1 : 1]).sub(V3(P[e ? n - 2 : 0])).normalize().multiplyScalar(e ? 1 : -1), tri = THREE.ShapeUtils.triangulateShape(S.map(q => new THREE.Vector2(...q)), []), b = m.count; for (const q of S) m.v(p[0] + N[e].x * q[0] + B[e].x * q[1], p[1] + N[e].y * q[0] + B[e].y * q[1], p[2] + N[e].z * q[0] + B[e].z * q[1], t.x, t.y, t.z); for (const [x, y, z] of tri) { const g = [x + b, y + b, z + b]; triN(m, ...g); } }
  return m;
}
function triN(m, i, j, k) { const P = m.p, N = m.n, ux = P[j * 3] - P[i * 3], uy = P[j * 3 + 1] - P[i * 3 + 1], uz = P[j * 3 + 2] - P[i * 3 + 2], vx = P[k * 3] - P[i * 3], vy = P[k * 3 + 1] - P[i * 3 + 1], vz = P[k * 3 + 2] - P[i * 3 + 2]; (uy * vz - uz * vy) * N[i * 3] + (uz * vx - ux * vz) * N[i * 3 + 1] + (ux * vy - uy * vx) * N[i * 3 + 2] >= 0 ? m.t(i, j, k) : m.t(j, i, k); }
export const circ = (r, n = 14, r2 = r) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r2]);
export const tube = (P, r, o = {}) => sweep(o.raw ? P : curve(P, o.per ?? 8, o.closed), typeof r === 'function' ? t => circ(r(t), o.n ?? 12) : circ(r, o.n ?? 12), { closed: o.closed, cap: o.cap ?? true });
export const wire = (P, r, n = 6) => sweep(P, circ(r, n), { cap: false });
// lathe around +y: profile [radius, y]; corners sharper than `crease` degrees get split normals
export function lathe(prof, seg = 40, { a0 = 0, a1 = TAU, crease = 28 } = {}) {
  const n = prof.length, m = new Mesh(), full = Math.abs(a1 - a0 - TAU) < 1e-6; const seN = []; for (let i = 0; i < n - 1; i++) { const dx = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dx, dy) || 1; seN.push([dy / l, -dx / l]); }
  const avg = (a, b) => { const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }, cs = Math.cos(crease * PI / 180);
  for (let i = 0; i < n - 1; i++) {
    const s = seN[i]; const na = i > 0 && s[0] * seN[i - 1][0] + s[1] * seN[i - 1][1] > cs ? avg(s, seN[i - 1]) : s, nb = i < n - 2 && s[0] * seN[i + 1][0] + s[1] * seN[i + 1][1] > cs ? avg(s, seN[i + 1]) : s, b = m.count;
    for (let k = 0; k <= seg; k++) { const a = lerp(a0, a1, k / seg), c = Math.cos(a), z = Math.sin(a); m.v(prof[i][0] * c, prof[i][1], prof[i][0] * z, na[0] * c, na[1], na[0] * z); m.v(prof[i + 1][0] * c, prof[i + 1][1], prof[i + 1][0] * z, nb[0] * c, nb[1], nb[0] * z); }
    for (let k = 0; k < seg; k++) quad(m, b + k * 2, b + k * 2 + 1, b + k * 2 + 3, b + k * 2 + 2);
  }
  return m;
}
export const cyl = (r, h, seg = 28, bev = Math.min(r, h) * .08, r0 = 0) => lathe(r0 ? [[r0, 0], [r - bev, 0], [r, bev], [r, h - bev], [r - bev, h], [r0, h], [r0, 0]] : [[0, 0], [r - bev, 0], [r, bev], [r, h - bev], [r - bev, h], [0, h]], seg); // stands on y = 0
export const rod = (a, b, r, seg = 14) => cyl(r, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), seg, r * .12).along(a, b);
export const ball = (r, w = 18, h = 12) => Mesh.from(new THREE.SphereGeometry(r, w, h));
export const torus = (R, r, a = 40, b = 12) => Mesh.from(new THREE.TorusGeometry(R, r, b, a)).rot(PI / 2);
// extrude a 2D outline (x, y) along z from 0 to d, with bevel
export function extrude(P, d, { holes = [], bev = 0, seg = 2, crv = 6 } = {}) {
  const sh = new THREE.Shape(P.map(q => new THREE.Vector2(q[0], q[1]))); for (const h of holes) sh.holes.push(new THREE.Path(h.map(q => new THREE.Vector2(q[0], q[1]))));
  let g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: seg, curveSegments: crv }); g.translate(0, 0, bev); return weld(Mesh.from(g), 32);
}
export const box = (x, y, z, b = Math.min(x, y, z) * .12, seg = 2) => { // rounded box centred on the origin
  b = Math.min(b, x / 2 - 1e-5, y / 2 - 1e-5, z / 2 - 1e-5); const g = new THREE.BoxGeometry(x, y, z, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1), P = g.attributes.position, N = g.attributes.normal, h = [x / 2, y / 2, z / 2], s = seg * 2 + 1;
  for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)], q = [], c = []; for (let k = 0; k < 3; k++) { const idx = Math.round((v[k] / (h[k] * 2) + .5) * s), side = idx <= seg ? -1 : 1, e = side < 0 ? seg - idx : idx - seg - 1, a = e / seg * PI / 4; c[k] = side * (h[k] - b); q[k] = side * Math.tan(a) * 1; } const mx = Math.max(...q.map(Math.abs)); let d = q.map(t => t); const l = Math.hypot(...d) || 1; if (mx < 1e-6) { d = [N.getX(i), N.getY(i), N.getZ(i)]; } else { const nn = [N.getX(i), N.getY(i), N.getZ(i)], k = nn.findIndex(t => Math.abs(t) > .5); d = q.map((t, j) => j === k ? Math.sign(nn[k]) : t); const L = Math.hypot(...d); d = d.map(t => t / L); } P.setXYZ(i, ...c.map((t, k) => t + d[k] * b)); N.setXYZ(i, ...d); }
  return Mesh.from(g);
};
// recompute normals with a crease angle, welding coincident vertices
export function weld(m, crease = 35, eps = 1e-5) {
  const P = m.p, I = m.i, key = new Map(), id = new Int32Array(m.count); let c = 0; for (let i = 0; i < m.count; i++) { const k = Math.round(P[i * 3] / eps) + ',' + Math.round(P[i * 3 + 1] / eps) + ',' + Math.round(P[i * 3 + 2] / eps); if (!key.has(k)) key.set(k, c++); id[i] = key.get(k); }
  const F = [], at = Array.from({ length: c }, () => []); for (let t = 0; t < I.length; t += 3) { const [a, b, d] = [I[t], I[t + 1], I[t + 2]]; const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[d * 3] - P[a * 3], vy = P[d * 3 + 1] - P[a * 3 + 1], vz = P[d * 3 + 2] - P[a * 3 + 2]; const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n); F.push([n[0], n[1], n[2], l]); if (l < 1e-14) continue; for (const q of new Set([id[a], id[b], id[d]])) at[q].push(F.length - 1); }
  const o = new Mesh(), cs = Math.cos(crease * PI / 180), seen = new Map();
  for (let t = 0; t < I.length; t += 3) { const f = F[t / 3]; if (f[3] < 1e-14) continue; const r = []; for (let k = 0; k < 3; k++) { const v = I[t + k]; let x = 0, y = 0, z = 0; for (const g of at[id[v]]) { const G = F[g]; if ((G[0] * f[0] + G[1] * f[1] + G[2] * f[2]) / (G[3] * f[3]) > cs) { x += G[0]; y += G[1]; z += G[2]; } } const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const kk = id[v] + '|' + Math.round(x * 200) + ',' + Math.round(y * 200) + ',' + Math.round(z * 200); if (!seen.has(kk)) seen.set(kk, o.v(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], x, y, z)); r.push(seen.get(kk)); } if (r[0] !== r[1] && r[1] !== r[2] && r[0] !== r[2]) o.t(...r); }
  return o;
}
// grid surface: f(u, v) -> [x, y, z], normals from finite differences; optional thickness makes it a shell
export function surf(f, nu, nv, { flip = false, closeU = false, closeV = false, thick = 0, dir = null } = {}) {
  const m = new Mesh(), e = 1e-3, W = nv + 1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = f(u, v), w = (t, c) => c ? (t + 1) % 1 : clamp(t); const a = f(w(u + e, closeU), v), b = f(w(u - e, closeU), v), c = f(u, w(v + e, closeV)), d = f(u, w(v - e, closeV)); let n = V3(a).sub(V3(b)).cross(V3(c).sub(V3(d))); if (n.lengthSq() < 1e-18) n.set(0, 1, 0); n.normalize(); if (flip) n.negate(); m.v(...p, n.x, n.y, n.z); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) quad(m, i * W + j, i * W + j + 1, (i + 1) * W + j + 1, (i + 1) * W + j);
  if (closeU || closeV) { // closed skins always face outward
    const c = [0, 0, 0]; for (let k = 0; k < m.p.length; k++) c[k % 3] += m.p[k] / m.count; let s = 0; for (let k = 0; k < m.count; k++) s += (m.p[k * 3] - c[0]) * m.n[k * 3] + (m.p[k * 3 + 1] - c[1]) * m.n[k * 3 + 1] + (m.p[k * 3 + 2] - c[2]) * m.n[k * 3 + 2]; if (s < 0) { m.n = m.n.map(x => -x); m.flip(); } }
  else if (dir) { let s = 0; for (let k = 0; k < m.count; k++) s += m.n[k * 3] * dir[0] + m.n[k * 3 + 1] * dir[1] + m.n[k * 3 + 2] * dir[2]; if (s < 0) { m.n = m.n.map(x => -x); m.flip(); } }
  if (thick) { const c = m.count, o = m.i.length; for (let k = 0; k < c; k++) m.v(m.p[k * 3] - m.n[k * 3] * thick, m.p[k * 3 + 1] - m.n[k * 3 + 1] * thick, m.p[k * 3 + 2] - m.n[k * 3 + 2] * thick, -m.n[k * 3], -m.n[k * 3 + 1], -m.n[k * 3 + 2]); for (let k = 0; k < o; k += 3) m.t(m.i[k + 1] + c, m.i[k] + c, m.i[k + 2] + c);
    const rim = [], R = (i, j) => i * W + j; if (!closeV) for (let i = 0; i < nu; i++) rim.push([R(i, 0), R(i + 1, 0)], [R(i + 1, nv), R(i, nv)]); if (!closeU) for (let j = 0; j < nv; j++) rim.push([R(0, j + 1), R(0, j)], [R(nu, j), R(nu, j + 1)]);
    for (const [a, b] of rim) { const A = V3(m.p.slice(a * 3, a * 3 + 3)), B = V3(m.p.slice(b * 3, b * 3 + 3)), n = V3(m.n.slice(a * 3, a * 3 + 3)), t = B.clone().sub(A).normalize(), q = t.cross(n).normalize(); const mid = V3(f(.5, .5)); if (q.dot(A.clone().sub(mid)) < 0) q.negate(); const v = [a, b, b + c, a + c].map(k => m.v(m.p[k * 3], m.p[k * 3 + 1], m.p[k * 3 + 2], q.x, q.y, q.z)); quad(m, ...v); } }
  return m;
}
