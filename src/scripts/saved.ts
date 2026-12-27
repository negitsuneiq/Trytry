// "My reading list": saved documents and courses, and the browsing history that
// feeds "continue where you left off". Everything lives in this browser's
// localStorage under one small versioned key; nothing is sent anywhere. If the
// storage is unavailable (private mode, blocked), the same API keeps working in
// memory for the lifetime of the page.

export type Kind = 'doc' | 'course';
type Entry = [id: string, ts: number];
/** A finished document, with the course it was finished in (for per-course progress without the index). */
type Done = [id: string, ts: number, course?: string];

/** Snapshot of the last opened document, so the home page can draw its strip without loading the index. */
export interface Last {
  /** document id */
  i: string;
  /** short title (plain text) */
  t: string;
  /** course line, e.g. "18.05 Introduction to Probability" */
  c?: string;
  /** course slug */
  k?: string;
}

interface Data {
  v: 1;
  /** saved documents, newest first */
  d: Entry[];
  /** saved courses, newest first */
  c: Entry[];
  /** opened documents, newest first (the first RECENT are "recently viewed") */
  s: Entry[];
  /** finished documents, newest first */
  f: Done[];
  /** last opened course */
  lc: Entry | null;
  /** last opened document */
  l: Last | null;
}

const KEY = 'ol-list-v1';
export const SEEN_MAX = 500;
export const RECENT = 8;
const LIST_MAX = 500;
const DONE_MAX = 4000;

const blank = (): Data => ({ v: 1, d: [], c: [], s: [], f: [], lc: null, l: null });
let mem: Data | null = null;
let persistent = true;

const entries = (x: unknown, max: number): Entry[] =>
  Array.isArray(x) ? x.filter((e): e is Entry => Array.isArray(e) && typeof e[0] === 'string' && typeof e[1] === 'number').slice(0, max) : [];

function parse(raw: string | null): Data {
  if (!raw) return blank();
  try {
    const o = JSON.parse(raw) as Partial<Data>;
    if (!o || o.v !== 1) return blank();
    const l = o.l;
    return {
      v: 1,
      d: entries(o.d, LIST_MAX),
      c: entries(o.c, LIST_MAX),
      s: entries(o.s, SEEN_MAX),
      f: (entries(o.f, DONE_MAX) as Done[]).map((e) => (typeof e[2] === 'string' ? [e[0], e[1], e[2]] : [e[0], e[1]])),
      lc: entries([o.lc], 1)[0] ?? null,
      l: l && typeof l.i === 'string' && typeof l.t === 'string' ? { i: l.i, t: l.t, c: typeof l.c === 'string' ? l.c : undefined, k: typeof l.k === 'string' ? l.k : undefined } : null,
    };
  } catch {
    return blank();
  }
}

export function read(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    persistent = true;
    mem = parse(raw);
  } catch {
    persistent = false;
    mem ??= blank();
  }
  return mem;
}

function write(d: Data) {
  mem = d;
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
    persistent = true;
  } catch {
    persistent = false;
  }
}

export const isPersistent = () => (read(), persistent);

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());
/** Runs `fn` whenever the data changes, here or in another tab. Returns an unsubscribe function. */
export function onChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const field = (k: Kind) => (k === 'doc' ? 'd' : 'c');
export const isSaved = (k: Kind, id: string) => read()[field(k)].some((e) => e[0] === id);
export const savedCount = () => {
  const d = read();
  return d.d.length + d.c.length;
};

export function setSaved(k: Kind, id: string, on: boolean): void {
  const d = read();
  const f = field(k);
  const rest = d[f].filter((e) => e[0] !== id);
  d[f] = on ? [[id, Date.now()] as Entry, ...rest].slice(0, LIST_MAX) : rest;
  write(d);
  emit();
}
export const toggleSaved = (k: Kind, id: string) => {
  const on = !isSaved(k, id);
  setSaved(k, id, on);
  return on;
};

export function setDone(id: string, on: boolean, course?: string): void {
  const d = read();
  const rest = d.f.filter((e) => e[0] !== id);
  d.f = on ? [(course ? [id, Date.now(), course] : [id, Date.now()]) as Done, ...rest].slice(0, DONE_MAX) : rest;
  write(d);
  emit();
}
/** Course slug → number of finished documents and the time of the latest one, most recent course first. */
export function courseProgress(d = read()): Map<string, { n: number; at: number }> {
  const out = new Map<string, { n: number; at: number }>();
  for (const [, at, course] of d.f) {
    if (!course) continue;
    const p = out.get(course);
    if (p) p.n++;
    else out.set(course, { n: 1, at });
  }
  return out;
}

