// Scene description and binary writer. A node holds meshes keyed by material name plus child nodes.
import { gzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { Mesh } from './kernel.mjs';
export class Node {
  constructor(name, meshes = {}, { at = [0, 0, 0], rot = [0, 0, 0], mirror = false, data = null } = {}) { this.name = name; this.at = at; this.rot = rot; this.mirror = mirror; this.data = data; this.meshes = []; this.kids = []; for (const k in meshes) if (meshes[k]) this.mesh(k, meshes[k]); }
  mesh(mat, m) { if (Array.isArray(m)) m.forEach(q => this.mesh(mat, q)); else if (m instanceof Mesh) { if (m.i.length) this.meshes.push([mat, m]); } return this; }
  add(...n) { for (const k of n.flat(9)) if (k) this.kids.push(k); return this; }
  // same geometry, mirrored to the other side of the car
  twin(name) { const n = new Node(name, {}, { at: [this.at[0], this.at[1], -this.at[2]], rot: [-this.rot[0], -this.rot[1], this.rot[2]], mirror: true, data: this.data }); n.of = this; return n; }
}
export function write(root, file) {
  const geos = [], seen = new Map(), chunks = []; let off = 0, tris = 0, verts = 0;
  const push = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); chunks.push(b); const o = off; off += b.length; const pad = (4 - off % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } return o; };
  const geo = m => {
    if (seen.has(m)) return seen.get(m); const n = m.count, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < m.p.length; i++) { const k = i % 3, v = m.p[i]; if (!Number.isFinite(v)) throw new Error('bad vertex'); if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    for (let k = 0; k < 3; k++) { lo[k] = +lo[k].toFixed(5); hi[k] = +hi[k].toFixed(5); if (hi[k] - lo[k] < 2e-5) hi[k] = lo[k]; } // the reader sees these rounded limits, so quantise against them
    const P = new Int16Array(n * 3), N = new Int16Array(n * 3), A = new Uint8Array(n); // column-wise and delta coded so gzip bites
    for (let k = 0; k < 3; k++) { let pp = 0, pn = 0; const s = (hi[k] - lo[k]) || 1; for (let i = 0; i < n; i++) { const q = Math.max(-32768, Math.min(32767, Math.round((m.p[i * 3 + k] - lo[k]) / s * 65535) - 32768)), r = Math.round(m.n[i * 3 + k] * 32767); P[k * n + i] = q - pp; pp = q; N[k * n + i] = r - pn; pn = r; } }
    if (m.ao) for (let i = 0; i < n; i++) A[i] = Math.round(m.ao[i] * 255); else A.fill(255);
    const I = n > 65535 ? new Int32Array(m.i.length) : new Int16Array(m.i.length); let pi = 0; for (let i = 0; i < m.i.length; i++) { I[i] = m.i[i] - pi; pi = m.i[i]; }
    const g = { n, c: m.i.length, w: n > 65535 ? 1 : 0, lo: lo.map(v => +v.toFixed(5)), hi: hi.map(v => +v.toFixed(5)), p: push(P), q: push(N), a: push(A), i: push(I) };
    if (m.uv) { const U = new Float32Array(m.uv); g.u = push(U); } geos.push(g); tris += m.i.length / 3; verts += n; seen.set(m, geos.length - 1); return geos.length - 1;
  };
  // pieces of one part that share a material become a single mesh, which is far quicker to draw
  const ones = new Map(), one = n => { if (ones.has(n)) return ones.get(n); const by = new Map(); for (const [k, m] of n.meshes) { const q = k + (m.uv ? ':uv' : ''); (by.get(q) || by.set(q, [k, []]).get(q))[1].push(m); } const out = [...by.values()].map(([k, l]) => { if (l.length === 1) return [k, l[0]]; const g = new Mesh(); if (l[0].uv) g.uv = []; const p = [], q = [], a = [], ix = []; let o = 0; for (const m of l) { for (const v of m.p) p.push(v); for (const v of m.n) q.push(v); for (let i = 0; i < m.count; i++) a.push(m.ao ? m.ao[i] : 1); for (const v of m.i) ix.push(v + o); if (g.uv) for (const v of m.uv) g.uv.push(v); o += m.count; } g.p = p; g.n = q; g.i = ix; g.ao = a; return [k, g]; }); ones.set(n, out); return out; };
  const rd = a => a.map(v => +v.toFixed(5)), dump = (n, suf = '') => { const o = { n: n.name + suf }; if (n.at.some(Boolean)) o.t = rd(n.at); if (n.rot.some(Boolean)) o.r = rd(n.rot); if (n.mirror) o.x = 1; if (n.data) o.d = n.data; const src = n.of || n; if (src.meshes.length) o.m = one(src).map(([k, m]) => [k, geo(m)]); const kids = src.kids.map(k => dump(k, n.of ? '_L' : suf)); if (kids.length) o.k = kids; return o; };
  const tree = dump(root), head = Buffer.from(JSON.stringify({ tree, geos })), pad = (4 - (head.length + 4) % 4) % 4, H = Buffer.concat([Buffer.alloc(4), head, Buffer.alloc(pad, 32)]); H.writeUInt32LE(head.length + pad, 0);
  const raw = Buffer.concat([H, ...chunks]), z = gzipSync(raw, { level: 9 }); writeFileSync(file, z);
  console.log(`${file.split('/').pop()}: ${geos.length} meshes, ${(tris / 1e3).toFixed(0)}k triangles, ${(verts / 1e3).toFixed(0)}k vertices, ${(raw.length / 1e6).toFixed(2)} MB raw, ${(z.length / 1e6).toFixed(2)} MB gzipped`);
}
