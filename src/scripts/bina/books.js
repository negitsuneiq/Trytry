// The shelf: bound course books (each one separate and selectable) and the objects that fill the rest of it.
// Coordinates: origin on the shelf's axis, at floor level. a = 0 faces -z, +a turns to +x; point = (r sin a, y, -r cos a).
import * as THREE from 'three';
import { at as asset } from './assets.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js';
import { rng, hash, print } from './art.js';

export const RF = 3.75,
  BOARDS = [0.3, 0.86, 1.42, 1.98, 2.54];
const COURSE_ROWS = [2, 3, 1],
  MAXARC = 3.6,
  AIM = 2.25,
  PPM = 1100;
export const SERIF = '"STIX Two Text Variable", Georgia, serif';
const url = (f) => asset('book/' + f);
const clamp = THREE.MathUtils.clamp,
  lerp = THREE.MathUtils.lerp;
export const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
export const texOf = (c, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

// ---- shared textures ----
let kitP;
export const kit = { img: {}, n: {} };
export function loadKit(manager) {
  return (kitP ??= (async () => {
    const il = new THREE.ImageLoader(manager),
      tl = new THREE.TextureLoader(manager);
    await Promise.all(
      ['bez', 'deri'].flatMap((k) => [
        il.loadAsync(url(k + '.jpg')).then((i) => (kit.img[k] = i)),
        tl.loadAsync(url(k + '_n.jpg')).then((t) => {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = 4;
          t.channel = 1;
          kit.n[k] = t;
        }),
      ]),
    );
    await document.fonts?.load(`600 32px "STIX Two Text Variable"`).catch(() => {});
    return kit;
  })());
}

// ---- binding style: derived from the course data alone, so the shelved and the open book look the same ----
// a muted, earthy counterpart for each topic
const TINT = [
  '#1a1715',
  '#35262f',
  '#4f2225',
  '#73351f',
  '#76572a',
  '#a8905f',
  '#4e4c2a',
  '#2e3a29',
  '#1c2c27',
  '#27433f',
  '#2b3b4a',
  '#1c2130',
  '#4a5056',
  '#554a53',
  '#8a6553',
  '#591f18',
  '#321a16',
];
const NEUTRAL = ['#c3b290', '#362217', '#181513', '#b29b74', '#5a3f2a'];
const FOIL = { gold: ['#e9c87c', 0.34, 0.8], white: ['#ece3cd', 0.45, 0.15], ink: ['#261a10', 0.55, 0] };
export const lum = (c) => {
  const n = parseInt(c.slice(1), 16);
  return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
};
export const shade = (c, f) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      clamp(Math.round(parseInt(c.slice(i, i + 2), 16) * f), 0, 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const inkOn = (c, r) => (lum(c) > 0.42 ? 'ink' : r < 0.8 ? 'gold' : 'white');
const meas = canvas(8, 8).getContext('2d');
const font = (s, w = 600) => `${w} ${s}px ${SERIF}`;
const COND = 0.86;

// breaks words into lines of width L
function wrap(g, t, L) {
  const out = [''];
  for (const q of t.split(/\s+/)) {
    const n = (out.at(-1) + ' ' + q).trim();
    if (g.measureText(n).width * COND > L && out.at(-1)) out.push(q);
    else out[out.length - 1] = n;
  }
  return out;
}

const styles = new Map();
export function styleOf(k) {
  let st = styles.get(k.s);
  if (st) return st;
  const r = rng(hash(k.s || k.t)),
    topic = k.p?.[0] ?? 0;
  const long = k.t.length > 58;
  const h = clamp(0.335 + 0.11 * Math.sqrt((k.g || 40) / 1200) + r() * 0.025 + (long ? 0.07 : k.t.length > 34 ? 0.025 : 0), 0.33, 0.46);
  meas.font = font(32);
  const lines = wrap(meas, k.t, (h - 0.11) * 1000).length; // at 0.032 m type
  const t = clamp(Math.max(0.05 + 0.0075 * Math.sqrt(k.d?.length || 1) + r() * 0.012, lines * 0.033 + 0.016), 0.058, 0.135);
  const kind = r(),
    neutral = r() < 0.34;
  const base = shade(neutral ? NEUTRAL[Math.floor(r() * NEUTRAL.length)] : TINT[topic], 0.84 + r() * 0.3);
  const binding = kind < 0.3 ? 'leather' : kind < 0.72 ? 'cloth' : 'label';
  let label = null;
  if (neutral)
    label = shade(TINT[topic], 0.95); // the topic colour stays, as the label
  else if (binding === 'label') label = lum(base) > 0.42 ? '#3a2418' : '#dccfb0';
  else if (binding === 'leather') label = r() < 0.5 ? '#1e1713' : shade(base, 0.68);
  const ink = inkOn(label || base, r());
  styles.set(
    k.s,
    (st = {
      t,
      h,
      d: 0.242 + r() * 0.03,
      base,
      label,
      ink,
      binding,
      mat: binding === 'leather' ? 'deri' : 'bez',
      rough: binding === 'leather' ? 0.48 : 0.8,
      seed: hash(k.s + 'x'),
    }),
  );
  return st;
}

// ---- painting the atlas: g colour, o (R unused, G roughness, B metal) ----
export const orm = (rough, metal) => `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`;
export function cloth(g, o, x, y, w, h, col, mat, rough, scale = 1) {
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
  const img = kit.img[mat];
  if (img) {
    const p = g.createPattern(img, 'repeat');
    p.setTransform(new DOMMatrix().scale(scale * (mat === 'deri' ? 0.7 : 0.55)));
    g.save();
    g.globalCompositeOperation = 'soft-light';
    g.fillStyle = p;
    g.fillRect(x, y, w, h);
    if (mat === 'bez') {
      g.globalAlpha = 0.45;
      g.fillRect(x, y, w, h);
    }
    g.restore();
  }
  o.fillStyle = orm(rough, 0);
  o.fillRect(x, y, w, h);
}
// wear: sun fading, stains, rubbing at head and tail
export function wear(g, x, y, w, h, r, amount = 1) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  for (let i = 0; i < 7; i++) {
    const cx = x + r() * w,
      cy = y + r() * h,
      R = 20 + r() * w,
      q = g.createRadialGradient(cx, cy, 0, cx, cy, R),
      c = r() < 0.5 ? '255,236,200' : '20,10,4';
    q.addColorStop(0, `rgba(${c},${0.09 * amount})`);
    q.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = q;
    g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  }
  for (let i = 0; i < 260 * amount; i++) {
    const e = r(),
      px = e < 0.6 ? x + r() * w : e < 0.8 ? x + r() * r() * 9 : x + w - r() * r() * 9,
      py = e < 0.6 ? (r() < 0.5 ? y + r() * r() * r() * 30 : y + h - r() * r() * r() * 30) : y + r() * h;
    g.fillStyle = `rgba(214,188,150,${0.08 + r() * 0.3})`;
    g.fillRect(px, py, 0.8 + r() * 2.6, 0.8 + r() * 2);
  }
  g.restore();
}
const rules = (g, o, x, y, w, col, rough, metal, list) => {
  for (const [dy, th] of list) {
    g.fillStyle = col;
    g.fillRect(x, y + dy, w, th);
    o.fillStyle = orm(rough, metal);
    o.fillRect(x, y + dy, w, th);
  }
};

export const bandsOf = (st) => (st.binding === 'leather' ? [0.085, 0.79] : []); // fraction from the top

// spine: (x, y) top left, w x h pixels; ppm = pixels per metre
export function paintSpine(g, o, x, y, w, h, k, st, ppm) {
  const r = rng(st.seed),
    m = ppm / 1000,
    [fc, fr, fm] = FOIL[st.ink];
  const gilt = lum(st.base) > 0.42 ? '#5a4022' : '#c9a662',
    gm = lum(st.base) > 0.42 ? 0.1 : 0.75;
  cloth(g, o, x, y, w, h, st.base, st.mat, st.rough, m);
  // soft light of the rounded spine, and the joints
  const l = g.createLinearGradient(x, 0, x + w, 0);
  [
    [0, 'rgba(0,0,0,.32)'],
    [0.07, 'rgba(0,0,0,.42)'],
    [0.13, 'rgba(255,235,205,.07)'],
    [0.5, 'rgba(255,235,205,.05)'],
    [0.87, 'rgba(0,0,0,0)'],
    [0.93, 'rgba(0,0,0,.42)'],
    [1, 'rgba(0,0,0,.3)'],
  ].forEach(([a, c]) => l.addColorStop(a, c));
  g.fillStyle = l;
  g.fillRect(x, y, w, h);
  wear(g, x, y, w, h, r, 1);
  let z0 = 0.026,
    z1 = st.h - 0.07; // title area (m, from the top)
  if (st.binding === 'leather') {
    for (const b of bandsOf(st)) {
      const by = y + b * h;
      g.fillStyle = 'rgba(0,0,0,.28)';
      g.fillRect(x, by + 6 * m, w, 4 * m);
      g.fillStyle = 'rgba(255,230,200,.14)';
      g.fillRect(x, by - 7 * m, w, 5 * m);
      rules(g, o, x, by, w, gilt, 0.38, gm, [
        [-11 * m, 2 * m],
        [11 * m, 2 * m],
      ]);
    }
    z0 = 0.085 * st.h + 0.016;
    z1 = 0.79 * st.h - 0.016;
  } else if (st.binding === 'cloth') {
    rules(g, o, x + w * 0.1, y, w * 0.8, gilt, 0.4, gm, [
      [15 * m, 3 * m],
      [22 * m, 1.5 * m],
      [h - 70 * m, 2 * m],
    ]);
    z0 = 0.032;
  } else
    rules(g, o, x + w * 0.1, y, w * 0.8, gilt, 0.4, gm, [
      [14 * m, 2 * m],
      [h - 13 * m, 2 * m],
    ]);
  // label
  let ty = y + z0 * ppm,
    th = (z1 - z0) * ppm;
  if (st.label) {
    const lx = x + w * 0.09,
      lw = w * 0.82;
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(lx, ty + 1, lw, th + 1.5);
    cloth(g, o, lx, ty, lw, th, st.label, st.binding === 'label' ? 'bez' : st.mat, st.binding === 'label' ? 0.85 : st.rough, m);
    wear(g, lx, ty, lw, th, r, 0.45);
    if (st.binding !== 'label') {
      rules(g, o, lx + 3, ty, lw - 6, gilt, 0.38, gm, [
        [4 * m, 1.5 * m],
        [th - 5.5 * m, 1.5 * m],
      ]);
    }
    ty += 8 * m;
    th -= 16 * m;
  }
  // title: the largest type that fits, up to 4 lines, shortened only as a last resort
  const L = th - 4 * m,
    W = w * (st.label ? 0.76 : 0.82);
  let s = Math.round(43 * m),
    lines;
  for (; s >= 30 * m; s--) {
    g.font = font(s);
    lines = wrap(g, k.t, L);
    if (lines.length * s * 1.02 <= W && lines.every((q) => g.measureText(q).width * COND <= L * 1.02)) break;
  }
  if (s < 30 * m) {
    s = Math.round(30 * m);
    g.font = font(s);
    lines = wrap(g, k.t, L);
    const max = Math.max(1, Math.floor(W / (s * 1.02)));
    if (lines.length > max) {
      let last = lines.slice(max - 1).join(' ');
      while (g.measureText(last + '…').width * COND > L && last.length > 3) last = last.slice(0, -1);
      lines = [...lines.slice(0, max - 1), last.replace(/[\s,:;]+$/, '') + '…'];
    }
  }
  const put = (ctx, col) => {
    ctx.save();
    ctx.translate(x + w / 2, ty + th / 2);
    ctx.rotate(Math.PI / 2);
    ctx.scale(COND, 1);
    ctx.font = font(s);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = col;
    lines.forEach((q, i) => ctx.fillText(q, 0, (i - (lines.length - 1) / 2) * s * 1.02 + s * 0.04, L / COND));
    ctx.restore();
  };
  g.save();
  g.shadowColor = st.ink === 'ink' ? 'rgba(255,240,210,.35)' : 'rgba(0,0,0,.55)';
  g.shadowOffsetY = 1;
  g.shadowOffsetX = 1;
  put(g, fc);
  g.restore();
  put(o, orm(fr, fm));
  // course code at the tail
  if (k.k) {
    const cutAt = k.k.length > 7 ? k.k.search(/[ -]/) : -1;
    const parts = cutAt > 0 ? [k.k.slice(0, cutAt), k.k.slice(cutAt + 1)] : [k.k];
    let cs = Math.round((parts.length > 1 ? 24 : 28) * m);
    g.font = font(cs);
    while (cs > 9 * m && parts.some((p) => g.measureText(p).width > w * 0.66)) g.font = font(--cs);
    const fy = y + h - 38 * m,
      col = st.binding === 'label' || st.label ? FOIL[inkOn(st.base, 0)] : FOIL[st.ink];
    for (const [ctx, c] of [
      [g, col[0]],
      [o, orm(col[1], col[2])],
    ]) {
      ctx.save();
      ctx.font = font(cs);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = c;
      parts.forEach((p, i) => ctx.fillText(p, x + w / 2, fy + (i - (parts.length - 1) / 2) * cs, w * 0.68));
      ctx.restore();
    }
  }
}

// page edge (leaf lines along x)
export function paintPaper(g, o, x, y, w, h, seed = 3) {
  const r = rng(seed);
  g.fillStyle = '#ab9470';
  g.fillRect(x, y, w, h);
  for (let i = 0; i < w; i += 1) {
    const v = r();
    g.fillStyle = v < 0.5 ? `rgba(92,66,36,${0.05 + r() * 0.3})` : `rgba(255,244,220,${r() * 0.3})`;
    g.fillRect(x + i, y, 1, h);
  }
  o.fillStyle = orm(0.92, 0);
  o.fillRect(x, y, w, h);
}
export function paintBand(g, o, x, y, w, h, a = '#7a2a1e', b = '#d8c7a0') {
  for (let i = 0; i < w; i += 8) {
    g.fillStyle = i % 16 ? a : b;
    g.fillRect(x + i, y, 8, h);
  }
  o.fillStyle = orm(0.7, 0);
  o.fillRect(x, y, w, h);
}

// ---- binding geometry ----
// local: x thickness (+x front cover), y up, z = 0 outermost spine, -d fore edge
const grid = (out, nu, nv, f) => {
  const P = [],
    U = [],
    U1 = [],
    C = [],
    I = [];
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const v = f(i, j);
      P.push(...v[0]);
      U.push(...v[1]);
      U1.push(...v[2]);
      C.push(v[3], v[3], v[3]);
    }
  for (let j = 0; j < nv - 1; j++)
    for (let i = 0; i < nu - 1; i++) {
      const a = j * nu + i,
        b = a + 1,
        c = a + nu,
        d = c + 1;
      I.push(a, d, b, a, c, d);
    }
  const q = new THREE.BufferGeometry();
  for (const [n, d, s] of [
    ['position', P, 3],
    ['uv', U, 2],
    ['uv1', U1, 2],
    ['color', C, 3],
  ])
    q.setAttribute(n, new THREE.Float32BufferAttribute(d, s));
  q.setIndex(I);
  q.computeVertexNormals();
  out.push(q);
};
export function merge(list) {
  let nv = 0,
    ni = 0;
  for (const q of list) {
    nv += q.attributes.position.count;
    ni += q.index.count;
  }
  const g = new THREE.BufferGeometry(),
    I = new Uint32Array(ni),
    names = Object.keys(list[0].attributes);
  for (const n of names) {
    const s = list[0].attributes[n].itemSize,
      A = new Float32Array(nv * s);
    let o = 0;
    for (const q of list) {
      A.set(q.attributes[n].array, o);
      o += q.attributes[n].array.length;
    }
    g.setAttribute(n, new THREE.BufferAttribute(A, s));
  }
  let v = 0,
    i = 0;
  for (const q of list) {
    const a = q.index.array;
    for (let k = 0; k < a.length; k++) I[i + k] = a[k] + v;
    i += a.length;
    v += q.attributes.position.count;
  }
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}
// rects: rectangles in the atlas [x, y, w, h] (0..1, from the top left): spine, side, paper, band
export function bookGeo(t, h, d, rects, { bands = [], lod = false, both = false } = {}) {
  const out = [],
    b = Math.min(0.017, t * 0.2),
    BT = 0.0055,
    TILE = 0.11;
  const at = (R, u, v) => [R[0] + u * R[2], 1 - (R[1] + v * R[3])]; // v from the top
  const zs = (s) => -b * (0.55 * s * s + 0.45 * s ** 4);
  const arc = lod ? [-1, -0.6, 0, 0.6, 1] : [-1, -0.88, -0.66, -0.36, 0, 0.36, 0.66, 0.88, 1];
  const half = [
    [-t / 2, -b - 0.017, 1],
    [-t / 2 + 0.0042, -b - 0.0095, 0.55],
  ];
  const prof = [...half, ...arc.map((s) => [s * (t / 2 - 0.0012), zs(s), 1]), ...half.map(([x, z, c]) => [-x, z, c]).reverse()];
  const len = [0];
  for (let i = 1; i < prof.length; i++) len.push(len[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
  const S = len.at(-1);
  // spine (with raised leather bands)
  const ys = [[h / 2, 0]];
  if (!lod)
    for (const f of bands) {
      const y = h / 2 - f * h;
      ys.push([y + 0.007, 0], [y + 0.003, 1], [y - 0.003, 1], [y - 0.007, 0]);
    }
  ys.push([-h / 2, 0]);
  grid(out, prof.length, ys.length, (i, j) => {
    const [x, z, c] = prof[i],
      [y, bump] = ys[j],
      inner = i > 1 && i < prof.length - 2;
    return [
      [x * (1 + 0.02 * bump * inner), y, z + (inner ? 0.0028 * bump : 0)],
      at(rects.spine, len[i] / S, (h / 2 - y) / h),
      [len[i] / TILE, y / TILE],
      c,
    ];
  });
  // boards: outer face, edges, inner turn-in
  const z0 = -b - 0.017,
    side = (y, z) => at(rects.side, clamp((z0 - z) / (d + z0), 0, 1), (h / 2 - y) / h);
  const quad = (p, n, shadeV, flip) =>
    grid(out, 2, 2, (i, j) => {
      const q = flip ? p[j * 2 + (1 - i)] : p[j * 2 + i];
      return [q, side(q[1], q[2]), n(q), Array.isArray(shadeV) ? shadeV[j] : shadeV];
    });
  const zy = (q) => [q[2] / TILE, q[1] / TILE],
    xz = (q) => [q[0] / TILE, q[2] / TILE];
  for (const s of [1, -1]) {
    const x = (s * t) / 2,
      xi = s * (t / 2 - BT),
      f = s < 0;
    grid(out, 3, 2, (i, j) => {
      const z = [z0, lerp(z0, -d, 0.3), -d][s > 0 ? i : 2 - i],
        y = j ? -h / 2 : h / 2;
      return [[x, y, z], side(y, z), zy([0, y, z]), [1, 0.92, 0.7][s > 0 ? i : 2 - i]];
    });
    quad(
      [
        [x, h / 2, z0],
        [x, h / 2, -d],
        [xi, h / 2, z0],
        [xi, h / 2, -d],
      ],
      xz,
      0.95,
      !f,
    );
    if (!lod) {
      quad(
        [
          [x, -h / 2, z0],
          [x, -h / 2, -d],
          [xi, -h / 2, z0],
          [xi, -h / 2, -d],
        ],
        xz,
        0.6,
        f,
      );
      quad(
        [
          [x, h / 2, -d],
          [x, -h / 2, -d],
          [xi, h / 2, -d],
          [xi, -h / 2, -d],
        ],
        zy,
        0.6,
        !f,
      );
      quad(
        [
          [xi, h / 2, z0],
          [xi, h / 2, -d],
          [xi, h / 2 - 0.01, z0],
          [xi, h / 2 - 0.01, -d],
        ],
        zy,
        [0.55, 0.4],
        !f,
      );
    }
  }
  // top of the spine (thickness of the binding)
  const top = prof.slice(1, -1);
  grid(out, top.length, 2, (i, j) => {
    const [x, z] = top[i],
      p = [x * (j ? 1 : 0.93), h / 2, z - (j ? 0 : 0.0045)];
    return [p, at(rects.spine, len[i + 1] / S, 0.004), xz(p), j ? 0.9 : 0.65];
  });
  // page block (top, tail on request) and headband
  const w = t / 2 - BT,
    n = lod ? 3 : 7;
  for (const s of both ? [1, -1] : [1]) {
    const y = s * (h / 2 - 0.007);
    grid(out, n, 4, (i, j) => {
      const u = i / (n - 1),
        x = lerp(-w, w, u),
        za = zs(x / (t / 2)) - 0.0048,
        z = lerp(za, -d + 0.008, [0, 0.14, 0.6, 1][s > 0 ? 3 - j : j]);
      return [
        [x, y, z],
        at(rects.paper, 0.02 + u * clamp(t / 0.14, 0.2, 0.96), [0, 0.14, 0.6, 1][s > 0 ? 3 - j : j]),
        [0, 0],
        [0.62, 0.92, 0.85, 0.72][s > 0 ? 3 - j : j],
      ];
    });
  }
  if (!lod) {
    const y = h / 2 - 0.007;
    grid(out, n, 3, (i, j) => {
      const x = lerp(w, -w, i / (n - 1)),
        za = zs(x / (t / 2)) - 0.0048;
      return [[x, y + (j === 1 ? 0.0042 : 0), za - [0, 0.0028, 0.0062][j]], at(rects.band, i / (n - 1), j / 2), [0, 0], [0.7, 1, 0.8][j]];
    });
  }
  return merge(out);
}

// ---- atlas of the course books ----
export function courseAtlas(items, W = 4096) {
  const ROW = 512,
    cells = [];
  let x = 260,
    y = 0;
  for (const it of items) {
    const sw = Math.round((it.st.t + 0.012) * PPM),
      side = 40;
    if (x + sw + side + 12 > W) {
      x = 0;
      y += ROW;
    }
    cells.push({ x, y: y + 2, sw, sh: Math.round(it.st.h * PPM), side });
    x += sw + side + 14;
  }
  const H = THREE.MathUtils.ceilPowerOfTwo(y + ROW),
    c = canvas(W, H),
    cm = canvas(W / 2, H / 2),
    g = c.getContext('2d'),
    o = cm.getContext('2d');
  o.scale(0.5, 0.5);
  paintPaper(g, o, 0, 0, 200, 400);
  paintBand(g, o, 0, 420, 200, 60);
  const R = (px, py, w, h) => [px / W, py / H, w / W, h / H];
  items.forEach((it, i) => {
    const q = cells[i],
      st = it.st;
    paintSpine(g, o, q.x, q.y, q.sw, q.sh, it.k, st, PPM);
    const sx = q.x + q.sw + 4;
    cloth(g, o, sx, q.y, q.side, q.sh, st.binding === 'label' && !st.label ? shade(st.base, 0.9) : st.base, st.mat, st.rough);
    wear(g, sx, q.y, q.side, q.sh, rng(st.seed + 1), 0.7);
    it.rects = {
      spine: R(q.x + 0.5, q.y + 0.5, q.sw - 1, q.sh - 1),
      side: R(sx + 1, q.y + 1, q.side - 2, q.sh - 2),
      paper: R(1, 1, 198, 398),
      band: R(1, 421, 198, 58),
    };
  });
  return { map: texOf(c), orm: texOf(cm, false) };
}
export function bookMaterial(atlas, mat) {
  return new THREE.MeshStandardMaterial({
    map: atlas.map,
    roughnessMap: atlas.orm,
    metalnessMap: atlas.orm,
    roughness: 1,
    metalness: 1,
    normalMap: kit.n[mat],
    normalScale: new THREE.Vector2(0.7, 0.7),
    vertexColors: true,
    emissive: '#fff',
    emissiveMap: atlas.map,
    emissiveIntensity: 0.035,
  });
}

// ---- filler: old volumes, lying stacks, pots, frames, plaster models ----
const at = (s, r, y) => new THREE.Vector3(r * Math.sin(s / RF), y, -r * Math.cos(s / RF));
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  ONE = new THREE.Vector3(1, 1, 1);
const set = (q, s, r, y, rz = 0, ry = 0, rx = 0) => q.applyMatrix4(M.compose(at(s, r, y), Q.setFromEuler(E.set(rx, ry - s / RF, rz, 'YXZ')), ONE));
const tinted = (q, col, jitter = 0, seed = 1) => {
  const c = new THREE.Color(col),
    r = rng(seed),
    n = q.attributes.position.count,
    A = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const f = 1 + (r() - 0.5) * jitter;
    A.set([c.r * f, c.g * f, c.b * f], i * 3);
  }
  q.setAttribute('color', new THREE.BufferAttribute(A, 3));
  return q;
};
const plain = (q) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', q.attributes.position);
  g.setAttribute('normal', q.attributes.normal);
  g.setIndex(q.index || [...Array(q.attributes.position.count).keys()]);
  return g;
};