/** A list brought over from another browser (carry.ts); times in seconds. */
export interface Carried {
  v: 1;
  d: [id: string, sec: number, x?: string][];
  c: [id: string, sec: number, x?: string][];
  f: [id: string, sec: number, course?: string][];
}
/** Adds what is missing here and keeps everything that is already in the list. */
export function mergeList(x: Carried): void {
  const d = read();
  const join = <T extends [string, number, string?]>(mine: T[], theirs: [string, number, string?][], max: number): T[] => {
    const have = new Set(mine.map((e) => e[0]));
    const now = Date.now();
    const add = theirs.filter((e) => !have.has(e[0]) && have.add(e[0])).map((e) => [e[0], Math.min(e[1] * 1000, now), ...e.slice(2)] as unknown as T);
    return [...mine, ...add].sort((a, b) => b[1] - a[1]).slice(0, max);
  };
  d.d = join(d.d as [string, number, string?][], x.d, LIST_MAX) as Entry[];
  d.c = join(d.c as [string, number, string?][], x.c, LIST_MAX) as Entry[];
  d.f = join(d.f, x.f, DONE_MAX);
  write(d);
  emit();
}

export function clearList(): void {
  const d = read();
  d.d = [];
  d.c = [];
  write(d);
  emit();
}

export function recordDoc(last: Last): void {
  const d = read();
  d.s = [[last.i, Date.now()] as Entry, ...d.s.filter((e) => e[0] !== last.i)].slice(0, SEEN_MAX);
  d.l = last;
  write(d);
  emit();
}
export function recordCourse(slug: string): void {
  const d = read();
  d.lc = [slug, Date.now()];
  write(d);
  emit();
}

// ── DOM ───────────────────────────────────────────────────────────────────

interface SaveCfg {
  add: string;
  remove: string;
  addCourse: string;
  /** "My reading list ({n})" */
  list: string;
  /** "{n} / {m} viewed" */
  seenCount: string;
  /** "Mark as finished" / "Finished" / "{n} / {m} finished" */
  done: string;
  undone: string;
  doneCount: string;
}
let cfgCache: { el: Element; cfg: SaveCfg } | null = null;
function cfg(): SaveCfg | null {
  const el = document.getElementById('save-cfg');
  if (!el) return null;
  if (cfgCache?.el !== el) cfgCache = { el, cfg: JSON.parse(el.textContent!) as SaveCfg };
  return cfgCache.cfg;
}

