// Course search over the building. It works before (and without) the film:
// results are links to course pages, which the film turns into "fly to the book".

import { fold } from '../search';
import { COL } from './art.js';
import type { BinaCourse, BinaFloor } from '../../lib/bina';

export interface BinaCfg {
  lang: 'en' | 'tr';
  locale: string;
  assets: string;
  data: string;
  course: string;
  doc: string;
  topics: string[];
  floors: BinaFloor[];
  s: Record<string, string> & { courses: string[]; docs: string[]; pages: string[]; types: string[] };
}

let data: Promise<BinaCourse[]> | null = null;
export function loadCourses(cfg: BinaCfg): Promise<BinaCourse[]> {
  data ??= fetch(cfg.data).then((r) => {
    if (!r.ok) throw new Error(`${cfg.data}: ${r.status}`);
    return r.json();
  });
  data.catch(() => (data = null));
  return data;
}

const el = (tag: string, text = '') => Object.assign(document.createElement(tag), { textContent: text });

/** `open` returns true when the film takes the visitor to the course itself. */
export function wireSearch(stage: HTMLElement, cfg: BinaCfg, open: (slug: string) => boolean) {
  const input = stage.querySelector<HTMLInputElement>('[data-q]')!;
  const box = stage.querySelector<HTMLElement>('[data-res]')!;
  const floorOf = new Map(cfg.floors.map((f, i) => [f.s, i]));
  let index: { all: string; title: string; c: BinaCourse }[] | null = null;

  const row = (c: BinaCourse) => {
    const i = floorOf.get(c.u)!;
    const a = el('a') as HTMLAnchorElement;
    const chip = el('i');
    const title = el('span', c.t);
    a.href = `${cfg.course}${c.s}/`;
    chip.style.background = COL[c.p[0]] ?? '#111';
    title.lang = 'en';
    const sub = el('small', [cfg.s.floor.replace('{n}', String(i + 1)), cfg.floors[i].k, c.k].filter(Boolean).join(', '));
    sub.lang = cfg.lang;
    title.append(sub);
    a.append(chip, title);
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button || !open(c.s)) return;
      e.preventDefault();
      box.hidden = true;
      input.value = '';
      input.blur();
    });
    return a;
  };

  const run = async () => {
    const q = fold(input.value.trim()).split(/\s+/).filter(Boolean);
    if (!index) {
      try {
        index = (await loadCourses(cfg)).map((c) => ({
          all: fold([c.t, c.k, c.i.join(' '), cfg.floors[floorOf.get(c.u)!].k, cfg.topics[c.p[0]]].join(' ')),
          title: fold(c.t),
          c,
        }));
      } catch {
        if (q.length) {
          box.replaceChildren(el('p', cfg.s.searchFailed));
          box.hidden = false;
        }
        return;
      }
      return run(); // the text may have changed meanwhile
    }
    if (!q.length) {
      box.hidden = true;
      return;
    }
    const hits = index
      .filter((x) => q.every((w) => x.all.includes(w)))
      .sort((a, b) => Number(b.title.startsWith(q[0])) - Number(a.title.startsWith(q[0])) || b.c.d.length - a.c.d.length)
      .slice(0, 12);
    box.replaceChildren(...(hits.length ? hits.map((h) => row(h.c)) : [el('p', cfg.s.searchNone)]));
    box.hidden = false;
  };

  input.addEventListener('input', run);
  input.addEventListener('focus', run);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') box.querySelector('a')?.click();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      box.querySelector('a')?.focus();
    }
  });
  box.addEventListener('keydown', (e) => {
    const at = document.activeElement;
    const to = e.key === 'ArrowDown' ? at?.nextElementSibling : e.key === 'ArrowUp' ? (at?.previousElementSibling ?? input) : null;
    if (!to) return;
    e.preventDefault();
    (to as HTMLElement).focus();
  });
}
