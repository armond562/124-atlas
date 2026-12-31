// Packs the averaged wind fields for the page, and picks the spots on the body where yarn tufts are taped on
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { reader } from '../test/clip.mjs';
import { side, top, back, front, nor } from './shape.mjs';
import { WS, sheet } from './body.mjs';
import { topPt } from './cabin.mjs';
const I0 = 20, I1 = 176, J1 = 42, K0 = 15, K1 = 79; // the part of the grid worth sending
// the car's outline from straight ahead, filled in on a 4 mm grid
function frontal() { const R = reader(gunzipSync(readFileSync(new URL('../assets/car.bin.gz', import.meta.url)))), h = .004, W = 520, H = 330, G = new Uint8Array(W * H); for (const name in R.node) { if (/^(antenna|topstow|link|mirror)/.test(name)) continue; for (const [P, , I] of R.list(name, false)) for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], z0 = P[a + 2], y0 = P[a + 1], uz = P[b + 2] - z0, uy = P[b + 1] - y0, vz = P[c + 2] - z0, vy = P[c + 1] - y0, n = Math.max(1, Math.ceil(Math.max(Math.hypot(uz, uy), Math.hypot(vz, vy)) / (h * .6))); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const x = Math.floor((z0 + (uz * i + vz * j) / n) / h) + W / 2, y = Math.floor((y0 + (uy * i + vy * j) / n) / h); if (x >= 0 && x < W && y >= 0 && y < H) G[y * W + x] = 1; } } } return G.reduce((s, v) => s + v, 0) * h * h; }
export default function pack(dir, { DX, X0, NX, NY, Z0, NZ, id }) {
  const N = NX * NY * NZ, nx = I1 - I0, nz = K1 - K0, head = { dx: DX, x0: X0 + (I0 + .5) * DX, y0: .5 * DX, z0: Z0 + (K0 + .5) * DX, nx, ny: J1, sv: 1 / 80, sp: 1 / 45, st: 1 / 200, cases: [] }, chunks = [], area = frontal(); let at = 0;
  for (const roof of ['up', 'down']) for (const yaw of [0, 12]) {
    const b = readFileSync(new URL(`wind-${roof}-${yaw}.bin`, dir)), S = new Uint8Array(b.buffer.slice(b.byteOffset, b.byteOffset + N)), F = [0, 1, 2, 3, 4].map(c => new Float32Array(b.buffer.slice(b.byteOffset + N + c * N * 4, b.byteOffset + N + (c + 1) * N * 4)));
    if (!yaw) for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) for (let k = 0; k < NZ / 2; k++) { const p = id(i, j, k), q = id(i, j, NZ - 1 - k), m = S[p] + S[q]; for (let c = 0; c < 5; c++) { const s = c === 2 ? -1 : 1, v = m === 0 ? (F[c][p] + s * F[c][q]) / 2 : S[p] ? s * F[c][q] : F[c][p]; F[c][p] = v; F[c][q] = s * v; } if (m === 1) S[p] = S[q] = 0; } // straight ahead, left and right are the same
    // pressure and unsteadiness bleed a few cells into the body, so the surface can be colored without holes
    const solid = S.slice(), nb = [id(1, 0, 0), -id(1, 0, 0), id(0, 1, 0), -id(0, 1, 0), 1, -1]; for (let pass = 0; pass < 4; pass++) { const fill = []; for (let i = 1; i < NX - 1; i++) for (let j = 0; j < NY - 1; j++) for (let k = 1; k < NZ - 1; k++) { const q = id(i, j, k); if (!solid[q]) continue; let n = 0, a = 0, t = 0; for (const o of nb) { const r = q + o; if (r >= 0 && !solid[r] && !(j === 0 && o === nb[3])) { n++; a += F[3][r]; t += F[4][r]; } } if (n) fill.push([q, a / n, t / n]); } for (const [q, a, t] of fill) { F[3][q] = a; F[4][q] = t; solid[q] = 0; } }
    // the skin of the grid is a staircase, which prints bands onto the pressure picture: average each spot with its neighbors, a little for speed and more for pressure
    for (const [c, times] of [[0, 1], [1, 1], [2, 1], [3, 5], [4, 2]]) for (let n = 0; n < times; n++) { const a = F[c], o = a.slice(); for (let i = 1; i < NX - 1; i++) for (let j = 0; j < NY - 1; j++) for (let k = 1; k < NZ - 1; k++) { const q = id(i, j, k); if (c < 3 ? S[q] : solid[q]) continue; let s = a[q] * 2, w = 2; for (const d of nb) { if (j === 0 && d === nb[3]) continue; const r = q + d; if (c < 3 ? S[r] : solid[r]) continue; s += a[r]; w++; } o[q] = s / w; } F[c] = o; }
    const z1 = yaw ? nz : nz / 2, n = nx * J1 * z1, sc = [head.sv, head.sv, head.sv, head.sp, head.st], ks = yaw ? K0 : NZ / 2; const rec = { roof, yaw, nz: z1, z0: Z0 + (ks + .5) * DX, at };
    for (let c = 0; c < 5; c++) { const o = Buffer.alloc(n); let p = 0; for (let i = I0; i < I1; i++) for (let j = 0; j < J1; j++) { let last = 0; for (let k = 0; k < z1; k++) { const q = Math.round(F[c][id(i, j, ks + k)] / sc[c]), v = c === 4 ? Math.max(0, Math.min(255, q)) : Math.max(-127, Math.min(127, q)); o[p++] = (v - last) & 255; last = v; } } chunks.push(o); at += n; }
    head.cases.push(rec);
  }
  // tufts: [x, y, z, nx, ny, nz, roof], roof 0 always there, 1 only with the roof up
  const T = [], put = (p, n, r = 0) => { if (p) T.push([...p.map(v => +v.toFixed(4)), ...n.map(v => +v.toFixed(3)), r]); }, num = (f, a, b) => { const e = .004, A = f(a - e, b), B = f(a + e, b), C = f(a, b - e), D = f(a, b + e), u = B.map((v, i) => v - A[i]), w = D.map((v, i) => v - C[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return n.map(v => v / l); }, both = (p, n, r) => { put(p, n, r); if (Math.abs(p[2]) > .02) put([p[0], p[1], -p[2]], [n[0], n[1], -n[2]], r); };
  for (const x of [1.62, 1.44, 1.26, 1.08, .90, .72, .56]) for (const z of [0, .16, .32, .48, .62]) { const p = top(x, z); if (p && Math.abs(z) < .74) both(p, nor(p)); }
  for (const y of [.36, .50, .64, .76]) for (let x = .66; x > -1.95; x -= .155) { if (Math.abs(x + 1.1545) < .42 && y < .72) continue; const p = side(x, y); if (p) both(p, nor(p)); }
  for (const y of [.56, .70]) for (const x of [1.42, 1.60]) { const p = side(x, y); if (p) both(p, nor(p)); }
  for (const x of [-1.42, -1.56, -1.70, -1.82]) for (const z of [0, .17, .34, .48]) { const p = top(x, z); if (p) both(p, nor(p)); }
  for (const y of [.40, .52, .82]) for (const z of [.10, .27, .44, .60]) { const p = back(z, y); if (p) both(p, nor(p)); }
  for (const v of [.18, .42, .66, .88]) for (const u of [0, .26, .52, .78]) { const p = WS.at(u, v); let n = num(WS.at, u || .01, v); if (n[1] < 0) n = n.map(q => -q); both(p, n); }
  for (const u of [.06, .20, .34, .47, .60, .72, .84, .95]) for (const t of [0, .28, .55, .80]) { const p = topPt(u, t); let n = num(topPt, u, t || .01); if (n[1] < 0) n = n.map(q => -q); both(p, n, 1); }
  for (const [x, y] of [[-.12, .90], [-.32, .90], [-.52, .90], [-.24, 1.02], [-.42, 1.02], [-.58, 1.02], [-.40, 1.11]]) { const p = sheet(x, y); let n = num(sheet, x, y); if (n[2] < 0) n = n.map(q => -q); both(p, n, 1); }
  head.area = +area.toFixed(3); head.tufts = T; const h = Buffer.from(JSON.stringify(head)), len = Buffer.alloc(4); len.writeUInt32LE(h.length); const raw = Buffer.concat([len, h, ...chunks]), gz = gzipSync(raw, { level: 9 }); writeFileSync(new URL('../assets/wind.bin.gz', import.meta.url), gz); console.log('wind.bin.gz', (raw.length / 1e6).toFixed(2), 'MB raw', (gz.length / 1e6).toFixed(2), 'MB gzipped,', T.length, 'tufts');
}
