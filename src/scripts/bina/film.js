// The film: scroll brings the camera to the tower, a floor lets it in through
// the window, a book comes off the shelf and opens at its contents.
//
// Geometry is real, surfaces are photographs projected from the exact cameras
// they were made for (photo.js). The page scroll drives the camera outside;
// inside a floor the page is locked and the address (#kat-mit, #ders-mit-18-05)
// says where the visitor is.

import * as THREE from 'three';
import { el, still, COL, hash, print } from './art.js';
import { setAssets } from './assets.js';
import { makeKule, FH, Y0, A, MP, ML, SANS } from './tower.js';
import { makeRoom, AX } from './room.js';
import { makeShelfBooks, SERIF } from './books.js';
import { makeBook } from './book.js';

const { lerp, smoothstep, clamp, degToRad } = THREE.MathUtils;
const V3 = THREE.Vector3;
const Q4 = THREE.Quaternion;
const UP = new V3(0, 1, 0);

const easeCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeSine = (x) => 0.5 - Math.cos(Math.PI * x) / 2;
const linear = (x) => x;
const yaw = (a) => new Q4().setFromAxisAngle(UP, -a);
const breathe = () => new Promise((r) => setTimeout(r, 16));

/** Scroll progress at which the camera reaches the first and the last floor. */
const P0 = 0.25;
const P1 = 0.86;
/** Half-angle tangents: 35° lens of the rooms. */
const T35 = Math.tan(degToRad(17.5));
const TF = 2 * T35;
const YAW_FAR = Math.atan2(A.look[0] - A.pos[0], A.pos[2] - A.look[2]);
const YAW_MID = Math.atan2(ML[0] - MP[0], MP[1] - ML[1]);
/** Away from the façade, for the last metres before the window. */
const OUT = new V3(-Math.sin(YAW_MID), 0.02, Math.cos(YAW_MID));

/**
 * Builds the whole scene inside `stage`. It stays paused until attach().
 * host: { lock(on), cine(on), step(to, from) } — the page's side of things.
 */