/** Brings every toggle, the header badge, "viewed" ticks and the course counter in line with the stored state. */
export function syncDom(): void {
  const c = cfg();
  const data = read();
  const saved = { doc: new Set(data.d.map((e) => e[0])), course: new Set(data.c.map((e) => e[0])) };
  document.querySelectorAll<HTMLElement>('[data-save]').forEach((b) => {
    const kind = b.dataset.save as Kind;
    const on = saved[kind].has(b.dataset.id ?? '');
    b.setAttribute('aria-pressed', String(on));
    if (!c) return;
    const text = b.querySelector<HTMLElement>('[data-save-text]');
    const label = on ? c.remove : text && kind === 'course' ? c.addCourse : c.add;
    if (text) {
      if (text.textContent !== label) text.textContent = label;
    } else {
      b.setAttribute('aria-label', label);
      b.title = label;
    }
  });

  const n = data.d.length + data.c.length;
  document.querySelectorAll<HTMLElement>('[data-saved-link]').forEach((a) => {
    a.hidden = n === 0;
    const cnt = a.querySelector('[data-saved-count]');
    if (cnt) cnt.textContent = String(n);
    if (c) a.setAttribute('aria-label', c.list.replace('{n}', String(n)));
  });
  document.querySelectorAll<HTMLElement>('[data-saved-item]').forEach((li) => {
    li.hidden = n === 0;
    const cnt = li.querySelector('[data-saved-count]');
    if (cnt) cnt.textContent = String(n);
  });

  const done = new Set(data.f.map((e) => e[0]));
  document.querySelectorAll<HTMLElement>('[data-done]').forEach((b) => {
    const on = done.has(b.dataset.id ?? '');
    b.setAttribute('aria-pressed', String(on));
    b.closest('li')?.toggleAttribute('data-finished', on);
    const text = b.querySelector<HTMLElement>('[data-done-text]');
    if (text && c) text.textContent = on ? c.done : c.undone;
  });
  const progress = courseProgress(data);
  document.querySelectorAll<HTMLElement>('[data-course-progress]').forEach((el) => {
    const total = Number(el.dataset.total) || 0;
    const n = Math.min(total, progress.get(el.dataset.courseProgress ?? '')?.n ?? 0);
    el.hidden = n === 0;
    el.toggleAttribute('data-full', n > 0 && n === total);
    el.style.setProperty('--done', total ? String(n / total) : '0');
    const text = el.querySelector<HTMLElement>('[data-progress-text]');
    if (text && c) text.textContent = c.doneCount.replace('{n}', String(n)).replace('{m}', String(total));
  });
  // A study path counts its steps: one is behind you once its suggested course is finished.
  document.querySelectorAll<HTMLElement>('[data-path-progress]').forEach((el) => {
    const steps = (JSON.parse(el.dataset.pathProgress!) as [string, number][]).map(([slug, total]) => Math.min(1, (progress.get(slug)?.n ?? 0) / total));
    const sum = steps.reduce((a, b) => a + b, 0);
    el.hidden = sum === 0;
    el.style.setProperty('--done', steps.length ? String(sum / steps.length) : '0');
    const text = el.querySelector<HTMLElement>('[data-progress-text]');
    if (text) text.textContent = (el.dataset.text ?? '').replace('{n}', String(steps.filter((x) => x === 1).length)).replace('{m}', String(steps.length));
  });

  const seen = new Set(data.s.map((e) => e[0]));
  let nSeen = 0;
  document.querySelectorAll<HTMLElement>('[data-doc-id]').forEach((r) => {
    const on = seen.has(r.dataset.docId ?? '');
    r.toggleAttribute('data-seen', on);
    if (on && r.closest('[data-course-view]')) nSeen++;
  });
  document.querySelectorAll<HTMLElement>('[data-seen-count]').forEach((p) => {
    // Once something is ticked off, the progress bar says more than "viewed" does.
    p.hidden = nSeen === 0 || progress.has(p.closest<HTMLElement>('[data-course-view]')?.dataset.courseView ?? '');
    if (c) p.textContent = c.seenCount.replace('{n}', String(nSeen)).replace('{m}', p.dataset.total ?? '');
  });
}

/** The home page's one-line "where you left off" strip; hidden unless there is history. */
function syncResume(): void {
  const strip = document.querySelector<HTMLElement>('[data-resume]');
  if (!strip) return;
  const l = read().l;
  const was = !strip.hidden;
  if (!l) {
    strip.hidden = true;
  } else {
    const a = strip.querySelector<HTMLAnchorElement>('[data-resume-link]')!;
    a.href = (strip.dataset.doc ?? '') + encodeURIComponent(l.i) + '/';
    strip.querySelector('[data-resume-t]')!.textContent = l.t;
    strip.querySelector('[data-resume-c]')!.textContent = l.c ? ` — ${l.c}` : '';
    strip.hidden = false;
  }
  if (was !== !strip.hidden && document.querySelector('[data-home]') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    import('./home').then((m) => m.refreshScroll());
  }
}

function recordView(): void {
  const doc = document.querySelector<HTMLElement>('[data-doc-view]');
  if (doc) {
    const d = doc.dataset;
    recordDoc({ i: d.docView!, t: d.docTitle ?? d.docView!, c: d.docCourse || undefined, k: d.courseSlug || undefined });
    if (d.courseSlug) recordCourse(d.courseSlug);
  }
  const course = document.querySelector<HTMLElement>('[data-course-view]');
  if (course?.dataset.courseView) recordCourse(course.dataset.courseView);
}

let wired = false;
/** Called on every page load (astro:page-load). */
export function initSaved(): void {
  if (!wired) {
    wired = true;
    document.addEventListener('click', (e) => {
      const f = (e.target as Element | null)?.closest<HTMLElement>('[data-done]');
      if (f?.dataset.id) return setDone(f.dataset.id, f.getAttribute('aria-pressed') !== 'true', f.dataset.course || undefined);
      const b = (e.target as Element | null)?.closest<HTMLElement>('[data-save]');
      if (!b?.dataset.id) return;
      e.preventDefault();
      toggleSaved(b.dataset.save as Kind, b.dataset.id);
    });
    // Another tab changed the list.
    addEventListener('storage', (e) => {
      if (e.key === KEY || e.key === null) emit();
    });
    onChange(() => {
      syncDom();
      syncResume();
    });
  }
  recordView();
  syncDom();
  syncResume();
}
