// The book that is pulled from the shelf and opens. Its text is HTML laid over the page, so it stays selectable and clickable.
// Group: x = spine to fore edge, +z = front cover. At s=0 it is exactly the book on the shelf, at s=1 it lies open.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, hash, print } from './art.js';
import {
  loadKit,
  kit,
  styleOf,
  courseAtlas,
  bookMaterial,
  bookGeo,
  bandsOf,
  paintSpine,
  cloth,
  wear,
  orm,
  canvas,
  texOf,
  lum,
  SERIF,
} from './books.js';

const ease = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10));
const lerp = THREE.MathUtils.lerp;
const T = 0.055,
  BT = 0.007,
  PT = (T - BT) / 2,
  ZTOP = 0,
  TILE = 0.11;
const LEAVES = 4,
  LIFT = 0.32;
const tx = (w, h, f) => {
  const c = canvas(w, h);
  f(c.getContext('2d'), w, h);
  return texOf(c);
};

// ---- paper ----
function grain(g, w, h, r, n) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(120,95,55,${r() * 0.07})` : `rgba(255,252,240,${r() * 0.12})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1);
  }
}
// page: u = 0 at the gutter (both pages)
const paper = (seed) =>
  tx(640, 864, (g, w, h) => {
    g.fillStyle = '#f7ecd0';
    g.fillRect(0, 0, w, h);
    grain(g, w, h, rng(seed), 9000);
    const l = g.createLinearGradient(0, 0, w, 0);
    [
      [0, 0.62],
      [0.02, 0.36],
      [0.06, 0.13],
      [0.14, 0.035],
      [0.3, 0],
      [0.93, 0],
      [1, 0.1],
    ].forEach(([p, a]) => l.addColorStop(p, `rgba(84,56,28,${a})`));
    g.fillStyle = l;
    g.fillRect(0, 0, w, h);
    // stacked leaves along the outer edges: reads as a thick block
    for (let i = 0; i < 5; i++) {
      const d = 2 + i * 4;
      g.fillStyle = `rgba(112,84,46,${0.45 - i * 0.06})`;
      g.fillRect(w - d, 0, 1.5, h - d);
      g.fillRect(w * 0.035, h - d, w * 0.965 - d, 1.5);
      g.fillRect(w * 0.035, d, w * 0.965 - d, 1.5);
    }
  });
// page edge: leaves stacked along z
const edgeTex = () =>
  tx(64, 256, (g, w, h) => {
    const r = rng(11);
    g.fillStyle = '#d9c8a4';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      g.fillStyle = r() < 0.6 ? `rgba(105,78,42,${0.1 + r() * 0.35})` : `rgba(255,246,222,${r() * 0.5})`;
      g.fillRect(0, y, w, 1 + (r() < 0.2));
    }
  });
const WORDS =
  'let be a continuous function on the compact set then for every there exists such that and we have proof suppose first integral measure space bounded operator follows from lemma the sequence converges uniformly to its limit which is unique by theorem of order group ring field'.split(
    ' ',
  );
