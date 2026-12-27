// The streets around the tower: plain blocks standing exactly where the houses of the background photo stand.
import * as THREE from 'three';
// footprint (metres, x and z, counter-clockwise seen from above), height
export const BLOCKS = [
  [[[-35.4, 13.7], [-35.4, -6], [-150, -16], [-150, 2.5], [-85.5, 7.3]], 18.2],
  [[[-35.4, -6.2], [-35.4, -120], [-150, -120], [-150, -16.2]], 13.5],
  [[[7.2, -44.3], [4, -71], [-13, -71], [-10.5, -36]], 17.4],
  [[[40.8, -47.4], [40.8, -78], [8, -78], [8, -52]], 20.6],
  [[[39.8, -1.9], [39.8, -29.7], [14, -29.7], [14.8, -4.4]], 16.5],
  [[[81.7, -7.6], [81.7, -45], [43, -45], [56.5, -4.1]], 24],
  [[[150, 70], [150, 18], [51.2, 25.7], [51.7, 47.3], [58, 64.2]], 19.2],
];
export function city() {
  const p = [];
  const n = [];
  const tri = (a, b, c, m) => {
    p.push(...a, ...b, ...c);
    n.push(...m, ...m, ...m);
  };
  for (const [f, h] of BLOCKS) {
    f.forEach(([x, z], i) => {
      const [u, w] = f[(i + 1) % f.length];
      const l = Math.hypot(u - x, w - z);
      const m = [-(w - z) / l, 0, (u - x) / l];
      tri([x, 0, z], [u, 0, w], [u, h, w], m);
      tri([x, 0, z], [u, h, w], [x, h, z], m);
    });
    const v = f.map(([x, z]) => new THREE.Vector2(x, z));
    for (const t of THREE.ShapeUtils.triangulateShape(v, [])) tri(...t.map((i) => [f[i][0], h, f[i][1]]), [0, 1, 0]);
  }
  const g = [[-150, -120], [-150, 95], [150, 95], [150, 10], [86, -50], [60, -120]].map(([x, z]) => [x, 0, z]);
  for (let i = 2; i < g.length; i++) tri(g[0], g[i - 1], g[i], [0, 1, 0]);
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  return b;
}
