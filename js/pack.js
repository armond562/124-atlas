// Loads the baked model: gzip -> header + delta-coded streams -> three.js scene graph
import * as THREE from 'three';
export async function loadPack(url, onProgress) {
  const res = await fetch(url); if (!res.ok) throw new Error(url + ' ' + res.status);
  const total = +res.headers.get('content-length') || 0; let got = 0; const chunks = [], rd = res.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); got += value.length; onProgress && onProgress(total ? Math.min(1, got / total) : .5); }
  let blob = new Blob(chunks), head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  const buf = head[0] === 0x1f && head[1] === 0x8b ? await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : await blob.arrayBuffer();
  const hl = new DataView(buf).getUint32(0, true), { tree, geos } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), base = 4 + hl, G = [];
  const geo = k => {
    if (G[k]) return G[k]; const g = geos[k], n = g.n, P = new Int16Array(buf, base + g.p, n * 3), Q = new Int16Array(buf, base + g.q, n * 3), A = new Uint8Array(buf, base + g.a, n), I = g.w ? new Int32Array(buf, base + g.i, g.c) : new Int16Array(buf, base + g.i, g.c);
    const p = new Float32Array(n * 3), q = new Int16Array(n * 3), a = new Uint8Array(A), ix = g.w ? new Uint32Array(g.c) : new Uint16Array(g.c);
    for (let c = 0; c < 3; c++) { let u = 0, v = 0; const s = (g.hi[c] - g.lo[c]) || 1, o = c * n; for (let i = 0; i < n; i++) { u = (u + P[o + i]) << 16 >> 16; v = (v + Q[o + i]) << 16 >> 16; p[i * 3 + c] = (u + 32768) / 65535 * s + g.lo[c]; q[i * 3 + c] = v; } }
    let j = 0; for (let i = 0; i < g.c; i++) { j += I[i]; ix[i] = j; }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(p, 3)); b.setAttribute('normal', new THREE.BufferAttribute(q, 3, true)); b.setAttribute('ao', new THREE.BufferAttribute(a, 1, true)); if (g.u !== undefined) b.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, base + g.u, n * 2), 2)); b.setIndex(new THREE.BufferAttribute(ix, 1)); b.computeBoundingSphere(); b.computeBoundingBox();
    return G[k] = b;
  };
  return { tree, geo };
}
// materials: name -> THREE.Material (function). Returns { root, byName }
export function buildTree({ tree, geo }, material) {
  const by = {};
  const go = (n, flip) => { const o = new THREE.Group(); o.name = n.n; if (n.t) o.position.fromArray(n.t); if (n.r) o.rotation.fromArray(n.r); if (n.x) o.scale.z = -1; if (n.d) Object.assign(o.userData, n.d); o.userData.id = n.n; by[n.n] = o; for (const [k, g] of n.m || []) { const m = new THREE.Mesh(geo(g), material(k)); m.userData.mat = k; m.castShadow = m.receiveShadow = true; o.add(m); } for (const c of n.k || []) o.add(go(c)); return o; };
  return { root: go(tree), by };
}