export async function createFilm(stage, cfg, courses, host) {
  setAssets(cfg.assets);
  const $ = (name) => stage.querySelector(`[data-${name}]`);
  const S = cfg.s;
  const num = (n) => n.toLocaleString(cfg.locale);
  const count = (forms, n) => forms[n === 1 ? 0 : 1].replace('{n}', num(n));

  const bar = $('load');
  const progress = (v, text) => {
    bar.style.setProperty('--v', v + '%');
    if (text) $('load-text').textContent = text;
    return breathe();
  };
  await progress(12, S.loading);

  // ── Renderer and scene ───────────────────────────────────────────────────
  const canvas = document.createElement('canvas');
  canvas.className = 'b-view';
  canvas.setAttribute('aria-hidden', 'true');
  const ren = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    stencil: true,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: true,
  });
  ren.toneMapping = THREE.AgXToneMapping;
  ren.shadowMap.enabled = true;
  ren.shadowMap.type = THREE.PCFShadowMap;
  $('hit').before(canvas);

  const film = { stage, lang: cfg.lang, on: false, lost: false, onLost: () => {}, go, attach, detach, dispose };
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (film.lost) return;
    film.lost = true;
    film.onLost();
  });

  // The names on the building and the spines are drawn with the site's fonts.
  await Promise.race([
    Promise.all([`700 66px ${SANS}`, `600 32px ${SERIF}`, `italic 400 30px ${SERIF}`].map((f) => document.fonts.load(f, 'AağışÉ').catch(() => 0))),
    new Promise((r) => setTimeout(r, 4000)),
  ]);

  const floors = cfg.floors.map((f, i) => ({ ...f, i, y: Y0 + i * FH }));
  const floorOf = Object.fromEntries(floors.map((f, i) => [f.s, i]));
  const courseOf = new Map(courses.map((c) => [c.s, c]));
  const shelves = floors.map((f) => courses.filter((c) => c.u === f.s).sort((a, b) => a.p[0] - b.p[0] || b.d.length - a.d.length));
  const small = Math.min(innerWidth, innerHeight) < 500;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.06, 0.1, 0.18);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 1500);
  await progress(20);
  const K = await makeKule(ren, floors, { small });
  scene.add(K.root);
  await progress(55, S.loadingRoom);
  const R = await makeRoom(ren);
  scene.add(R.g);
  await progress(78, S.loadingBooks);
  const loader = new THREE.TextureLoader();
  const shelfBooks = await makeShelfBooks(loader);
  const bk = await makeBook(loader);
  scene.add(bk.g);
  R.adopt(bk.g);
  {
    const s = shelfBooks.fill(shelves[0], hash(floors[0].s));
    R.uni = 0;
    R.books = s.books;
    R.shelf.add(s.group);
    R.adopt(s.group);
    s.filler.traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh) o.material = Array.isArray(o.material) ? o.material.map(R.sade) : R.sade(o.material);
    });
    R.bake(s.books);
    R.castShadow();
  }

  // ── State ────────────────────────────────────────────────────────────────
  let section = null; // the page section the stage currently sits in
  let mode = 'tower'; // tower | room | book
  let flying = false;
  let fast = false; // jump instead of flying (deep links, coming back to the page)
  let cur = 0; // floor
  let book = null; // open course
  let open = null; // geometry of the open book
  let pNow = 0; // scroll progress: shown and wanted
  let pWant = 0;
  let pan = 0; // angle along the curved shelf: shown and wanted
  let panWant = 0;
  let panMax = 0;
  let near = 0; // 0 room seen from the window … 1 at the shelf
  let dim = 0;
  let roomOn = false;
  let dirty = 3; // frames still to draw
  let hover = null;
  let blend = 0; // 0 far photo … 1 mid-distance photos
  let keyboard = false;
  const lens = { h: 0.3, s: 0 }; // tangent of the vertical half angle, vertical shift
  const mouse = { x: 0, y: 0 };
  const sway = { x: 0, y: 0 };

  // Size of the canvas, and the part of its height the browser really shows.
  let W = 1;
  let H = 1;
  let seen = 1;
  let asp = 1;
  const seenAsp = () => W / (H * seen);

  // ── Camera poses: position, orientation, lens ────────────────────────────
  const wideH = () => Math.min(0.45, 0.805 / asp);
  const midH = () => clamp(0.25 / asp, 0.3, 0.5);
  const heightAt = (i) => lerp(15, 82, i / 18);
  const pOf = (i) => P0 + ((P1 - P0) * i) / 18;
  const floorAt = (p) => clamp(Math.round(((p - P0) / (P1 - P0)) * 18), 0, 18);

  function towerPose(p) {
    const c = clamp((p - P0) / (P1 - P0), 0, 1);
    const out = p < P0 ? 1 - easeSine(clamp((p - 0.03) / (P0 - 0.03), 0, 1)) : p > P1 ? easeSine(clamp((p - P1) / (0.985 - P1), 0, 1)) : 0;
    const k = 1 - out;
    // Distance falls exponentially: fast at first, slow once the building is close.
    const e = p < P0 || p > P1 ? (1 - Math.pow(0.45, k)) / 0.55 : 1;
    const pos = new V3(lerp(A.pos[0], MP[0], e), lerp(A.pos[1], heightAt(c * 18), e * e), lerp(A.pos[2], MP[1], e));
    pos.x += sway.x * 0.9 * (0.4 + out);
    pos.y -= sway.y * 0.5;
    return {
      p: pos,
      q: yaw(lerp(YAW_FAR, YAW_MID, e)),
      h: lerp(wideH(), midH(), k),
      s: lerp(0.1835, 0, smoothstep(k, 0, 0.8)),
      k: smoothstep(e, 0.55, 0.98),
    };
  }

  const origin = (i) => {
    const f = K.floors[i];
    return new V3(f.px + 1.5, f.y + 0.13, f.on + 0.09);
  };
  const inRoom = (i, x, y, z) => origin(i).add(new V3(x, y, z));
  /** Lens that fits `half` into the visible part of the canvas, centred there. */
  const roomLens = (half) => ({ h: half / seen, s: -(half / seen) * (1 - seen) });

  const shelfDist = () => Math.min(small ? 4 : 5, Math.max(3.95, 4.3 / (TF * seenAsp())));
  /**
   * How the course books sit in the view: the lens closes in on a short row until
   * its spines are easy to read, and a long one can be dragged.
   */
  let fit = { t: T35, up: 0, drag: true };
  function fitShelf() {
    const D = shelfDist();
    let half = 0;
    let low = 9;
    let high = 0;
    for (const { userData: u } of R.books) {
      half = Math.max(half, Math.abs(u.a) * AX.rf + u.t);
      low = Math.min(low, u.y - u.h / 2);
      high = Math.max(high, u.y + u.h / 2);
    }
    const wide = (half + 0.16) / (D * seenAsp());
    const legible = (H * seen) / (2 * D * 620); // 620 px per metre of shelf
    const tall = (high - low) / 2 / D / 0.62;
    // On a wide screen it stops where the pots and old volumes beside the row are still in the picture.
    const closest = T35 * lerp(0.52, 0.68, clamp((seenAsp() - 0.8) / 0.5, 0, 1));
    const t = clamp(Math.max(tall, Math.min(wide, legible)), closest, T35);
    const over = Math.min(1.95, half + 0.16) - D * t * seenAsp();
    const drag = half > D * t * seenAsp();
    panMax = drag ? Math.max(0.1, over / AX.rf) : 0.03;
    fit = { t, drag, up: (((low + high) / 2 - AX.eye) / D) * (1 - smoothstep(t, T35 * 0.8, T35)) };
  }

  /** Inside, the camera turns around the axis of the curved shelf; a = the angle looked at. */
  function roomPose(i, a = 0, forBook = false) {
    const D = shelfDist();
    const th = a + sway.x * 0.035;
    const b = D - AX.rf;
    const p = inRoom(
      i,
      AX.x - Math.sin(th) * b + Math.cos(th) * sway.x * 0.1,
      AX.eye - sway.y * 0.07,
      AX.z + Math.cos(th) * b + Math.sin(th) * sway.x * 0.1,
    );
    const l = roomLens(forBook ? T35 : fit.t);
    return { p, q: yaw(th), h: l.h, s: l.s + (forBook ? 0 : fit.up) };
  }

  /** Where the photo of the room was taken: the first frame after the window. */
  const dummy = new THREE.PerspectiveCamera();
  function entryPose(i) {
    dummy.position.copy(inRoom(i, ...R.S0.p));
    dummy.lookAt(inRoom(i, ...R.S0.l));
    return { p: dummy.position.clone(), q: dummy.quaternion.clone(), h: Math.tan(Math.PI / 6) * 0.97, s: 0 };
  }

  function setCam(o) {
    cam.position.copy(o.p);
    cam.quaternion.copy(o.q);
    lens.h = o.h;
    lens.s = o.s;
    if (o.k !== undefined) blend = o.k;
    cam.updateMatrixWorld();
  }
  const snapshot = () => ({ p: cam.position.clone(), q: cam.quaternion.clone(), h: lens.h, s: lens.s, k: blend });
  const mix = (a, b, x) => ({
    p: a.p.clone().lerp(b.p, x),
    q: a.q.clone().slerp(b.q, x),
    h: lerp(a.h, b.h, x),
    s: lerp(a.s, b.s, x),
    k: lerp(a.k ?? blend, b.k ?? blend, x),
  });
  const path = (points) => {
    const c = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    c.arcLengthDivisions = 400;
    return c;
  };

  // ── Scroll ───────────────────────────────────────────────────────────────
  // The last screen of the section is covered by the next sheet of the page.
  const range = () => (still || !section ? 0 : section.offsetHeight - 2 * H);
  const progressNow = () => (range() > 0 ? clamp((scrollY - section.offsetTop) / range(), 0, 1) : 0);
  const scrollToProgress = (p) => {
    if (range() > 0) window.scrollTo({ top: section.offsetTop + p * range(), behavior: 'instant' });
  };
  const inView = () => !!section && scrollY < section.offsetTop + section.offsetHeight - H * 1.02;

  // ── Tweens ───────────────────────────────────────────────────────────────
  const running = new Set();
  function tween(ms, fn, ease = easeCubic) {
    return new Promise((done) => {
      if (still || fast || ms < 1) {
        fn(1);
        dirty = 3;
        return done();
      }
      let t0 = 0;
      const step = (t) => {
        t0 ||= t;
        const x = fast ? 1 : Math.min(1, (t - t0) / ms);
        fn(ease(x));
        if (x === 1) {
          running.delete(step);
          done();
        }
      };
      running.add(step);
    });
  }
  /** Reduced motion: a short dip to black instead of a flight. */
  async function cut(fn) {
    if (!still || fast) return fn();
    const fade = $('fade');
    fade.style.opacity = 1;
    await new Promise((r) => setTimeout(r, 260));
    await fn();
    draw();
    fade.style.opacity = 0;
  }
  const cine = (on) => {
    if (fast) on = false;
    stage.classList.toggle('is-cine', on);
    host.cine(on && film.on);
  };
  /** The letterbox stays while a book is open: nothing but the page and its close button. */
  const reading = (on) => {
    stage.classList.toggle('is-cine', on);
    host.cine(on && film.on);
  };
  const lock = (on) => host.lock(on && film.on);
  const focus = (target) => keyboard && target.focus({ preventScroll: true });

  // ── Flights ──────────────────────────────────────────────────────────────
  function fillShelf(i) {
    if (R.uni === i) return;
    R.uni = i;
    const s = shelfBooks.fill(shelves[i], hash(floors[i].s));
    R.books = s.books;
    R.adopt(s.group);
    R.castShadow();
    fitShelf();
    for (const b of s.books) for (const m of [b.material].flat()) for (const t of ['map', 'roughnessMap']) if (m[t]) ren.initTexture(m[t]);
  }

  async function flyIn(i) {
    flying = true;
    cine(true);
    cur = i;
    hud();
    const from = snapshot();
    const p0 = pNow;
    const p1 = pOf(i);
    sway.x = sway.y = 0;
    const front = towerPose(p1);
    const far = from.p.distanceTo(front.p);
    if (far > 3) {
      const wide = p0 < P0 * 0.9;
      await tween(
        1100 + 1500 * Math.min(1, far / 90),
        (x) => {
          pNow = lerp(p0, p1, x);
          setCam(wide ? { ...mix(from, front, x), k: smoothstep(x, 0.45, 1) } : mix(from, front, x));
        },
        easeSine,
      );
    }
    pNow = pWant = p1;
    if (section) scrollToProgress(p1);
    stage.classList.add('is-in');
    lock(true);
    pan = panWant = 0;
    fillShelf(i);
    R.g.position.copy(origin(i));
    R.g.visible = roomOn = true;
    K.open(i);
    R.key.shadow.needsUpdate = true;
    caption();
    fillList(i);
    ren.compile(scene, cam);
    await breathe();

    // Through the glass, until the picture is exactly the photo of the room…
    const a = snapshot();
    const e = entryPose(i);
    const b = roomPose(i);
    const c1 = path([a.p, e.p.clone().addScaledVector(OUT, 16), e.p.clone().addScaledVector(OUT, 3), e.p]);
    await tween(
      4200,
      (x) =>
        setCam({
          p: c1.getPointAt(x),
          q: a.q.clone().slerp(e.q, smoothstep(x, 0.35, 1)),
          h: lerp(a.h, e.h, smoothstep(x, 0.45, 1)),
          s: lerp(a.s, e.s, x),
          k: 1,
        }),
      (x) => -2 * x ** 3 + 3 * x * x + (x ** 3 - x * x) * 0.06,
    );
    // …then on to the shelf, without stopping.
    const c2 = path([e.p, inRoom(i, -0.75, 1.75, -2.7), b.p]);
    await tween(
      3400,
      (x) => {
        near = smoothstep(x, 0.35, 0.95);
        const t = smoothstep(x, 0.15, 1);
        setCam({ p: c2.getPointAt(x), q: e.q.clone().slerp(b.q, smoothstep(x, 0.1, 1)), h: lerp(e.h, b.h, t), s: lerp(e.s, b.s, t) });
      },
      (x) => (x ** 3 - 2 * x * x + x) * 0.75 - 2 * x ** 3 + 3 * x * x,
    );
    mode = 'room';
    flying = false;
    cine(false);
    hud();
    focus($('list-open'));
  }

  async function flyOut() {
    flying = true;
    cine(true);
    hud();
    showList(false);
    setHover(null);
    sway.x = sway.y = 0;
    const a = snapshot();
    const e = entryPose(cur);
    if (still) pNow = pWant = 0;
    const b = towerPose(pNow);
    const c2 = path([a.p, inRoom(cur, -0.75, 1.75, -2.7), e.p]);
    const c1 = path([e.p, e.p.clone().addScaledVector(OUT, 3), e.p.clone().addScaledVector(OUT, 16), b.p]);
    await tween(
      1900,
      (x) => {
        near = 1 - smoothstep(x, 0.1, 0.7);
        setCam({ p: c2.getPointAt(x), q: a.q.clone().slerp(e.q, x), h: lerp(a.h, e.h, x), s: lerp(a.s, e.s, x) });
      },
      easeSine,
    );
    await tween(
      2700,
      (x) => {
        const t = smoothstep(x, 0, 0.6);
        setCam({ p: c1.getPointAt(x), q: e.q.clone().slerp(b.q, t), h: lerp(e.h, b.h, t), s: lerp(e.s, b.s, t), k: b.k });
      },
      (x) => Math.pow(easeSine(x), 1.4),
    );
    mode = 'tower';
    flying = false;
    near = 0;
    R.g.visible = roomOn = false;
    K.open(-1);
    stage.classList.remove('is-in');
    lock(false);
    if (!fast) scrollToProgress(pNow);
    cine(false);
    hud();
    focus($('enter'));
  }

  function bookGeometry() {
    const a = seenAsp();
    const two = a > 1;
    const w = 0.37;
    const h = two ? (H * seen < 500 ? clamp(0.62 / a, 0.28, 0.5) : 0.5) : Math.min(0.72, Math.max(0.5, (0.37 / a) * 0.8));
    bk.build(w, h);
    const D = Math.max(h / (two ? 0.79 : 0.83) / TF, (two ? (2 * w) / 0.94 : w / 0.93) / (TF * a)) + bk.zTop;
    return { two, w, h, D, t: TF };
  }

  async function openBook(c) {
    flying = true;
    cine(true);
    setHover(null);
    showList(false);
    book = c;
    const m = R.books.find((b) => b.userData.k === c);
    const d = m.userData;
    const G = bookGeometry();
    bk.cover(c);
    fillPages(c);
    panWant = pan = clamp(d.a, -panMax, panMax);
    const a = snapshot();
    const pose = roomPose(cur, pan, true);
    const fwd = new V3(0, 0, -1).applyQuaternion(pose.q);
    open = {
      ...G,
      m,
      p0: inRoom(cur, AX.x + Math.sin(d.a) * d.r, d.y + d.h / 2, AX.z - Math.cos(d.a) * d.r),
      q0: new Q4().setFromAxisAngle(UP, Math.PI / 2 - d.a),
      p1: pose.p.clone().addScaledVector(fwd, G.D),
      q1: pose.q.clone(),
      right: new V3(1, 0, 0).applyQuaternion(pose.q),
      up: new V3(0, 1, 0),
      fwd: fwd.clone().negate(),
      sh: d.h,
      st: d.t,
    };
    m.visible = false;
    R.castShadow();
    bk.g.visible = true;
    await tween(
      3300,
      (x) => {
        dim = smoothstep(x, 0.1, 0.6);
        setCam(mix(a, pose, smoothstep(x, 0, 0.55)));
        bk.pose(open, x);
        R.key.shadow.needsUpdate = true;
      },
      linear,
    );
    placePages();
    reading(true);
    $('book').classList.add('is-on');
    $('shut').classList.add('is-on');
    mode = 'book';
    flying = false;
    stage.querySelector('.b-toc').focus({ preventScroll: true });
  }

  async function closeBook() {
    flying = true;
    $('book').classList.remove('is-on');
    $('shut').classList.remove('is-on');
    const a = snapshot();
    const pose = roomPose(cur, pan);
    await tween(
      1700,
      (x) => {
        setCam(mix(a, pose, smoothstep(x, 0.3, 1)));
        dim = 1 - smoothstep(x, 0.4, 0.95);
        bk.pose(open, 1 - x);
        R.key.shadow.needsUpdate = true;
      },
      linear,
    );
    open.m.visible = true;
    bk.g.visible = false;
    open = book = null;
    dim = 0;
    mode = 'room';
    flying = false;
    reading(false);
    hud();
    R.castShadow();
    focus($('list-open'));
  }

  // ── Address: #kat-<university>, #ders-<course> ───────────────────────────
  const known = /^(kat|ders)-/;
  const here = () => {
    const h = decodeURIComponent(location.hash.slice(1));
    return known.test(h) ? h : '';
  };
  let routing = false;
  async function route() {
    if (routing || !film.on) return;
    routing = true;
    // One step at a time towards the address, which may change on the way.
    for (let k = 0; k < 12 && film.on; k++) {
      const want = here();
      const c = want.startsWith('ders-') ? courseOf.get(want.slice(5)) : null;
      const f = c ? floorOf[c.u] : want.startsWith('kat-') ? (floorOf[want.slice(4)] ?? -1) : -1;
      if (mode === 'book' && book !== c) await cut(closeBook);
      else if (mode === 'room' && cur !== f) await cut(flyOut);
      else if (mode === 'tower' && f >= 0) await cut(() => flyIn(f));
      else if (mode === 'room' && c) await cut(() => openBook(c));
      else break;
    }
    routing = false;
    dirty = 3;
  }
  async function go(to) {
    if (here() !== to) await host.step(to, here());
    route();
  }

  // ── Interface ────────────────────────────────────────────────────────────
  const lift = [...stage.querySelectorAll('[data-lift] a')];
  for (const a of lift) {
    const i = Number(a.dataset.f);
    const light = (on) => {
      $('lift-text').textContent = on ? floors[i].k : cur >= 0 && shown >= 0 ? floors[shown].k : S.lift;
      K.u.uHover.value = on ? i : -1;
      dirty = 3;
    };
    a.addEventListener('pointerenter', () => light(true));
    a.addEventListener('focus', () => light(true));
    a.addEventListener('pointerleave', () => light(false));
    a.addEventListener('blur', () => light(false));
  }

  let shown = -2; // floor named by the card and the lift
  function hud() {
    const outside = mode === 'tower' && !flying;
    const close = outside && !still && pNow > P0 - 0.03 && pNow < P1 + 0.02;
    if (outside) cur = floorAt(pNow);
    $('floor').classList.toggle('is-on', close);
    $('room').classList.toggle('is-on', mode === 'room' && !flying);
    $('end').classList.toggle('is-on', outside && pNow > 0.965);
    const hero = $('hero');
    hero.style.opacity = outside ? 1 - smoothstep(pNow, 0.02, 0.075) : 0;
    hero.style.visibility = pNow > 0.08 || mode !== 'tower' ? 'hidden' : '';
    stage.classList.toggle('is-far', outside && (pNow < 0.09 || pNow > 0.965));
    stage.classList.toggle('is-near', close);
    const id = close || mode !== 'tower' || flying ? cur : -1;
    if (id === shown) return;
    shown = id;
    for (const a of lift) a.toggleAttribute('aria-current', false);
    K.un.uCur.value = id;
    $('lift-text').textContent = id >= 0 ? floors[id].k : S.lift;
    if (id < 0) return;
    const f = floors[id];
    lift.find((a) => Number(a.dataset.f) === id)?.setAttribute('aria-current', 'true');
    $('floor-no').textContent = id + 1;
    $('floor-name').textContent = f.n;
    $('floor-info').textContent = `${count(S.courses, f.courses)}, ${count(S.docs, f.docs)}`;
  }

  /** The line under the shelf: the floor, or the book under the pointer. */
  function caption(c) {
    const f = floors[cur];
    const name = $('room-name');
    name.textContent = c ? c.t : f.n;
    name.lang = c ? 'en' : '';
    $('room-info').textContent = c
      ? [c.k, count(S.docs, c.d.length), c.g ? count(S.pages, c.g) : ''].filter(Boolean).join(', ')
      : `${count(S.courses, f.courses)}. ${fit.drag ? S.hintDrag : S.hintTap}`;
  }

  const list = $('list');
  function showList(on) {
    if (on === list.classList.contains('is-on')) return;
    list.classList.toggle('is-on', on);
    if (on) list.querySelector('li a')?.focus();
    else focus($('list-open'));
  }
  function fillList(i) {
    $('list-name').textContent = `${floors[i].k}, ${count(S.courses, floors[i].courses)}`;
    $('list-items').replaceChildren(
      ...shelves[i].map((c) => {
        const li = el('li');
        const a = el('a');
        const chip = el('i');
        const title = el('span', c.t);
        a.href = `${cfg.course}${c.s}/`;
        chip.style.background = COL[c.p[0]] ?? '#111';
        title.lang = 'en';
        a.append(chip, title, el('small', c.k || ''));
        a.addEventListener('click', (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          showList(false);
          go('ders-' + c.s);
        });
        li.append(a);
        return li;
      }),
    );
  }

  $('enter').addEventListener('click', () => go('kat-' + floors[cur].s));
  $('out').addEventListener('click', () => go(''));
  $('shut').addEventListener('click', () => go('kat-' + floors[cur].s));
  $('list-open').addEventListener('click', () => showList(true));
  $('list-close').addEventListener('click', () => showList(false));

  /** Title page and contents, as real text over the paper. */
  function fillPages(c) {
    const by = c.i.join(', ') + (c.m > 3 ? ` ${S.others}` : '');
    const head = () => {
      const h = el('h2', c.t);
      h.lang = 'en';
      const a = el('a', S.coursePage);
      a.href = `${cfg.course}${c.s}/`;
      const p = el('p', `${cfg.topics[c.p[0]]}. ${count(S.docs, c.d.length)}${c.g ? `, ${count(S.pages, c.g)}` : ''}. `, 'b-in');
      p.append(a);
      return [h, ...(by ? [el('p', by, 'b-by')] : []), el('p', [c.k, floors[floorOf[c.u]].n].filter(Boolean).join(', '), 'b-in'), p];
    };
    // The topic's two-ink print, on the colour of the paper.
    const art = document.createElement('canvas');
    art.width = art.height = 640;
    print(art, c.p[0], hash(c.t + (c.k || '')), 0, 0, 0, 640, 1, 0.7);
    const x = art.getContext('2d');
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = '#d6c7ad';
    x.fillRect(0, 0, 640, 640);
    $('page-l').replaceChildren(art, ...head());

    const top = el('div', '', 'b-small');
    top.append(...head());
    const toc = el('div', '', 'b-toc');
    toc.tabIndex = -1;
    let type = -1;
    let term = 0;
    for (const [label, t, pages, id, tm] of c.d) {
      if (t !== type || (tm && tm !== term)) {
        toc.append(el('h4', [t !== type ? S.types[t] : '', tm || ''].filter(Boolean).join(', ')));
        type = t;
        term = tm;
      }
      const a = el('a');
      const name = el('span', label);
      name.lang = 'en';
      a.href = `${cfg.doc}${id[0] === '~' ? c.s + id.slice(1) : id}/`;
      a.dataset.p = pages ?? '';
      a.append(name, el('i'));
      toc.append(a);
    }
    $('page-r').replaceChildren(top, el('h3', S.contents), toc);
  }

  function placePages() {
    const { D, t, w, h, two } = open;
    const k = (H * seen) / ((D - bk.zTop) * t);
    const x = W / 2;
    const y = (H * seen) / 2 - (h * k) / 2;
    for (const [page, left] of [
      [$('page-l'), x - w * k],
      [$('page-r'), two ? x : x - (w * k) / 2],
    ])
      page.style.cssText = `left:${left}px;top:${y}px;width:${w * k}px;height:${h * k}px;--w:${w * k}px`;
  }

  // ── Pointer ──────────────────────────────────────────────────────────────
  const hit = $('hit');
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(e) {
    ndc.set((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2);
    ray.setFromCamera(ndc, cam);
    if (mode === 'tower') {
      for (const m of K.hits) m.visible = true;
      const h = ray.intersectObjects(K.hits, false)[0];
      for (const m of K.hits) m.visible = false;
      return h ? h.object.userData.f : null;
    }
    return mode === 'room' ? (ray.intersectObjects(R.books, false)[0]?.object ?? null) : null;
  }
  function setHover(o) {
    if (o === hover) return;
    if (hover?.isMesh) hover.userData.to = 0;
    hover = o;
    if (o?.isMesh) o.userData.to = 0.075;
    if (mode === 'room') caption(o?.isMesh ? o.userData.k : null);
    K.u.uHover.value = typeof o === 'number' ? o : -1;
    hit.classList.toggle('is-hot', o !== null);
    dirty = 3;
  }

  let press = null;
  hit.addEventListener('pointerdown', (e) => (press = { x: e.clientX, y: e.clientY, pan: panWant, moved: 0 }));
  function onMove(e) {
    const touch = e.pointerType === 'touch';
    mouse.x = touch ? 0 : (e.clientX / W) * 2 - 1;
    mouse.y = touch ? 0 : (e.clientY / H) * 2 - 1;
    if (press) {
      press.moved = Math.max(press.moved, Math.hypot(e.clientX - press.x, e.clientY - press.y));
      if (mode === 'room') panWant = clamp(press.pan - ((e.clientX - press.x) * 2 * fit.t * 4.4) / (H * seen) / AX.rf, -panMax, panMax);
    } else if (!flying && !touch) setHover(e.target === hit ? pick(e) : null);
    dirty = 3;
  }
  function onUp(e) {
    const p = press;
    press = null;
    if (!p || p.moved > 9 || flying || e.target !== hit) return;
    const o = pick(e);
    if (o === null) return;
    go(typeof o === 'number' ? 'kat-' + floors[o].s : 'ders-' + o.userData.k.s);
  }
  function onWheel(e) {
    if (mode === 'room' && !flying) panWant = clamp(panWant + (e.deltaX + e.deltaY) * 0.0005, -panMax, panMax);
    dirty = 3;
  }
  function onKey(e) {
    keyboard = true;
    if (flying || !inView()) return;
    if (mode === 'room' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.target.closest?.('input')) {
      panWant = clamp(panWant + (e.key === 'ArrowLeft' ? -0.12 : 0.12), -panMax, panMax);
      dirty = 3;
    }
    if (e.key !== 'Escape' || document.documentElement.classList.contains('menu-open')) return;
    const res = $('res');
    if (list.classList.contains('is-on')) showList(false);
    else if (!res.hidden) res.hidden = true;
    else if (mode === 'book') go('kat-' + floors[cur].s);
    else if (mode === 'room') go('');
  }

  // ── Drawing ──────────────────────────────────────────────────────────────
  function draw() {
    // Distance to the window: positive outside, negative inside.
    const dz = roomOn ? cam.position.z - (K.floors[cur].on - 0.06) : 99;
    const inside = roomOn && dz < 0.05;
    scene.background.setHex(inside ? 0xb9c2cc : 0x0f1a2e);
    K.root.visible = !inside;
    if (!inside) {
      K.blend(blend, cam.position.y);
      if (roomOn) K.clear(1 - smoothstep(dz, 7, 34));
      K.un.uAll.value = roomOn ? smoothstep(dz, 5, 16) : 1;
    }
    if (roomOn) {
      R.outside(!inside);
      R.sides.visible = !inside;
      R.light(near, dim);
    }
    const n = roomOn ? (dz < 0 ? 0.06 : clamp(Math.abs(dz) * 0.2, 0.05, 6)) : 6;
    cam.near = n;
    cam.far = n < 0.5 ? 700 : 1500;
    cam.projectionMatrix.makePerspective(-lens.h * asp * n, lens.h * asp * n, (lens.s + lens.h) * n, (lens.s - lens.h) * n, n, cam.far);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    ren.render(scene, cam);
  }

  // Resolution: full when the picture rests, a little lower in motion if this
  // device needs it. If lowering it does not make frames faster (a browser
  // capped at 30), it goes back up and is not tried again.
  let dpr = 1;
  let dprMax = 1;
  let dprMove = 9;
  let settled = false;
  let trial = null;
  let rest = 0;
  let skip = 3;
  const times = [];
  const setDpr = (v) => {
    dpr = v;
    ren.setPixelRatio(v);
  };
  function measure(dt) {
    if (settled || dt > 0.099) return;
    times.push(dt);
    if (times.length < 26) return;
    const mid = times.splice(0).sort((a, b) => a - b)[13];
    const now = Math.min(dprMove, dprMax);
    const low = Math.min(dprMax, 1.3);
    if (trial) {
      if (mid > trial.mid * 0.88) {
        dprMove = trial.dpr;
        settled = true;
        return;
      }
      trial = null;
    }
    if (mid > 0.0215 && now > low) {
      trial = { mid, dpr: now };
      dprMove = Math.max(low, now * 0.78);
    }
  }

  function resize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    const shownPart = clamp(innerHeight / h, 0.5, 1);
    if (w === W && h === H && shownPart === seen) return;
    const same = w === W && h === H;
    W = w;
    H = h;
    seen = shownPart;
    asp = W / H;
    if (!same) {
      dprMax = Math.min(devicePixelRatio, small ? 2.5 : 2, Math.max(1, Math.sqrt(6.2e6 / (W * H))));
      dpr = dprMax;
      ren.setPixelRatio(dpr);
      ren.setSize(W, H, false);
    }
    if (R.uni >= 0) fitShelf();
    if (mode === 'tower' && !flying) pWant = pNow = progressNow();
    if (mode === 'book' && open) {
      const G = bookGeometry();
      const pose = roomPose(cur, pan, true);
      setCam(pose);
      Object.assign(open, G, { p1: pose.p.clone().addScaledVector(new V3(0, 0, -1).applyQuaternion(pose.q), G.D) });
      bk.cover(book);
      bk.pose(open, 1);
      placePages();
    }
    dirty = 3;
  }

  /** Moves the mouse sway towards the pointer; returns whether it moved. */
  function follow(k, eps) {
    const q = still ? 0 : 1;
    const dx = mouse.x * q - sway.x;
    const dy = mouse.y * q - sway.y;
    if (Math.abs(dx) + Math.abs(dy) <= eps) return false;
    sway.x += dx * k;
    sway.y += dy * k;
    return true;
  }

  let raf = 0;
  let prev = 0;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (t - prev) / 1000 || 0.016);
    prev = t;
    const busy = running.size > 0;
    for (const f of [...running]) f(t);
    if (!busy && !inView() && mode === 'tower') return stop();

    if (!flying && mode === 'tower') {
      const d = pWant - pNow;
      if (Math.abs(d) > 0.00004) {
        pNow += d * (still ? 1 : 1 - Math.exp(-dt * 4.2));
        dirty = 2;
      }
      if (follow(1 - Math.exp(-dt * 3), 0.002)) dirty = 2;
      if (dirty) {
        setCam(towerPose(pNow));
        hud();
      }
    }
    if (!flying && mode === 'room') {
      const k = 1 - Math.exp(-dt * 5);
      const d = panWant - pan;
      if (Math.abs(d) > 0.0006) {
        pan += d * k;
        dirty = 2;
      }
      if (follow(k * 0.6, 0.006)) dirty = 2;
      if (dirty) setCam(roomPose(cur, pan));
    }
    // The book under the pointer leans out of the row.
    let moved = false;
    for (const b of R.books) {
      const o = b.userData;
      if (Math.abs(o.to - o.out) <= 0.0004) continue;
      o.out += (o.to - o.out) * (1 - Math.exp(-dt * 11));
      shelfBooks.place(b);
      moved = true;
      dirty = 2;
    }
    if (moved) R.castShadow();

    if (busy || dirty > 0) {
      rest = 0;
      const want = Math.min(dprMove, dprMax);
      if (dpr !== want) {
        setDpr(want);
        skip = 3;
      } else if (skip) skip--;
      else measure(dt);
      draw();
      if (!busy) dirty--;
      return;
    }
    rest += dt;
    if (rest > 0.22 && dpr < dprMax) {
      setDpr(dprMax);
      draw();
    }
    // Idle in front of a floor: put its books on the shelf before they are asked for.
    if (rest > 0.3 && mode === 'tower' && cur !== R.uni && pNow > P0 - 0.03 && pNow < P1 + 0.02) fillShelf(cur);
  }
  function start() {
    if (raf || !film.on || film.lost) return;
    prev = performance.now();
    dirty = 3;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  // ── Life on the page ─────────────────────────────────────────────────────
  let wired = null;
  function attach(to) {
    section = to;
    film.on = true;
    wired = new AbortController();
    const { signal } = wired;
    const passive = { passive: true, signal };
    addEventListener('hashchange', route, { signal });
    addEventListener('pointermove', onMove, passive);
    addEventListener('pointerup', onUp, { signal });
    addEventListener('pointercancel', () => (press = null), { signal });
    addEventListener('pointerdown', () => (keyboard = false), { signal, capture: true });
    addEventListener('wheel', onWheel, passive);
    addEventListener('keydown', onKey, { signal });
    addEventListener('resize', resize, passive);
    addEventListener(
      'scroll',
      () => {
        if (mode === 'tower' && !flying) pWant = progressNow();
        dirty = 3;
        if (inView()) start();
      },
      passive,
    );
    resize();
    // Where the address says, without the flight; the first scroll position is caught up smoothly.
    fast = true;
    lock(mode !== 'tower');
    if (mode === 'book') reading(true);
    route().then(() => {
      fast = false;
      if (mode === 'tower') pWant = progressNow();
      else scrollToProgress(pOf(cur));
      start();
    });
  }
  function detach() {
    stop();
    wired?.abort();
    film.on = false;
    // A flight cut short by leaving the page ends where it was going.
    fast = true;
    for (const f of [...running]) f(1);
    setHover(null);
    press = null;
    host.cine(false);
    host.lock(false);
    section = null;
  }
  function dispose() {
    if (film.on) detach();
    stop();
    film.lost = true;
    ren.dispose();
    ren.forceContextLoss();
    canvas.remove();
  }

  // ── Warm-up: textures and shaders are ready before the first flight ──────
  for (const t of [...K.photos, ...R.photos]) {
    ren.initTexture(t);
    await breathe();
  }
  await progress(92);
  {
    const target = new THREE.WebGLRenderTarget(16, 16, { stencilBuffer: true });
    R.g.position.copy(origin(0));
    R.g.visible = true;
    R.light(0.5, 0);
    K.open(0);
    setCam({ ...entryPose(0), k: 1 });
    await ren.compileAsync(scene, cam);
    ren.setRenderTarget(target);
    for (const outside of [true, false]) {
      R.outside(outside);
      ren.render(scene, cam);
    }
    K.open(-1);
    ren.render(scene, cam);
    ren.setRenderTarget(null);
    target.dispose();
    R.g.visible = false;
  }
  resize();
  setCam(towerPose(0));
  draw();
  bar.style.setProperty('--v', '100%');
  bar.classList.add('is-done');
  canvas.classList.add('is-on');
  return film;
}