function fillerAtlas() {
  const W = 2048,
    H = 1024,
    c = canvas(W, H),
    cm = canvas(W / 2, H / 2),
    g = c.getContext('2d'),
    o = cm.getContext('2d'),
    r = rng(77);
  o.scale(0.5, 0.5);
  const cols = ['#382217', '#1a1512', '#b7a684', '#6b3321', '#3e3b23', '#1f2430', '#513520', '#281a13', '#7d684a', '#411c18', '#a99b7e', '#2b2924'];
  const R = (x, y, w, h) => [x / W, y / H, w / W, h / H],
    V = [];
  paintPaper(g, o, 0, 0, 120, 480, 9);
  paintBand(g, o, 0, 500, 120, 40, '#4b3a24', '#b9a57e');
  for (let i = 0; i < 36; i++) {
    const x = 140 + (i % 18) * 105,
      y = i < 18 ? 0 : 512,
      col = shade(cols[i % cols.length], 0.82 + r() * 0.3),
      mat = r() < 0.35 ? 'deri' : 'bez',
      w = 62,
      h = 480;
    cloth(g, o, x, y, w, h, col, mat, mat === 'deri' ? 0.5 : 0.85);
    const l = g.createLinearGradient(x, 0, x + w, 0);
    [
      [0, 0.35],
      [0.08, 0.4],
      [0.2, 0],
      [0.8, 0],
      [0.92, 0.4],
      [1, 0.3],
    ].forEach(([a, v]) => l.addColorStop(a, `rgba(0,0,0,${v})`));
    g.fillStyle = l;
    g.fillRect(x, y, w, h);
    const style = Math.floor(r() * 5),
      gold = lum(col) > 0.42 ? '#4a3420' : '#a98c54';
    if (style === 0)
      rules(g, o, x, y, w, gold, 0.42, 0.6, [
        [30, 4],
        [42, 2],
        [h - 44, 2],
        [h - 34, 4],
      ]);
    if (style === 1)
      rules(g, o, x, y, w, gold, 0.42, 0.6, [
        [60, 2],
        [140, 2],
        [330, 2],
        [410, 2],
      ]);
    if (style === 2 || style === 3) {
      const ly = y + 50 + r() * 60,
        lh = 60 + r() * 80;
      g.fillStyle = lum(col) > 0.42 ? '#4a2c1c' : style === 2 ? '#c4b08a' : '#2a1b14';
      g.fillRect(x + 6, ly, w - 12, lh);
      rules(g, o, x + 8, ly, w - 16, gold, 0.42, 0.6, [
        [5, 2],
        [lh - 7, 2],
      ]);
    }
    wear(g, x, y, w, h, r, 1.6);
    cloth(g, o, x + w + 6, y, 28, h, col, mat, mat === 'deri' ? 0.5 : 0.85);
    wear(g, x + w + 6, y, 28, h, r, 0.8);
    V.push({ spine: R(x + 1, y + 1, w - 2, h - 2), side: R(x + w + 8, y + 2, 24, h - 4), paper: R(1, 1, 118, 478), band: R(1, 501, 118, 38) });
  }
  return { atlas: { map: texOf(c), orm: texOf(cm, false) }, V };
}

