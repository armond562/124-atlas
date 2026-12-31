// Air around the car, worked out rather than drawn. A lattice-Boltzmann solver (D3Q19 with a Smagorinsky
// eddy-viscosity model) blows wind over the baked model on a 5 cm grid, with the road moving underneath, and
// averages the result. It is coarse: good for seeing where the air goes, not for measuring drag.
//   node model/wind.mjs up 0      one case: roof up or down, degrees of side wind -> .cache/wind-up-0.json
//   node model/wind.mjs pack      packs all the cases into assets/wind.bin.gz
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { reader } from '../test/clip.mjs';
const DX = .05, X0 = -5.6, NX = 190, NY = 60, Z0 = -2.35, NZ = 94, N = NX * NY * NZ; // cell (i,j,k) centre: X0+(i+.5)dx, (j+.5)dx, Z0+(k+.5)dx
const dir = new URL('../.cache/', import.meta.url), id = (i, j, k) => (i * NY + j) * NZ + k;
export function solids(down) { // surface cells, plus everything they seal off from the outside air
  const R = reader(gunzipSync(readFileSync(new URL('../assets/car.bin.gz', import.meta.url)))), S = new Uint8Array(N), skip = down ? /^(antenna|topskin|topglass|topframe|bow|link|glass[RL]|visors|badge|script)/ : /^(antenna|topstow|link|bow|visors|badge|script)/;
  const mark = (x, y, z) => { const i = Math.floor((x - X0) / DX), j = Math.floor(y / DX), k = Math.floor((z - Z0) / DX); if (i >= 0 && i < NX && j >= 0 && j < NY && k >= 0 && k < NZ) S[id(i, j, k)] = 1; };
  for (const name in R.node) { if (skip.test(name)) continue; for (const [P, , I] of R.list(name, false)) for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, L = Math.max(Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]), Math.hypot(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2])), n = Math.max(1, Math.ceil(L / (DX * .45))); for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const s = u / n, w = v / n, r = 1 - s - w; mark(P[a] * r + P[b] * s + P[c] * w, P[a + 1] * r + P[b + 1] * s + P[c + 1] * w, P[a + 2] * r + P[b + 2] * s + P[c + 2] * w); } } }
  const out = new Uint8Array(N), st = []; for (let i = 0; i < NX; i++) for (let k = 0; k < NZ; k++) { const q = id(i, NY - 1, k); out[q] = 1; st.push(q); } while (st.length) { const q = st.pop(), k = q % NZ, j = Math.floor(q / NZ) % NY, i = Math.floor(q / NZ / NY); for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const x = i + a, y = j + b, z = k + c; if (x < 0 || y < 0 || z < 0 || x >= NX || y >= NY || z >= NZ) continue; const p = id(x, y, z); if (!out[p] && !S[p]) { out[p] = 1; st.push(p); } } }
  let n = 0; for (let q = 0; q < N; q++) { S[q] = out[q] ? 0 : 1; n += S[q]; } return [S, n];
}
const C = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 1, 0], [-1, -1, 0], [1, -1, 0], [-1, 1, 0], [1, 0, 1], [-1, 0, -1], [1, 0, -1], [-1, 0, 1], [0, 1, 1], [0, -1, -1], [0, 1, -1], [0, -1, 1]], W = C.map(c => { const s = Math.abs(c[0]) + Math.abs(c[1]) + Math.abs(c[2]); return s === 0 ? 1 / 3 : s === 1 ? 1 / 18 : 1 / 36; }), OPP = [0, 2, 1, 4, 3, 6, 5, 8, 7, 10, 9, 12, 11, 14, 13, 16, 15, 18, 17];
function run(down, yaw, steps, avg) {
  const [S, ns] = process.env.EMPTY ? [new Uint8Array(N), 0] : solids(down), U = .10, a = yaw * Math.PI / 180, ux0 = -U * Math.cos(a), uz0 = -U * Math.sin(a), nu = .0016, tau0 = 3 * nu + .5, CS = .14; console.log(down ? 'down' : 'up', yaw, 'solid cells', ns, 'of', N);
  let f = C.map(() => new Float32Array(N)), g = C.map(() => new Float32Array(N)); const off = C.map(c => (c[0] * NY + c[1]) * NZ + c[2]), eq = (i, r, x, y, z) => { const c = C[i], q = 3 * (c[0] * x + c[1] * y + c[2] * z); return W[i] * r * (1 + q + .5 * q * q - 1.5 * (x * x + y * y + z * z)); };
  const E0 = C.map((_, i) => eq(i, 1, ux0, 0, uz0)); for (let i = 0; i < 19; i++) f[i].fill(E0[i]), g[i].fill(E0[i]);
  for (let q = 0; q < N; q++) if (S[q]) for (let i = 0; i < 19; i++) f[i][q] = g[i][q] = W[i];
  // cells next to a wall or the road need care, the rest take the fast path
  const kind = new Uint8Array(N); for (let i = 1; i < NX - 1; i++) for (let j = 0; j < NY - 1; j++) for (let k = 1; k < NZ - 1; k++) { const q = id(i, j, k); if (S[q]) continue; let near = j === 0; for (let c = 1; c < 19 && !near; c++) if (S[q - off[c]]) near = true; kind[q] = near ? 2 : 1; }
  // A 5 cm grid cannot hold the thin sticky layer next to real paint, and steps in the grid make it far too thick.
  // So the wall is allowed to move along with the air beside it, in the direction the smooth surface runs.
  const near2 = []; for (let q = 0; q < N; q++) if (kind[q] === 2) near2.push(q); const slot = new Int32Array(N).fill(-1), nn = near2.length, NX3 = new Float32Array(nn * 3), UW = new Float32Array(nn * 3), blur = new Float32Array(N); for (let i = 2; i < NX - 2; i++) for (let j = 0; j < NY - 2; j++) for (let k = 2; k < NZ - 2; k++) { let a = 0, w = 0; for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) { const g = Math.exp(-(x * x + y * y + z * z) / 3.2), yy = j + y; w += g; if (yy >= 0) a += g * S[id(i + x, yy, k + z)]; } blur[id(i, j, k)] = a / w; }
  near2.forEach((q, n) => { slot[q] = n; const j = Math.floor(q / NZ) % NY, gx = blur[q + off[1]] - blur[q + off[2]], gy = blur[q + off[3]] - (j ? blur[q + off[4]] : blur[q]), gz = blur[q + off[5]] - blur[q + off[6]], l = Math.hypot(gx, gy, gz); if (l > 1e-4) { NX3[n * 3] = gx / l; NX3[n * 3 + 1] = gy / l; NX3[n * 3 + 2] = gz / l; } });
  const SL = +(process.env.SLIP || .92), open = Uint8Array.from(near2, q => { let n = 0, t = 0; for (let c = 1; c < 19; c++) { n += S[q - off[c]]; t += S[q - 2 * off[c]] || 0; } return n < 12 && t < 14 ? 1 : 0; }); // only on open skin, not in cracks
  const list = []; for (let q = 0; q < N; q++) if (kind[q]) list.push(q); const L = Int32Array.from(list), M = L.length, m = [0, 1, 2, 3].map(() => new Float64Array(N)), sq = new Float64Array(N); let na = 0; const v = new Float64Array(19), t0 = Date.now(), MIR = C.map(c => C.findIndex(d => d[0] === c[0] && d[1] === -c[1] && d[2] === c[2])), OT = C.map(c => c[0] * NY * NZ + c[2]);
  // the road moves with the wind, so it neither drags nor slows the air: it acts like a mirror
  for (let t = 0; t < steps; t++) {
    const [f0, f1, f2, f3, f4, f5, f6, f7, f8, f9, f10, f11, f12, f13, f14, f15, f16, f17, f18] = f, [g0, g1, g2, g3, g4, g5, g6, g7, g8, g9, g10, g11, g12, g13, g14, g15, g16, g17, g18] = g, A = t >= steps - avg, [o0, o1, o2, o3, o4, o5, o6, o7, o8, o9, o10, o11, o12, o13, o14, o15, o16, o17, o18] = off, [ma, mb, mc, md] = m;
    for (let n = 0; n < M; n++) {
      const q = L[n]; let a0, a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11, a12, a13, a14, a15, a16, a17, a18;
      if (kind[q] === 1) { a0 = f0[q]; a1 = f1[q - o1]; a2 = f2[q - o2]; a3 = f3[q - o3]; a4 = f4[q - o4]; a5 = f5[q - o5]; a6 = f6[q - o6]; a7 = f7[q - o7]; a8 = f8[q - o8]; a9 = f9[q - o9]; a10 = f10[q - o10]; a11 = f11[q - o11]; a12 = f12[q - o12]; a13 = f13[q - o13]; a14 = f14[q - o14]; a15 = f15[q - o15]; a16 = f16[q - o16]; a17 = f17[q - o17]; a18 = f18[q - o18]; }
      else { const j = Math.floor(q / NZ) % NY; let add = 0; for (let i = 0; i < 19; i++) { if (j === 0 && C[i][1] === 1) { const p = q - OT[i]; v[i] = S[p] ? f[OPP[i]][q] : f[MIR[i]][p]; } else { const p = q - off[i]; if (S[p]) { const n3 = slot[q] * 3, c = C[i], e = 6 * W[i] * (c[0] * UW[n3] + c[1] * UW[n3 + 1] + c[2] * UW[n3 + 2]); v[i] = f[OPP[i]][q] + e; add += e; } else v[i] = f[i][p]; } } a0 = v[0] - add; a1 = v[1]; a2 = v[2]; a3 = v[3]; a4 = v[4]; a5 = v[5]; a6 = v[6]; a7 = v[7]; a8 = v[8]; a9 = v[9]; a10 = v[10]; a11 = v[11]; a12 = v[12]; a13 = v[13]; a14 = v[14]; a15 = v[15]; a16 = v[16]; a17 = v[17]; a18 = v[18]; }
      const r = a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + a14 + a15 + a16 + a17 + a18, ir = 1 / r, x = (a1 - a2 + a7 - a8 + a9 - a10 + a11 - a12 + a13 - a14) * ir, y = (a3 - a4 + a7 - a8 - a9 + a10 + a15 - a16 + a17 - a18) * ir, z = (a5 - a6 + a11 - a12 - a13 + a14 + a15 - a16 - a17 + a18) * ir;
      if (kind[q] === 2 && open[slot[q]]) { const n3 = slot[q] * 3, a = NX3[n3], b = NX3[n3 + 1], c = NX3[n3 + 2], d = x * a + y * b + z * c, SLIP = Math.min(SL, .15 / (Math.hypot(x, y, z) + 1e-9)); UW[n3] = SLIP * (x - d * a); UW[n3 + 1] = SLIP * (y - d * b); UW[n3 + 2] = SLIP * (z - d * c); }
      const u2 = 1 - 1.5 * (x * x + y * y + z * z), r1 = r / 18, r2 = r / 36, X = 3 * x, Y = 3 * y, Zz = 3 * z;
      const e0 = r / 3 * u2, bx = r1 * (u2 + .5 * X * X), by = r1 * (u2 + .5 * Y * Y), bz = r1 * (u2 + .5 * Zz * Zz), e1 = bx + r1 * X, e2 = bx - r1 * X, e3 = by + r1 * Y, e4 = by - r1 * Y, e5 = bz + r1 * Zz, e6 = bz - r1 * Zz;
      let s = X + Y, b = r2 * (u2 + .5 * s * s), c = r2 * s; const e7 = b + c, e8 = b - c; s = X - Y; b = r2 * (u2 + .5 * s * s); c = r2 * s; const e9 = b + c, e10 = b - c; s = X + Zz; b = r2 * (u2 + .5 * s * s); c = r2 * s; const e11 = b + c, e12 = b - c; s = X - Zz; b = r2 * (u2 + .5 * s * s); c = r2 * s; const e13 = b + c, e14 = b - c; s = Y + Zz; b = r2 * (u2 + .5 * s * s); c = r2 * s; const e15 = b + c, e16 = b - c; s = Y - Zz; b = r2 * (u2 + .5 * s * s); c = r2 * s; const e17 = b + c, e18 = b - c;
      const d1 = a1 - e1, d2 = a2 - e2, d3 = a3 - e3, d4 = a4 - e4, d5 = a5 - e5, d6 = a6 - e6, d7 = a7 - e7, d8 = a8 - e8, d9 = a9 - e9, d10 = a10 - e10, d11 = a11 - e11, d12 = a12 - e12, d13 = a13 - e13, d14 = a14 - e14, d15 = a15 - e15, d16 = a16 - e16, d17 = a17 - e17, d18 = a18 - e18;
      const xx = d1 + d2 + d7 + d8 + d9 + d10 + d11 + d12 + d13 + d14, yy = d3 + d4 + d7 + d8 + d9 + d10 + d15 + d16 + d17 + d18, zz = d5 + d6 + d11 + d12 + d13 + d14 + d15 + d16 + d17 + d18, xy = d7 + d8 - d9 - d10, xz = d11 + d12 - d13 - d14, yz = d15 + d16 - d17 - d18, Q = Math.sqrt(2 * (xx * xx + yy * yy + zz * zz + 2 * (xy * xy + xz * xz + yz * yz)));
      const w = 1 / (.5 * (tau0 + Math.sqrt(tau0 * tau0 + 18 * CS * CS * Q * ir))), h = 1 - w;
      // keep only the stress part of what is left over: steadier on a coarse grid than plain relaxation
      const tr = xx + yy + zz, q1 = h * 4.5 / 18, q2 = h * 4.5 / 36, P = tr / 3;
      g0[q] = e0 - h * 1.5 / 3 * tr; g1[q] = e1 + q1 * (xx - P); g2[q] = e2 + q1 * (xx - P); g3[q] = e3 + q1 * (yy - P); g4[q] = e4 + q1 * (yy - P); g5[q] = e5 + q1 * (zz - P); g6[q] = e6 + q1 * (zz - P);
      b = q2 * (xx + yy + 2 * xy - P); g7[q] = e7 + b; g8[q] = e8 + b; b = q2 * (xx + yy - 2 * xy - P); g9[q] = e9 + b; g10[q] = e10 + b; b = q2 * (xx + zz + 2 * xz - P); g11[q] = e11 + b; g12[q] = e12 + b; b = q2 * (xx + zz - 2 * xz - P); g13[q] = e13 + b; g14[q] = e14 + b; b = q2 * (yy + zz + 2 * yz - P); g15[q] = e15 + b; g16[q] = e16 + b; b = q2 * (yy + zz - 2 * yz - P); g17[q] = e17 + b; g18[q] = e18 + b;
      if (A) { ma[q] += x; mb[q] += y; mc[q] += z; md[q] += r; sq[q] += x * x + y * y + z * z; }
    }
    if (A) na++;
    // open sides: free air comes in at the front and the sides, and leaves at the back
    for (let j = 0; j < NY; j++) for (let k = 0; k < NZ; k++) { const p = id(0, j, k), q = id(1, j, k); for (let i = 0; i < 19; i++) g[i][p] = g[i][q]; }
    [f, g] = [g, f];
    if (t % 200 === 199) { let mx = 0; for (let n = 0; n < M; n += 97) { const q = L[n]; let r = 0, x = 0; for (let i = 0; i < 19; i++) { r += f[i][q]; x += f[i][q] * C[i][0]; } mx = Math.max(mx, Math.abs(x / r)); } console.log(down ? 'down' : 'up', yaw, t + 1, ((Date.now() - t0) / (t + 1)).toFixed(1) + ' ms/step', 'fastest', (mx / U).toFixed(2)); if (!Number.isFinite(mx) || mx > .5) throw new Error('blew up'); }
  }
  // means in units of the free wind; pressure as a coefficient; unsteadiness as a fraction
  const o = [0, 1, 2, 3, 4].map(() => new Float32Array(N)); for (const q of L) { const x = m[0][q] / na, y = m[1][q] / na, z = m[2][q] / na; o[0][q] = x / U; o[1][q] = y / U; o[2][q] = z / U; o[3][q] = (m[3][q] / na - 1) / 3 / (.5 * U * U); o[4][q] = Math.sqrt(Math.max(0, sq[q] / na - x * x - y * y - z * z)) / U; }
  let F = 0; for (const q of L) for (const [c, s] of [[1, 1], [2, -1]]) { if (S[q + (c === 1 ? off[1] : off[2])]) F += s * o[3][q]; } console.log('pressure drag, rough', (Math.abs(F) * DX * DX).toFixed(3), 'm2'); return { S, o };
}
if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(dir, { recursive: true }); const [, , a, b = '0', s = '6000', c = '2600'] = process.argv;
  if (a === 'pack') await (await import('./wind-pack.mjs')).default(dir, { DX, X0, NX, NY, Z0, NZ, id });
  else { const { S, o } = run(a === 'down', +b, +s, +c); writeFileSync(new URL(`wind-${a}-${b}${process.env.TAG || ''}.bin`, dir), Buffer.concat([Buffer.from(S.buffer), ...o.map(x => Buffer.from(x.buffer))])); }
}
