// Topic colours and the two-ink pattern of each topic (order: BINA_TOPICS in src/lib/bina.ts).
const el = (tag, text = '', cls = '') => {
  const e = document.createElement(tag);
  e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const COL = [
  '#111111',
  '#5b2a86',
  '#e6007e',
  '#ff5a1f',
  '#ffb000',
  '#ffdf1b',
  '#a8d42a',
  '#00a651',
  '#00644a',
  '#00a7b5',
  '#0a7ae0',
  '#1c2fc4',
  '#8fb0ff',
  '#cbbcf7',
  '#ff9ec6',
  '#e4002b',
  '#7d1525',
];
const hash = (s) => {
  let h = 2166136261;
  for (const c of s) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const rng = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const R = {
  blue: '#0078bf',
  pink: '#ff48b0',
  yellow: '#ffe100',
  green: '#00a95c',
  orange: '#ff6c2f',
  red: '#f15060',
  violet: '#765ba7',
  teal: '#00a3ad',
};
const PAIR = [
  ['blue', 'pink'],
  ['green', 'yellow'],
  ['red', 'blue'],
  ['orange', 'blue'],
  ['yellow', 'violet'],
  ['pink', 'yellow'],
  ['teal', 'red'],
  ['green', 'orange'],
  ['violet', 'teal'],
  ['blue', 'orange'],
  ['teal', 'pink'],
  ['pink', 'blue'],
  ['violet', 'yellow'],
  ['blue', 'yellow'],
  ['red', 'yellow'],
  ['orange', 'violet'],
  ['green', 'pink'],
].map((p) => p.map((k) => R[k]));
const TAU = Math.PI * 2,
  line = (g, p, close) => {
    g.beginPath();
    p.forEach((o, i) => (i ? g.lineTo(o[0], o[1]) : g.moveTo(o[0], o[1])));
    if (close) g.closePath();
  },
  dot = (g, x, y, r) => {
    g.beginPath();
    g.arc(x, y, Math.max(0, r), 0, TAU);
    g.fill();
  };
const isP = (n) => {
  if (n < 2) return 0;
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return 0;
  return 1;
};
const G = [
  (g, r, t, A, B) => {
    let s = 96,
      x = 2,
      y = 2,
      k = 0;
    while (s > 6) {
      g.fillStyle = k % 2 ? B : A;
      g.fillRect(x, y, s, s * (k % 3 ? 1 : 0.62));
      const m = s * (0.1 + r() * 0.1);
      x += m * (1 + Math.sin(t + k) * 0.3);
      y += m;
      s -= m * 2.1;
      k++;
    }
  },
  (g, r, t, A, B) => {
    const n = 50,
      c = 100 / n,
      R1 = [30, 110, 90, 150][Math.floor(r() * 4)];
    let a = Array.from({ length: n }, () => (r() > 0.5 ? 1 : 0));
    if (R1 !== 150) a = a.map((_, i) => +(i === n >> 1 || r() > 0.96));
    for (let y = 0; y < n; y++) {
      a.forEach((v, x) => {
        if (v) {
          g.fillStyle = (x + y * 3) % 7 < 3 ? A : B;
          g.fillRect(x * c, y * c, c * 1.35, c * 1.35);
        }
      });
      a = a.map((_, i) => (R1 >> (a[(i + n - 1) % n] * 4 + a[i] * 2 + a[(i + 1) % n])) & 1);
    }
  },
  (g, r, t, A, B) => {
    const n = 7 + Math.floor(r() * 6),
      p = Array.from({ length: n }, (_, i) => [50 + 44 * Math.cos((TAU * i) / n + t * 0.12), 50 + 44 * Math.sin((TAU * i) / n + t * 0.12)]);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const k = (j - i) % 3;
        g.strokeStyle = k ? A : B;
        g.lineWidth = k ? 1 : 3.2;
        line(g, [p[i], p[j]]);
        g.stroke();
      }
    g.fillStyle = A;
    p.forEach((o) => dot(g, o[0], o[1], 5));
    g.fillStyle = B;
    p.forEach((o) => dot(g, o[0] + 1.5, o[1] + 1, 2.6));
  },
  (g, r, t, A, B) => {
    const s = 41 + Math.floor(r() * 3) * 2,
      c = 100 / s,
      o = [1, 17, 41, 1][Math.floor(r() * 4)];
    let x = 0,
      y = 0,
      dx = 0,
      dy = -1;
    for (let i = 0; i < s * s; i++) {
      const n = i + o,
        px = (x + s / 2) * c,
        py = (y + s / 2) * c;
      if (isP(n)) {
        g.fillStyle = n % 4 === 1 ? A : B;
        dot(g, px, py, c * (0.62 + 0.22 * Math.sin(t * 1.5 + i * 0.02)));
      }
      if (x === y || (x < 0 && x === -y) || (x > 0 && x === 1 - y)) [dx, dy] = [-dy, dx];
      x += dx;
      y += dy;
    }
  },
  (g, r, t, A, B) => {
    const a = -0.9 - r() * 0.8,
      n = 90;
    for (let l = 0; l < 9; l++) {
      g.strokeStyle = l % 2 ? B : A;
      g.lineWidth = 2.3;
      const k = (l - 4) * 0.34 + Math.sin(t * 0.6) * 0.14;
      for (const s of [1, -1]) {
        let on = 0;
        g.beginPath();
        for (let i = 0; i <= n * 2; i++) {
          const x = -2 + (i * 4) / (n * 2),
            v = x * x * x + a * x + k;
          if (v >= 0) {
            const X = 50 + x * 24,
              Y = 50 - s * Math.sqrt(v) * 18;
            on ? g.lineTo(X, Y) : g.moveTo(X, Y);
            on = 1;
          } else on = 0;
        }
        g.stroke();
      }
    }
  },
  (g, r, t, A, B) => {
    const n = 7 + Math.floor(r() * 9),
      k = 2 + Math.floor(r() * (n / 2 - 2)),
      L = 6;
    for (let q = 0; q < L; q++) {
      const R0 = 48 * (1 - (q / L) * 0.86);
      g.fillStyle = q % 2 ? B : A;
      const p = [];
      for (let i = 0; i < n; i++)
        p.push([
          50 + R0 * Math.cos((TAU * i * k) / n + t * 0.1 * (q % 2 ? 1 : -1)),
          50 + R0 * Math.sin((TAU * i * k) / n + t * 0.1 * (q % 2 ? 1 : -1)),
        ]);
      line(g, p, 1);
      g.fill('evenodd');
    }
  },
  (g, r, t, A, B) => {
    const K = [
      [2, 3],
      [2, 5],
      [3, 4],
      [3, 5],
      [2, 7],
      [4, 5],
      [3, 7],
    ][Math.floor(r() * 7)];
    for (const [c, w, o] of [
      [A, 8, 0],
      [B, 8, 0.28 + r() * 0.2],
    ]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      const p = [];
      for (let i = 0; i <= 360; i++) {
        const u = (TAU * i) / 360,
          R0 = 30 + 13 * Math.cos(K[1] * u + t * 0.5);
        p.push([50 + R0 * Math.cos(K[0] * u + o), 50 + R0 * Math.sin(K[0] * u + o)]);
      }
      line(g, p, 1);
      g.stroke();
    }
  },
  (g, r, t, A, B) => {
    const f = (x, y, R0, d) => {
      g.fillStyle = d % 2 ? B : A;
      dot(g, x, y, R0);
      if (d > 4 || R0 < 2.4) return;
      const n = d ? 3 : 3 + Math.floor(r() * 4),
        s = Math.sin(Math.PI / n),
        q = (R0 * s) / (1 + s),
        a = r() * 6 + t * 0.15 * (d % 2 ? 1 : -1);
      for (let i = 0; i < n; i++) f(x + (R0 - q) * Math.cos(a + (TAU * i) / n), y + (R0 - q) * Math.sin(a + (TAU * i) / n), q * 0.97, d + 1);
      const c = R0 - 2 * q;
      if (c > 2) f(x, y, c * 0.96, d + 1);
    };
    f(50, 50, 48, 0);
  },
  (g, r, t, A, B) => {
    const c = [
      [22 + r() * 20, 30 + r() * 30],
      [62 + r() * 22, 45 + r() * 35],
    ];
    g.lineWidth = 1.9;
    c.forEach((o, k) => {
      g.strokeStyle = k ? B : A;
      for (let i = 0; i < 34; i++) {
        g.beginPath();
        g.arc(o[0], o[1], (i * 3.8 + t * 3) % 130, 0, TAU);
        g.stroke();
      }
    });
  },
  (g, r, t, A, B) => {
    const a = [-1.4, -1.7, 1.5, 1.6][Math.floor(r() * 4)] + r() * 0.1 + Math.sin(t * 0.3) * 0.03,
      b = 1.6 + r() * 0.2,
      c = 1 + r() * 0.2,
      d = 0.7 + r() * 0.2;
    let x = 0.1,
      y = 0.1;
    for (let i = 0; i < 5200; i++) {
      [x, y] = [Math.sin(a * y) + c * Math.cos(a * x), Math.sin(b * x) + d * Math.cos(b * y)];
      g.fillStyle = i % 2 ? A : B;
      g.fillRect(50 + x * 22 + (i % 2 ? 0 : 1.2), 50 + y * 25, 1.1, 1.1);
    }
  },
  (g, r, t, A, B) => {
    const a = 1 + r() * 1.6,
      b = r() * 6,
      c = 0.8 + r();
    g.lineWidth = 1.7;
    for (let i = 0; i < 17; i++)
      for (let j = 0; j < 17; j++) {
        const x = i * 6.2 + 0.4,
          y = j * 6.2 + 0.4,
          q = Math.sin(x * 0.045 * a + b + t * 0.4) * 2 + Math.cos(y * 0.05 * c - t * 0.3) * 2;
        g.strokeStyle = (i + j) % 2 ? A : B;
        line(g, [
          [x - 3.4 * Math.cos(q), y - 3.4 * Math.sin(q)],
          [x + 3.4 * Math.cos(q), y + 3.4 * Math.sin(q)],
        ]);
        g.stroke();
      }
  },
  (g, r, t, A, B) => {
    const N = 8,
      p0 = r() * 3;
    for (let k = 0; k < N; k++) {
      const h = 8 + k * 12;
      g.fillStyle = k % 2 ? B : A;
      const p = [[0, 102]];
      for (let x = 0; x <= 100; x += 1) {
        let s = 0;
        for (let m = 1; m <= k * 2 + 1; m += 2) s += Math.sin(m * (x * 0.0628 * (1 + (p0 > 1.5)) + p0 + t * 0.5)) / m;
        p.push([x, h + 6 - s * 9]);
      }
      p.push([100, 102]);
      if (k < N - 1)
        for (let x = 100; x >= 0; x -= 1) {
          let s = 0;
          for (let m = 1; m <= k * 2 + 1; m += 2) s += Math.sin(m * (x * 0.0628 * (1 + (p0 > 1.5)) + p0 + t * 0.5 + 0.35)) / m;
          p.push([x, h + 14 - s * 9]);
        }
      if (k < N - 1) (p.shift(), p.splice(101, 1));
      line(g, p, 1);
      g.fill();
    }
  },
  (g, r, t, A, B) => {
    const n = 9;
    for (let k = 0; k < n; k++) {
      g.fillStyle = k % 2 ? A : B;
      const y = 6 + k * 11,
        p = [];
      for (let x = 0; x <= 100; x += 1) p.push([x, y + 5 * Math.sin((Math.PI * (k + 1) * x) / 100 + t * 0.6) * (1 + 0.5 * r() * 0)]);
      for (let x = 100; x >= 0; x -= 1) p.push([x, y + 5 - 5 * Math.sin((Math.PI * (k + 1) * x) / 100 + t * 0.6)]);
      line(g, p, 1);
      g.fill();
    }
  },
  (g, r, t, A, B) => {
    const a = 0.06 + r() * 0.04,
      b = r() * 5,
      f = (x) => 52 + 26 * Math.sin(x * a + b + t * 0.4) + 9 * Math.sin(x * a * 2.7);
    for (const [n, c] of [
      [8, A],
      [23, B],
    ]) {
      g.fillStyle = c;
      const w = 100 / n;
      for (let i = 0; i < n; i++) g.fillRect(i * w + 0.35, f((i + 0.5) * w), w - 0.7, 100);
    }
  },
  (g, r, t, A, B) => {
    const e = 0.35 + r() * 0.3,
      q = r() * 3;
    g.save();
    g.translate(50, 50);
    g.rotate(q);
    for (let i = 9; i > 0; i--) {
      g.fillStyle = i % 2 ? A : B;
      g.beginPath();
      g.ellipse(0, 0, i * 7.4, i * 7.4 * e, 0, 0, TAU);
      g.fill();
    }
    g.strokeStyle = '#111';
    g.lineWidth = 1.6;
    let x = -60,
      y = 26 * e;
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 0; i < 13; i++) {
      x *= 0.72;
      y *= -(0.86 - 0.02 * Math.sin(t));
      g.lineTo(x, y);
    }
    g.stroke();
    g.restore();
  },
  (g, r, t, A, B) => {
    g.lineWidth = 1.5;
    g.lineJoin = 'round';
    for (let k = 0; k < 22; k++) {
      g.strokeStyle = k % 2 ? A : B;
      let y = 50;
      const p = [[0, 50]];
      for (let x = 2; x <= 100; x += 2) {
        y += (r() - 0.5) * 8.6;
        p.push([x, y + Math.sin(t + k + x * 0.05) * 1.2]);
      }
      line(g, p);
      g.stroke();
    }
  },
  (g, r, t, A, B) => {
    const m = 0.3 + r() * 0.5,
      q = -m,
      n = () => (r() + r() + r() + r() - 2) * 32;
    for (let i = 0; i < 230; i++) {
      const x = n(),
        y = x * q + n() * 0.42;
      g.fillStyle = i % 2 ? A : B;
      dot(g, 50 + x * 1.15, 50 + y * 1.1, 1 + r() * 2.6);
    }
    g.save();
    g.translate(50, 50);
    g.rotate(Math.atan(q));
    g.strokeStyle = A;
    g.lineWidth = 2.2;
    for (const s of [1, 1.9]) {
      g.beginPath();
      g.ellipse(0, 0, 22 * s, 9.5 * s, 0, 0, TAU);
      g.stroke();
    }
    g.restore();
  },
];
const grain = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 180;
  const g = c.getContext('2d'),
    r = rng(7);
  g.fillStyle = '#fff';
  for (let i = 0; i < 2600; i++) g.fillRect(r() * 180, r() * 180, 1.1, 1.1);
  return c;
})();
const print = (c, t, seed, time, ox, oy, sc, mx = 0.7, my = 0.5, cut) => {
  const g = c.getContext('2d'),
    w = c.width,
    h = c.height,
    [A, B] = PAIR[t];
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  if (cut) {
    g.save();
    g.beginPath();
    g.rect(cut[0], cut[1], w, h);
    g.clip();
  }
  g.globalCompositeOperation = 'multiply';
  g.lineCap = 'round';
  for (const [a, b, dx, dy] of [
    [A, '#0000', 0, 0],
    ['#0000', B, mx, my],
  ]) {
    g.setTransform(sc / 100, 0, 0, sc / 100, ox + (dx * sc) / 100, oy + (dy * sc) / 100);
    G[t](g, rng(seed), time, a, b);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = g.createPattern(grain, 'repeat');
  g.fillRect(0, 0, w, h);
  if (cut) g.restore();
};

export { el, still, COL, hash, rng, print };