function drawings() {
  const c = canvas(1024, 320),
    g = c.getContext('2d');
  [
    [2, 11],
    [5, 6],
    [8, 9],
    [2, 21],
  ].forEach(([topic, seed], i) => {
    const a = canvas(200, 200);
    print(a, topic, seed, 0, 14, 14, 172, 0.5, 0.3);
    g.fillStyle = '#bfae8c';
    g.fillRect(i * 256, 0, 256, 320);
    g.save();
    g.filter = 'grayscale(1) contrast(1.1)';
    g.globalCompositeOperation = 'multiply';
    g.drawImage(a, i * 256 + 40, 48, 176, 176);
    g.restore();
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = '#d9b98a';
    g.fillRect(i * 256, 0, 256, 320);
    g.restore();
    g.fillStyle = 'rgba(60,40,20,.55)';
    g.fillRect(i * 256 + 88, 252, 80, 3);
    g.fillRect(i * 256 + 104, 264, 48, 2);
  });
  return texOf(c);
}

function plasterModel(kind) {
  const P = (f, u, v) => new ParametricGeometry(f, u, v);
  const both = (f, u, v, th) => [
    P(f, u, v),
    P(
      (a, b, p) => {
        f(1 - a, b, p);
        p.y -= th;
      },
      u,
      v,
    ),
  ];
  const parts = [];
  if (kind === 0) parts.push(new THREE.IcosahedronGeometry(0.075).rotateX(0.55).translate(0, 0.085, 0));
  if (kind === 1) parts.push(new THREE.TorusKnotGeometry(0.052, 0.016, 90, 10, 2, 3).translate(0, 0.09, 0));
  if (kind === 2)
    for (const q of both(
      (u, v, p) => {
        const x = u * 2 - 1,
          z = v * 2 - 1;
        p.set(x * 0.08, 0.08 + (x * x - z * z) * 0.045, z * 0.08);
      },
      14,
      14,
      0.008,
    ))
      parts.push(q);
  if (kind === 3)
    parts.push(
      new THREE.LatheGeometry(
        [...Array(13).keys()].map((i) => {
          const y = (i / 12) * 2 - 1;
          return new THREE.Vector2(0.038 * Math.cosh(y * 1.1), 0.075 + y * 0.07);
        }),
        24,
      ),
    );
  if (kind === 4) for (const s of [1, -1]) parts.push(new THREE.TetrahedronGeometry(0.085).scale(s, s, s).translate(0, 0.085, 0));
  if (kind === 5)
    parts.push(
      P(
        (u, v, p) => {
          const a = u * Math.PI * 2,
            w = (v - 0.5) * 0.055;
          p.set((0.072 + w * Math.cos(a / 2)) * Math.cos(a), 0.09 + w * Math.sin(a / 2), (0.072 + w * Math.cos(a / 2)) * Math.sin(a));
        },
        60,
        4,
      )
        .rotateX(0.6)
        .translate(0, 0.02, -0.02),
      P(
        (u, v, p) => {
          const a = (1 - u) * Math.PI * 2,
            w = (v - 0.5) * 0.055;
          p.set((0.072 + w * Math.cos(a / 2)) * Math.cos(a), 0.086 + w * Math.sin(a / 2), (0.072 + w * Math.cos(a / 2)) * Math.sin(a));
        },
        60,
        4,
      )
        .rotateX(0.6)
        .translate(0, 0.02, -0.02),
    );
  return { parts: parts.map(plain), stem: new THREE.CylinderGeometry(0.042, 0.052, 0.022, 18).translate(0, 0.011, 0) };
}

