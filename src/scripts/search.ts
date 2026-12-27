// Library search. Every query token must match as a word prefix somewhere in
// a document's searchable text; case and diacritics are folded (Turkish aware)
// on both sides, course codes match with or without separators, and Turkish
// terms are also tried as their English equivalents (src/lib/glossary.ts).

import { GLOSSARY } from '../lib/glossary';
import type { CardCfg, CardRec } from '../lib/cardRec';
import type { CourseRec } from '../lib/courseRec';

/** Lower-case, drop diacritics, map Turkish dotted/dotless i. "Ölçü İ" → "olcu i". */
export function fold(s: string): string {
  return s
    .replace(/[İIı]/g, 'i')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}
const words = (s: string): string[] => fold(s).split(/[^a-z0-9]+/).filter(Boolean);

// ── Glossary: folded Turkish phrase → English phrases ──────────────────────
const GLOSS = new Map<string, string[]>();
let MAX_PHRASE = 1;
for (const line of GLOSSARY.split('\n')) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [tr, en] = line.split('=');
  const key = words(tr).join(' ');
  GLOSS.set(key, en.split('|').map((e) => e.trim()));
  MAX_PHRASE = Math.max(MAX_PHRASE, key.split(' ').length);
}
const GLOSS_KEYS = [...GLOSS.keys()];
/** Folded Turkish word → its normal spelling, for the words of the glossary. */
const TR_WORDS = new Map<string, string>();
for (const line of GLOSSARY.split('\n'))
  if (line.includes('=')) for (const w of line.split('=')[0].trim().split(/\s+/)) TR_WORDS.set(fold(w), w);

/** Turkish plural / possessive endings, tried on the last word when the exact form is unknown. */
const STEMS = (w: string): string[] => {
  const out = [w];
  const pl = w.replace(/l[ae]r(i|in|ini|e|de|den)?$/, '');
  const poss = (x: string) => x.replace(/(s[iu]|i|u)(n|ni|nin)?$/, '');
  for (const x of [pl, poss(w), poss(pl), w.replace(/ig(i|in)$/, 'ik')]) if (x && x !== w) out.push(x);
  return out;
};

function lookup(ws: string[]): string[] | undefined {
  const head = ws.slice(0, -1).join(' ');
  for (const stem of STEMS(ws[ws.length - 1])) {
    const hit = GLOSS.get(head ? `${head} ${stem}` : stem);
    if (hit) return hit;
  }
}

// ── Query ──────────────────────────────────────────────────────────────────
/** One position of the query: the typed words, or any of their English equivalents. */
interface Unit {
  alts: string[][];
}
export interface Query {
  units: Unit[];
  /** Query without separators, for course codes ("18.100" → "18100"). */
  compact: string;
}

export function parseQuery(raw: string): Query | null {
  const ws = words(raw);
  if (!ws.length) return null;
  const units: Unit[] = [];
  for (let i = 0; i < ws.length; ) {
    let hit: string[] | undefined;
    let len = 1;
    for (let n = Math.min(MAX_PHRASE, ws.length - i); n >= 1 && !hit; n--) {
      hit = lookup(ws.slice(i, i + n));
      if (hit) len = n;
    }
    const alts = [ws.slice(i, i + len)];
    if (hit) for (const e of hit) alts.push(words(e));
    units.push({ alts });
    i += len;
  }
  // The last words may be a Turkish phrase still being typed ("olcu teo"):
  // also try the English of every glossary entry that starts with them.
  let tail = 0;
  while (tail < units.length && units[units.length - 1 - tail].alts.length === 1) tail++;
  for (let n = Math.min(tail, MAX_PHRASE); n >= 1; n--) {
    const typed = ws.slice(-n);
    const phrase = typed.join(' ');
    if (phrase.length < 3) break;
    const keys = GLOSS_KEYS.filter((k) => k.startsWith(phrase));
    if (!keys.length) continue;
    const alts = [typed];
    for (const k of keys.slice(0, 8)) for (const e of GLOSS.get(k)!) alts.push(words(e));
    units.splice(units.length - n, n, { alts });
    break;
  }
  return { units, compact: ws.join('') };
}

// ── Index ──────────────────────────────────────────────────────────────────
/** Fields in ranking order: course code, title, authors, course, everything else. */
const WEIGHT = [6, 5, 3, 2, 1];

export interface Doc {
  f: string[][];
  /** Course code without separators, "18100" / "math131". */
  code: string;
}

export function buildIndex(recs: CardRec[], cfg: CardCfg): Doc[] {
  const typeNames: Record<string, string> = {};
  return recs.map((r) => {
    const topics = r.p.map((tp) => `${cfg.topics[tp]?.[0] ?? tp} ${cfg.topics[tp]?.[1] ?? ''}`).join(' ');
    typeNames[r.ty] ??= `${r.ty.replace(/-/g, ' ')} ${cfg.types[r.ty] ?? ''} ${TYPE_TR[r.ty] ?? ''}`;
    const code = r.cc ?? '';
    return {
      f: [
        words(code),
        words(r.t.replace(/\$([^$]+)\$/g, '$1')),
        words((r.a ?? []).join(' ')),
        words(r.c ?? ''),
        words(`${cfg.unis[r.u]?.[0] ?? r.u} ${topics} ${typeNames[r.ty]}`),
      ],
      code: fold(code).replace(/[^a-z0-9]/g, ''),
    };
  });
}