const FORMULAS = [
  '∫Ω f dμ = lim ∫Ω fₙ dμ',
  'eiπ + 1 = 0',
  '∂u/∂t = Δu',
  'Σₙ 1/n² = π²/6',
  '‖Tx‖ ≤ C‖x‖',
  '∮γ f(z) dz = 0',
  'P(A | B) = P(B | A) P(A) / P(B)',
  'χ(M) = V − E + F',
  'det(A − λI) = 0',
  'ζ(s) = Πₚ (1 − p⁻ˢ)⁻¹',
  '∇ × E = −∂B/∂t',
  'x² + y² = z²',
];
// face of a turning leaf: faint printed text and formulas
const leafTex = (seed) =>
  tx(576, 768, (g) => {
    const w = 768,
      h = 1024,
      r = rng(seed);
    g.scale(0.75, 0.75);
    g.fillStyle = '#f5e9cc';
    g.fillRect(0, 0, w, h);
    grain(g, w, h, r, 6000);
    const l = g.createLinearGradient(0, 0, w, 0);
    [
      [0, 0.22],
      [0.14, 0.02],
      [0.5, 0],
      [0.86, 0.02],
      [1, 0.22],
    ].forEach(([p, a]) => l.addColorStop(p, `rgba(84,56,28,${a})`));
    g.fillStyle = l;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(48,36,24,.74)';
    g.textBaseline = 'alphabetic';
    g.font = `600 30px ${SERIF}`;
    g.fillText(`§ ${1 + (seed % 9)}.${1 + (seed % 5)}`, 86, 110);
    let y = 165;
    g.font = `400 23px ${SERIF}`;
    while (y < h - 90) {
      if (r() < 0.13) {
        g.save();
        g.font = `italic 400 30px ${SERIF}`;
        g.textAlign = 'center';
        g.fillText(FORMULAS[Math.floor(r() * FORMULAS.length)], w / 2, y + 22);
        g.restore();
        y += 66;
        continue;
      }
      const last = r() < 0.16;
      let line = '';
      while (g.measureText(line).width < (w - 172) * (last ? 0.55 : 0.95)) line += WORDS[Math.floor(r() * WORDS.length)] + ' ';
      g.fillText(line, 86, y, w - 172);
      y += last ? 46 : 33;
    }
    g.fillRect(w / 2 - 8, h - 58, 16, 2);
  });
const shadowTex = () =>
  tx(128, 8, (g, w, h) => {
    const l = g.createLinearGradient(0, 0, w, 0);
    [
      [0, 0],
      [0.22, 0.75],
      [0.6, 1],
      [1, 0],
    ].forEach(([p, a]) => l.addColorStop(p, `rgba(40,24,10,${a})`));
    g.fillStyle = l;
    g.fillRect(0, 0, w, h);
  });

// paper: reacts to light, and glows a little on its own so it stays readable
const paperMat = (map, side = THREE.FrontSide, self = 1.02) =>
  new THREE.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: '#fff2d6',
    emissiveIntensity: self,
    color: self < 1 ? '#e8dcc4' : '#b8a98c',
    roughness: 0.94,
    envMapIntensity: 0.5,
    side,
  });

// ---- page block: top face (dips at the gutter) and three edges ----
const NX = 24;
function makeBlock(W, H, top, edge) {
  const g = new THREE.BufferGeometry(),
    pos = [],
    uv = [],
    I = [];
  const xs = [...Array(NX)]
    .map((_, i) => {
      const u = i / (NX - 1);
      return u * u * 0.35 + u * 0.65;
    })
    .map((u) => u * (W - 0.001));
  const sheet = (nu, pts) => {
    const base = pos.length / 3;
    for (const [p, t] of pts) {
      pos.push(...p);
      uv.push(...t);
    }
    const nv = pts.length / nu;
    for (let j = 0; j < nv - 1; j++)
      for (let i = 0; i < nu - 1; i++) {
        const a = base + j * nu + i;
        I.push(a, a + 1, a + nu + 1, a, a + nu + 1, a + nu);
      }
  };
  const y0 = -H / 2 + 0.001,
    y1 = -y0;
  sheet(
    NX,
    [y0, y1].flatMap((y, j) =>
      xs.map((x) => [
        [x, y, 0],
        [x / W, j],
      ]),
    ),
  );
  const topCount = I.length;
  sheet(
    NX,
    [0, 1].flatMap((j) =>
      xs.map((x) => [
        [x, y0, j],
        [(x / W) * 4, j],
      ]),
    ),
  ); // tail
  sheet(
    NX,
    [1, 0].flatMap((j) =>
      xs.map((x) => [
        [x, y1, j],
        [(x / W) * 4, j],
      ]),
    ),
  ); // head
  sheet(
    2,
    [0, 1].flatMap((j) =>
      [y0, y1].map((y, i) => [
        [W - 0.001, y, j],
        [i * 4, j],
      ]),
    ),
  ); // fore edge
  g.setIndex(I);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.addGroup(0, topCount, 0);
  g.addGroup(topCount, I.length - topCount, 1);
  const m = new THREE.Mesh(g, [top, edge]);
  m.receiveShadow = m.castShadow = true;
  return m;
}
// z0 = bottom face, th = thickness, dir = the block's "up" (+1 right page, -1 left page on the cover), dip = gutter depth
function setBlock(m, z0, th, dir, dip, gut) {
  const P = m.geometry.attributes.position,
    lv = (m.userData.lv ??= Float32Array.from({ length: P.count }, (_, i) => P.getZ(i))),
    n = NX * 2;
  for (let i = 0; i < P.count; i++) {
    const x = Math.abs(P.getX(i)),
      q = Math.max(0, 1 - x / gut),
      t = Math.max(0.0002, th - dip * q * q);
    const top = i < n || lv[i] === 1;
    P.setZ(i, z0 + dir * (top ? t : 0));
  }
  if (dir < 0 && !m.userData.flipped) {
    // a block that grows downwards has its faces flipped
    const a = m.geometry.index.array;
    for (let k = 0; k < a.length; k += 3) {
      const s = a[k + 1];
      a[k + 1] = a[k + 2];
      a[k + 2] = s;
    }
    m.geometry.index.needsUpdate = true;
    m.userData.flipped = true;
  }
  P.needsUpdate = true;
  m.geometry.computeVertexNormals();
  m.geometry.computeBoundingSphere();
}