async function makeFiller(manager) {
  const gltf = await new GLTFLoader(manager).loadAsync(url('kap.glb'));
  const pots = {};
  gltf.scene.traverse((o) => {
    if (o.isMesh) {
      o.updateWorldMatrix(true, false);
      pots[o.name.replace(/\.\d+$/, '')] = plain(o.geometry.clone().applyMatrix4(o.matrixWorld));
    }
  });
  // wooden bowl, turned (outside, rim, inside)
  pots.bowl = plain(
    new THREE.LatheGeometry(
      [
        [0, 0],
        [0.07, 0],
        [0.085, 0.008],
        [0.125, 0.04],
        [0.15, 0.082],
        [0.146, 0.092],
        [0.137, 0.085],
        [0.11, 0.045],
        [0.07, 0.022],
        [0, 0.018],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      30,
    ),
  );
  const { atlas, V } = fillerAtlas(),
    r = rng(4242);
  const lists = { book: [], clay: [], plaster: [], art: [] },
    items = [];
  let cur;
  const add = (mat, q) => lists[mat].push({ q, item: cur });
  const begin = (row, s0, s1) => (cur = items.push({ row, s0, s1 }) - 1);
  const book = (t, h, d, v, opt) => bookGeo(t, h, d, V[v], { lod: true, ...opt });
  const clay = ['#2e1b11', '#1e140f', '#4a2817', '#171311', '#38261a', '#553622'];
  const pot = (name, s, x, y, rr, scale) =>
    add(
      'clay',
      set(tinted(pots[name].clone().scale(scale, scale, scale), clay[Math.floor(r() * clay.length)], 0.18, items.length), x, rr, y, 0, r() * 6),
    );
  const POTS = [
    ['ceramic_vase_01', 0.62, 0.11],
    ['ceramic_vase_02', 0.75, 0.14],
    ['ceramic_vase_04', 0.68, 0.11],
    ['jug_01', 0.95, 0.26],
    ['bowl', 0.72, 0.22],
    ['ceramic_vase_02', 0.42, 0.09],
  ];
  // fixed places of the plaster models: (row, arc)
  const fixed = [
    [4, -1.25],
    [0, 0.55],
    [4, 1.7],
    [2, 2.55],
    [3, -2.55],
    [1, 2.95],
  ].map(([row, s], k) => ({ row, s, k }));
  let artN = 0;
  BOARDS.forEach((y, row) => {
    let s = -72 * (Math.PI / 180) * RF + 0.03,
      last = '';
    const end = 86 * (Math.PI / 180) * RF;
    while (s < end - 0.1) {
      const f = fixed.find((m) => m.row === row && !m.done && s > m.s - 0.12);
      if (f) {
        f.done = true;
        const w = 0.2;
        begin(row, s, s + w);
        const m = plasterModel(f.k),
          rr = RF + 0.14,
          sc = 1.08;
        for (const q of m.parts) add('plaster', set(tinted(q.scale(sc, sc, sc), '#cfc5b1', 0.04, f.k), s + w / 2, rr, y + 0.022, 0, 0.5));
        add('clay', set(tinted(plain(m.stem), '#33231a'), s + w / 2, rr, y));
        s += w + 0.08 + r() * 0.18;
        last = 'm';
        continue;
      }
      let roll = r(),
        w = 0;
      if (roll < 0.46) {
        // a standing run
        const n = 3 + Math.floor(r() * 8),
          h0 = 0.3 + r() * 0.1,
          rr = RF + 0.045 + r() * 0.05;
        const list = [...Array(n)].map(() => ({
          t: 0.024 + r() * r() * 0.05,
          h: clamp(h0 + (r() - 0.5) * 0.09, 0.24, 0.45),
          v: Math.floor(r() * V.length),
        }));
        w = list.reduce((a, b) => a + b.t + 0.0015, 0);
        const leanEnd = r() < 0.45,
          hl = list.at(-1).h,
          gap = 0.035 + r() * 0.07;
        if (s + w + (leanEnd ? gap + 0.05 : 0) > end) break;
        begin(row, s, s + w + (leanEnd ? gap + 0.045 : 0));
        let x = s;
        for (const b of list) {
          add('book', set(book(b.t, b.h, 0.2 + r() * 0.05, b.v), x + b.t / 2, rr + r() * 0.012, y + b.h / 2));
          x += b.t + 0.0015;
        }
        if (leanEnd) {
          const t = 0.028 + r() * 0.02,
            h = Math.min(0.42, hl * (0.9 + r() * 0.12)),
            th = Math.asin(Math.min(0.5, gap / Math.min(h, hl)));
          const cx = x + gap + (t / 2) * (Math.cos(th) - 1) - (h / 2) * Math.sin(th) + t / 2;
          add(
            'book',
            set(book(t, h, 0.21, Math.floor(r() * V.length), { both: true }), cx, rr, y + (h / 2) * Math.cos(th) + (t / 2) * Math.sin(th), th),
          );
          w += gap + 0.045;
        }
      } else if (roll < 0.66 && last !== 's') {
        // a lying stack
        const n = 2 + Math.floor(r() * 4),
          len = 0.24 + r() * 0.1;
        w = len + 0.03;
        if (s + w > end) break;
        begin(row, s, s + w);
        let top = y;
        const rr = RF + 0.05 + r() * 0.04;
        for (let i = 0; i < n; i++) {
          const t = 0.022 + r() * 0.03,
            l = len * (1 - i * 0.05 - r() * 0.08);
          add(
            'book',
            set(
              book(t, l, 0.2 + r() * 0.06, Math.floor(r() * V.length), { both: true }),
              s + w / 2 + (r() - 0.5) * 0.025,
              rr + r() * 0.02,
              top + t / 2,
              Math.PI / 2,
              (r() - 0.5) * 0.12,
            ),
          );
          top += t + 0.0004;
        }
        if (r() < 0.35 && top - y < 0.2) {
          const small = r() < 0.5;
          pot(small ? 'bowl' : 'ceramic_vase_02', s + w / 2, s + w / 2, top, rr + 0.1, small ? 0.5 : 0.36);
        }
        last = 's';
      } else if (roll < 0.88) {
        const [name, sc, width] = POTS[Math.floor(r() * POTS.length)],
          scale = sc * (0.82 + r() * 0.3);
        w = width * (scale / sc) + 0.03;
        if (s + w > end) break;
        begin(row, s, s + w);
        pot(name, s, s + w / 2, y, RF + 0.13 + r() * 0.07, scale);
        last = 'p';
      } else if (roll < 0.95 && last !== 'f') {
        const fw = 0.17 + r() * 0.06,
          fh = fw * (1.18 + r() * 0.2),
          rr = RF + 0.27,
          tilt = -0.09,
          k = artN++ % 4;
        w = fw + 0.02;
        if (s + w > end) break;
        begin(row, s, s + w);
        const b = 0.014,
          put = (q) => q.translate(0, fh / 2, 0);
        for (const [bw, bh, px, py] of [
          [fw, b, 0, fh / 2 - b / 2],
          [fw, b, 0, -fh / 2 + b / 2],
          [b, fh - 2 * b, fw / 2 - b / 2, 0],
          [b, fh - 2 * b, -fw / 2 + b / 2, 0],
        ])
          add(
            'clay',
            set(
              tinted(plain(put(new THREE.BoxGeometry(bw, bh, 0.02).translate(px, py, 0))), '#2b1a0f', 0.1, k),
              s + w / 2,
              rr,
              y + 0.001,
              0,
              0,
              tilt,
            ),
          );
        const q = new THREE.PlaneGeometry(fw - 2 * b, fh - 2 * b),
          uv = q.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, (k + uv.getX(i)) / 4);
        add('art', set(put(q), s + w / 2, rr, y + 0.001, 0, 0, tilt));
        last = 'f';
      } else w = 0.05 + r() * 0.2;
      s += w + (r() < 0.3 ? 0.18 + r() * 0.32 : 0.025 + r() * 0.09);
    }
  });

  const mats = {
    book: bookMaterial(atlas, 'bez'),
    clay: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46 }),
    plaster: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, flatShading: true }),
    art: new THREE.MeshStandardMaterial({ map: drawings(), roughness: 0.75 }),
  };
  const group = new THREE.Group(),
    parts = [];
  for (const [name, list] of Object.entries(lists)) {
    if (!list.length) continue;
    const geo = merge(list.map((e) => e.q)),
      full = geo.index.array.slice(),
      ranges = [];
    let i = 0;
    for (const e of list) {
      ranges.push([e.item, i, i + e.q.index.count]);
      i += e.q.index.count;
    }
    const mesh = new THREE.Mesh(geo, mats[name]);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.raycast = () => {};
    mesh.frustumCulled = false;
    group.add(mesh);
    parts.push({ geo, full, ranges });
  }
  // blocked[row] = [[s0, s1], ...] stretches taken by the course books
  const hide = (blocked) => {
    const vis = items.map((it) => !(blocked[it.row] || []).some(([a, b]) => it.s0 < b && it.s1 > a));
    for (const { geo, full, ranges } of parts) {
      const A = geo.index.array;
      let n = 0;
      for (const [item, a, b] of ranges)
        if (vis[item]) {
          A.set(full.subarray(a, b), n);
          n += b - a;
        }
      geo.setDrawRange(0, n);
      geo.index.needsUpdate = true;
    }
  };
  return { group, hide };
}