/** Same fields as documents: course code, title, instructors, (course), university + topics. */
export function buildCourseIndex(recs: CourseRec[], cfg: CardCfg): Doc[] {
  return recs.map((r) => {
    const topics = r.p.map((tp) => `${cfg.topics[tp]?.[0] ?? tp} ${cfg.topics[tp]?.[1] ?? ''}`).join(' ');
    const code = r.c ?? '';
    return {
      f: [words(code), words(r.t), words((r.a ?? []).join(' ')), [], words(`${cfg.unis[r.u]?.[0] ?? r.u} ${topics}`)],
      code: fold(code).replace(/[^a-z0-9]/g, ''),
    };
  });
}

/** The same kind of record for lists with their own data (the building, the books page). */
export function makeDoc(x: { code?: string | null; title: string; people?: string; rest?: string }): Doc {
  const code = x.code ?? '';
  return { f: [words(code), words(x.title), words(x.people ?? ''), [], words(x.rest ?? '')], code: fold(code).replace(/[^a-z0-9]/g, '') };
}

/** Type labels in both languages, whichever page language is active. */
const TYPE_TR: Record<string, string> = {
  'lecture-notes': 'ders notları ders notu',
  'problem-set': 'problem seti ödev alıştırma',
  exam: 'sınav',
  book: 'kitap',
  other: 'diğer',
};

/** A short token must be a whole word (so "ode" is not "odessa"), unless it is still being typed. */
const SHORT = 2;

function best(d: Doc, tok: string, whole: boolean): number {
  let score = -1;
  for (let k = 0; k < d.f.length; k++) {
    for (const w of d.f[k]) {
      if (w === tok) {
        if (WEIGHT[k] + 1 > score) score = WEIGHT[k] + 1;
      } else if (!whole && w.startsWith(tok) && WEIGHT[k] > score) score = WEIGHT[k];
    }
  }
  return score;
}

/** Score of a document for the query, or -1 when it does not match. */
export function scoreDoc(d: Doc, q: Query): number {
  // Course code typed without separators or spaces: "18100", "math131".
  if (q.compact.length >= 3 && /\d/.test(q.compact) && d.code && d.code.startsWith(q.compact)) {
    return 100 + (d.code === q.compact ? 20 : 0);
  }
  let total = 0;
  for (let u = 0; u < q.units.length; u++) {
    const last = u === q.units.length - 1;
    let top = -1;
    for (const alt of q.units[u].alts) {
      let sum = 0;
      for (let i = 0; i < alt.length; i++) {
        const tok = alt[i];
        const s = best(d, tok, tok.length <= SHORT && !(last && i === alt.length - 1));
        if (s < 0) {
          sum = -1;
          break;
        }
        sum += s;
      }
      if (sum > top) top = sum;
    }
    if (top < 0) return -1;
    total += top;
  }
  return total;
}

// ── Typing mistakes ────────────────────────────────────────────────────────
/** Edits between two words (a swap of neighbours counts as one), or `max + 1` when there are more. */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let least = i;
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2] + 1);
      row.push(d);
      if (d < least) least = d;
    }
    if (least > max) return max + 1;
    before = prev;
    prev = row;
  }
  return prev[b.length];
}

const VOCAB = new WeakMap<Doc[], Map<string, number>>();
function vocabulary(docs: Doc[]): Map<string, number> {
  let v = VOCAB.get(docs);
  if (!v) {
    v = new Map();
    for (const d of docs) for (const f of d.f) for (const w of f) if (w.length > 3 && !/\d/.test(w)) v.set(w, (v.get(w) ?? 0) + 1);
    VOCAB.set(docs, v);
  }
  return v;
}

/** The query with its unknown words replaced by the nearest known ones, or null when there is nothing to correct. */
function correct(raw: string, docs: Doc[]): string | null {
  const vocab = vocabulary(docs);
  let changed = false;
  const out = words(raw).map((w) => {
    if (w.length < 4 || /\d/.test(w)) return w;
    if (STEMS(w).some((x) => TR_WORDS.has(x))) return w;
    for (const v of vocab.keys()) if (v.startsWith(w)) return w;
    const max = w.length > 8 ? 2 : 1;
    let pick = '';
    let score = Infinity;
    const weigh = (v: string, n: number) => {
      const d = distance(w, v, max);
      if (d > max) return;
      // Fewest edits first, then the same first letter, then the more common word.
      const sc = d * 10 + (v[0] === w[0] ? 0 : 5) - Math.min(n, 1000) / 1000;
      if (sc < score) [score, pick] = [sc, v];
    };
    for (const [v, n] of vocab) weigh(v, n);
    for (const v of TR_WORDS.keys()) if (v.length > 3) weigh(v, 0);
    if (!pick) return w;
    changed = true;
    return TR_WORDS.get(pick) ?? pick;
  });
  return changed ? out.join(' ') : null;
}

/** The query as typed when it matches something, otherwise as corrected (`fixed`) when that does. */
export function resolveQuery(raw: string, docs: Doc[]): { query: Query | null; fixed: string | null } {
  const query = parseQuery(raw);
  const hits = (q: Query) => docs.some((d) => scoreDoc(d, q) >= 0);
  if (!query || hits(query)) return { query, fixed: null };
  const fixed = correct(raw, docs);
  const again = fixed ? parseQuery(fixed) : null;
  return again && hits(again) ? { query: again, fixed } : { query, fixed: null };
}

/** "No results for X. Showing Y instead." */
export const fixedNote = (tpl: string, typed: string, fixed: string) => tpl.replace(/\{(q|s)\}/g, (_, k) => (k === 'q' ? typed : fixed));