export function makeBook() {
  const g = new THREE.Group();
  g.visible = false;
  g.renderOrder = 5;
  loadKit();
  let W = 0.37,
    H = 0.5,
    cur = null,
    st = null,
    shut,
    open,
    front,
    spine,
    right,
    left,
    leaves = [],
    shadows = [];
  const own = []; // textures and materials of this one book
  const fixed = {};
  const assets = () =>
    (fixed.paper ??= {
      r: paperMat(paper(3)),
      l: paperMat(paper(5)),
      edge: paperMat(edgeTex()),
      leaf: [...Array(LEAVES)].map((_, i) => leafTex(20 + i * 7)),
      sh: shadowTex(),
    });

  const normal = (mat, rx, ry) => {
    const t = kit.n[mat]?.clone();
    if (!t) return null;
    t.channel = 0;
    t.repeat.set(rx, ry);
    own.push(t);
    return t;
  };
  const std = (o) => {
    const m = new THREE.MeshStandardMaterial({ emissive: '#fff', emissiveMap: o.map, emissiveIntensity: 0.1, ...o });
    own.push(m, o.map);
    if (o.roughnessMap) own.push(o.roughnessMap);
    return m;
  };

  // front cover: cloth, gilt title, pasted print
  function frontFace(k) {
    const w = 768,
      h = Math.round((768 * (H + 0.02)) / (W + 0.012)),
      c = canvas(w, h),
      cm = canvas(w / 2, h / 2),
      x = c.getContext('2d'),
      o = cm.getContext('2d'),
      r = rng(st.seed + 9);
    o.scale(0.5, 0.5);
    cloth(x, o, 0, 0, w, h, st.base, st.mat, st.rough, 1.8);
    wear(x, 0, 0, w, h, r, 1.3);
    const light = lum(st.base) > 0.42,
      ink = light ? '#2a1c10' : '#e7c67e',
      io = light ? orm(0.55, 0) : orm(0.34, 0.75);
    const both = (f) => {
      x.save();
      x.fillStyle = x.strokeStyle = ink;
      f(x);
      x.restore();
      o.save();
      o.fillStyle = o.strokeStyle = io;
      f(o);
      o.restore();
    };
    const groove = x.createLinearGradient(0, 0, 70, 0);
    [
      [0, 0.1],
      [0.45, 0.4],
      [0.8, 0],
      [1, 0],
    ].forEach(([p, a]) => groove.addColorStop(p, `rgba(0,0,0,${a})`));
    x.fillStyle = groove;
    x.fillRect(0, 0, 70, h);
    both((q) => {
      q.lineWidth = 3;
      q.strokeRect(78, 34, w - 112, h - 68);
      q.lineWidth = 1.5;
      q.strokeRect(88, 44, w - 132, h - 88);
    });
    const cx = (w + 44) / 2,
      L = w - 190;
    let s = 66,
      lines;
    for (; s > 30; s -= 2) {
      x.font = `600 ${s}px ${SERIF}`;
      lines = [''];
      for (const q of k.t.split(' ')) {
        const n = (lines.at(-1) + ' ' + q).trim();
        if (x.measureText(n).width > L && lines.at(-1)) lines.push(q);
        else lines[lines.length - 1] = n;
      }
      if (lines.length * s * 1.12 < h * 0.3) break;
    }
    both((q) => {
      q.font = `600 ${s}px ${SERIF}`;
      q.textAlign = 'center';
      q.textBaseline = 'top';
      lines.forEach((t, i) => q.fillText(t, cx, 92 + i * s * 1.12, L));
    });
    const ty = 92 + lines.length * s * 1.12 + 22;
    both((q) => {
      q.fillRect(cx - 40, ty, 80, 2);
      q.textAlign = 'center';
      q.textBaseline = 'top';
      q.font = `600 30px ${SERIF}`;
      if (k.k) q.fillText(k.k, cx, ty + 20, L);
    });
    // the pasted print
    const pw = Math.round(w * 0.62),
      ph = Math.min(Math.round(h * 0.43), Math.round(h - ty - 190)),
      px = cx - pw / 2,
      py = h - ph - 112;
    if (ph > 90) {
      x.save();
      x.shadowColor = 'rgba(0,0,0,.5)';
      x.shadowBlur = 9;
      x.shadowOffsetY = 3;
      x.fillStyle = '#e8dcc0';
      x.fillRect(px, py, pw, ph);
      x.restore();
      const a = canvas(pw - 44, ph - 44);
      print(a, k.p[0], hash(k.t + (k.k || '')), 0, 0, (a.height - a.width) / 2, a.width, 1, 0.7);
      x.save();
      x.filter = 'saturate(0.55) sepia(0.25) brightness(0.96)';
      x.globalCompositeOperation = 'multiply';
      x.drawImage(a, px + 22, py + 22);
      x.restore();
      grain(x, w, h, r, 2500);
      o.fillStyle = orm(0.9, 0);
      o.fillRect(px, py, pw, ph);
    }
    if (k.i?.length)
      both((q) => {
        q.font = `400 26px ${SERIF}`;
        q.textAlign = 'center';
        q.textBaseline = 'middle';
        q.fillText(k.i.slice(0, 2).join(' · '), cx, h - 76, L);
      });
    const rm = texOf(cm, false);
    return std({ map: texOf(c), roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, normalMap: normal(st.mat, W / TILE, H / TILE) });
  }

  function cover(k) {
    cur = k;
    st = styleOf(k);
    const A = assets();
    own.forEach((x) => x.dispose());
    own.length = 0;
    g.clear();
    const { t, h, d } = st;
    const clothMap = tx(256, 320, (x, w, ht) => {
      const c2 = canvas(w, ht).getContext('2d');
      cloth(x, c2, 0, 0, w, ht, st.base, st.mat, st.rough, 1.8);
      wear(x, 0, 0, w, ht, rng(st.seed + 2), 0.8);
    });
    const cm = std({ map: clothMap, roughness: st.rough, normalMap: normal(st.mat, W / TILE, H / TILE) });
    const face = frontFace(k);

    // closed: the same geometry as on the shelf
    const item = { k, st },
      atlas = courseAtlas([item], 512),
      bm = bookMaterial(atlas, st.mat);
    const body = new THREE.Mesh(bookGeo(t, h, d, item.rects, { bands: bandsOf(st), both: true }), bm);
    body.rotation.y = -Math.PI / 2;
    body.receiveShadow = body.castShadow = true;
    const x0 = Math.min(0.017, t * 0.2) + 0.017,
      label = new THREE.Mesh(new THREE.PlaneGeometry(d - x0, h - 0.001), face);
    label.position.set((x0 + d) / 2, 0, t / 2 + 0.0004);
    label.receiveShadow = true;
    shut = new THREE.Group();
    shut.add(body, label);
    own.push(bm, atlas.map, atlas.orm, body.geometry, label.geometry);

    // opening
    open = new THREE.Group();
    const board = () => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(W + 0.012, H + 0.02, BT, 2, 0.0026), cm);
      m.castShadow = m.receiveShadow = true;
      m.position.x = (W + 0.012) / 2;
      own.push(m.geometry);
      return m;
    };
    const back = board();
    back.position.z = -T / 2;
    front = new THREE.Group();
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.006, H + 0.014), face);
    fp.position.set((W + 0.012) / 2, 0, BT / 2 + 0.0004);
    fp.receiveShadow = true;
    left = makeBlock(W, H, A.l, A.edge);
    right = makeBlock(W, H, A.r, A.edge);
    front.add(board(), fp, left);
    // spine: round while closed, flattens under the pages when open
    const sc = canvas(Math.round((st.t + 0.012) * 2200), Math.round(st.h * 2200)),
      so = canvas(sc.width / 2, sc.height / 2),
      o = so.getContext('2d');
    o.scale(0.5, 0.5);
    paintSpine(sc.getContext('2d'), o, 0, 0, sc.width, sc.height, k, st, 2200);
    const sm = texOf(so, false);
    spine = new THREE.Mesh(
      new THREE.PlaneGeometry(1, H + 0.02, 14, 1),
      std({
        map: texOf(sc),
        roughnessMap: sm,
        metalnessMap: sm,
        roughness: 1,
        metalness: 1,
        normalMap: normal(st.mat, T / TILE, H / TILE),
        side: THREE.DoubleSide,
      }),
    );
    spine.userData.u = [...Array(spine.geometry.attributes.position.count)].map((_, i) => spine.geometry.attributes.position.getX(i) * 2);
    spine.castShadow = spine.receiveShadow = true;
    spine.frustumCulled = false;
    own.push(spine.geometry, left.geometry, right.geometry, fp.geometry);
    open.add(back, front, spine, right);

    // turning leaves and the soft shadow under them
    leaves = [];
    shadows = [];
    for (let i = 0; i < LEAVES; i++) {
      const geo = new THREE.PlaneGeometry(W - 0.002, H - 0.004, 22, 6),
        P = geo.attributes.position;
      const u = [...Array(P.count)].map((_, j) => geo.attributes.uv.getX(j));
      const back2 = geo.clone();
      back2.setAttribute('position', P);
      back2.setAttribute('normal', geo.attributes.normal);
      back2.setAttribute('uv', geo.attributes.uv.clone());
      for (let j = 0; j < P.count; j++) back2.attributes.uv.setX(j, 1 - u[j]);
      const fm = paperMat(A.leaf[i], THREE.FrontSide, 0.62),
        bk = paperMat(A.leaf[(i + 1) % LEAVES], THREE.BackSide, 0.62);
      const a = new THREE.Mesh(geo, fm),
        b = new THREE.Mesh(back2, bk),
        leaf = new THREE.Group();
      a.castShadow = true;
      a.receiveShadow = b.receiveShadow = true;
      a.frustumCulled = b.frustumCulled = false;
      leaf.add(a, b);
      leaf.userData = { geo, u };
      const sh = new THREE.Mesh(
        new THREE.PlaneGeometry(1, H - 0.004),
        new THREE.MeshBasicMaterial({ map: A.sh, transparent: true, depthWrite: false }),
      );
      sh.position.z = ZTOP + 0.0006;
      own.push(geo, back2, fm, bk, sh.geometry, sh.material);
      leaves.push(leaf);
      shadows.push(sh);
      open.add(sh, leaf);
    }
    g.add(shut, open);
  }

  const build = (w, h) => {
    if (w === W && h === H) return;
    W = w;
    H = h;
    if (cur) cover(cur);
  };

  // s: 0 on the shelf, 1 fully open
  const pose = (o, s) => {
    const a = ease(s / 0.2),
      b = ease((s - 0.13) / 0.34),
      c = ease((s - 0.44) / 0.42);
    const p = new THREE.Vector3().copy(o.p0).addScaledVector(o.fwd, 0.42 * a),
      q = new THREE.Quaternion().slerpQuaternions(o.q0, o.q1, b);
    const e = new THREE.Vector3().copy(o.p1).addScaledVector(o.right, o.two ? (-W / 2) * (1 - c) : -W / 2);
    p.lerp(e, b);
    p.addScaledVector(o.up, Math.sin(b * Math.PI) * 0.05).addScaledVector(o.fwd, -0.16 * Math.sin(c * Math.PI)); // steps back a little while the cover swings
    g.position.copy(p);
    g.quaternion.copy(q);
    const closed = c <= 0;
    shut.visible = closed;
    open.visible = !closed;
    const B = Math.min(0.017, st.t * 0.2);
    if (closed) {
      shut.scale.set(lerp(1, (W + 0.012) / st.d, b), lerp(o.sh / st.h, (H + 0.02) / st.h, b), lerp(o.st / st.t, (T + BT) / st.t, b));
      shut.position.x = -B * b;
      return;
    }
    // the cover opens and the pages part
    const tr = lerp(T - BT, PT, c),
      tl = PT * c,
      gut = 0.085 * W,
      k = ease(c * 1.3);
    front.rotation.y = -Math.PI * c;
    front.position.set(0, 0, lerp(T / 2, -T / 2, c));
    setBlock(right, -T / 2 + BT / 2, tr, 1, 0.017 * k, gut);
    left.visible = tl > 0.0005;
    setBlock(left, -BT / 2, tl, -1, 0.017 * k * (tl / PT), gut);
    const P = spine.geometry.attributes.position,
      flat = ease(c * 1.6);
    spine.userData.u.forEach((v, i) => {
      P.setX(i, lerp(-B * (1 - v * v), v * 0.02, flat));
      P.setZ(i, lerp((v * (T + BT)) / 2, -T / 2 - BT / 2 - 0.0005, flat));
    });
    P.needsUpdate = true;
    spine.geometry.computeVertexNormals();

    leaves.forEach((leaf, i) => {
      // a leaf never overtakes the cover
      const f = ease((s - 0.6 - i * 0.045) / 0.24),
        sh = shadows[i],
        limit = Math.PI * c * 0.96;
      leaf.visible = sh.visible = f > 0.003 && f < 0.997 && s < 0.985;
      if (!leaf.visible) return;
      const { geo, u } = leaf.userData,
        Q = geo.attributes.position,
        N = 22,
        step = (W - 0.002) / N,
        th = Math.min(Math.PI * f, limit),
        amp = Math.sin(th);
      let minX = 0,
        maxX = 0;
      for (let row = 0; row <= 6; row++) {
        const v = row / 6 - 0.5,
          lead = th - 0.22 * amp * v; // the lower corner leads
        let X = 0,
          Z = 0;
        for (let j = 0; j <= N; j++) {
          if (j) {
            const an = THREE.MathUtils.clamp(lead + amp * (0.95 - 2.1 * ((j - 0.5) / N)), 0, limit);
            X += Math.cos(an) * step;
            Z += Math.sin(an) * step;
          }
          const idx = row * (N + 1) + j,
            qx = Math.max(0, 1 - Math.abs(X) / gut),
            tip = Math.max(0, 1 - (u[idx] * (W - 0.002)) / gut);
          Q.setX(idx, X);
          Q.setZ(idx, ZTOP - 0.017 * Math.max(qx * qx, tip * tip * 0.4) + Z * LIFT + 0.0009 + i * 0.0002);
          minX = Math.min(minX, X);
          maxX = Math.max(maxX, X);
        }
      }
      Q.needsUpdate = true;
      geo.computeVertexNormals();
      const lo = minX * 1.08 - 0.012,
        hi = maxX * 1.08 + 0.012;
      sh.scale.x = (hi - lo) * (th > Math.PI / 2 ? -1 : 1);
      sh.material.side = THREE.DoubleSide;
      sh.position.x = (lo + hi) / 2 + (th > Math.PI / 2 ? -0.012 : 0.012);
      sh.material.opacity = 0.34 * amp;
    });
  };
  return {
    g,
    build,
    cover,
    pose,
    get zTop() {
      return ZTOP;
    },
    size: () => [W, H],
  };
}