// ---- public interface ----
export async function makeShelfBooks(loader) {
  const manager = loader?.isLoadingManager ? loader : loader?.manager;
  await loadKit(manager);
  const filler = await makeFiller(manager);
  const group = new THREE.Group();
  group.add(filler.group);
  // the course books' shadow in one draw call: invisible boxes
  const proxy = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1).translate(0, 0, -0.5),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    200,
  );
  proxy.castShadow = true;
  proxy.frustumCulled = false;
  proxy.raycast = () => {};
  proxy.count = 0;
  group.add(proxy);
  let books = [],
    atlas = null,
    mats = null,
    locked = false;
  filler.group.traverse((o) => {
    o.castShadow = false;
  });

  const place = (m) => {
    const u = m.userData,
      a = u.a,
      th = u.lean,
      r = u.r - u.out;
    const dx = (u.t / 2) * (Math.cos(th) - 1) - (u.h / 2) * Math.sin(th),
      dy = (u.t / 2) * Math.sin(th) + (u.h / 2) * (Math.cos(th) - 1);
    m.position.set(r * Math.sin(a) + dx * Math.cos(a), u.y + dy, -r * Math.cos(a) + dx * Math.sin(a));
    m.rotation.set(0, -a, th, 'YXZ');
    proxy.setMatrixAt(u.i, M.compose(m.position, m.quaternion, new THREE.Vector3(u.t - 0.003, u.h - 0.004, u.d - 0.004)));
    proxy.instanceMatrix.needsUpdate = true;
  };

  const fill = (list, seed = 0) => {
    for (const m of books) {
      group.remove(m);
      m.geometry.dispose();
    }
    if (atlas) {
      atlas.map.dispose();
      atlas.orm.dispose();
      mats.bez.dispose();
      mats.deri.dispose();
    }
    books = [];
    const r = rng(typeof seed === 'number' ? seed + 1 : hash(String(seed)));
    const items = list.map((k) => ({ k, st: styleOf(k), gap: 0.0012 + r() * r() * 0.006, roll: r() }));
    // split into rows: in the given order, balanced
    const total = items.reduce((a, b) => a + b.st.t + b.gap, 0),
      nRows = clamp(Math.ceil(total / AIM), 1, COURSE_ROWS.length);
    const rows = [[]];
    let w = 0,
      left = total,
      hasMore = false;
    for (const it of items) {
      const need = it.st.t + it.gap,
        target = (left + w) / (nRows - rows.length + 1);
      if (rows.at(-1).length && (w + need > MAXARC - 0.06 || (rows.length < nRows && w + need / 2 > target))) {
        if (rows.length === COURSE_ROWS.length) {
          hasMore = true;
          break;
        }
        rows.push([]);
        w = 0;
      }
      rows.at(-1).push(it);
      w += need;
      left -= need;
    }
    const used = rows.flat();
    atlas = courseAtlas(used);
    mats = { bez: bookMaterial(atlas, 'bez'), deri: bookMaterial(atlas, 'deri') };
    const blocked = {};
    rows.forEach((row, n) => {
      const ri = COURSE_ROWS[n];
      let spare = MAXARC - row.reduce((a, b) => a + b.st.t + b.gap, 0);
      // a gap here and there: the next book leans on the one before
      row.forEach((it, i) => {
        it.lean = 0;
        if (i > 1 && spare > 0.06 && (it.roll < 0.09 || (i === row.length - 1 && it.roll < 0.7))) {
          const g = 0.028 + ((it.roll * 0.03) % 0.02) + r() * 0.015;
          it.gap = g;
          spare -= g;
          it.lean = Math.asin(g / Math.min(it.st.h, row[i - 1].st.h));
        }
      });
      const width = row.reduce((a, b, i) => a + b.st.t + (i ? b.gap : 0), 0);
      let s = -width / 2;
      row.forEach((it, i) => {
        const { st, k } = it;
        if (i) s += it.gap;
        const geo = bookGeo(st.t, st.h, st.d, it.rects, { bands: bandsOf(st), both: it.lean > 0 });
        const m = new THREE.Mesh(geo, mats[st.mat]);
        m.receiveShadow = true;
        m.userData = {
          i: books.length,
          k,
          a: (s + st.t / 2) / RF,
          y: BOARDS[ri] + st.h / 2,
          r: RF + 0.04 + r() * 0.012,
          out: 0,
          to: 0,
          t: st.t,
          h: st.h,
          d: st.d,
          row: ri,
          lean: it.lean,
        };
        place(m);
        group.add(m);
        books.push(m);
        s += st.t;
      });
      blocked[ri] = [[-width / 2 - 0.09, width / 2 + 0.09]];
    });
    proxy.count = books.length;
    if (!locked) {
      locked = true;
      filler.hide(blocked);
    }
    return { group, books, hasMore, filler: filler.group };
  };
  return { fill, place };
}
