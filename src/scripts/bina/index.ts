// The library building's life on the page: decides whether this device gets the
// film, builds it when the browser is idle, and keeps it (paused) while the
// visitor reads a document, so that Back returns to the open book at once.

import { navigate } from 'astro:transitions/client';
import { loadCourses, wireSearch, type BinaCfg } from './search';

type Film = Awaited<ReturnType<(typeof import('./film.js'))['createFilm']>>;

const html = document.documentElement;
let film: Film | null = null;
let building: { lang: string; done: Promise<Film | null> } | null = null;
let page: AbortController | null = null;
let canFilm: boolean | undefined;
let losses = 0;

/** A real GPU, enough memory and a connection that is not metered. */
function probe(): boolean {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string }; deviceMemory?: number };
  if (nav.connection?.saveData || /2g|3g/.test(nav.connection?.effectiveType ?? '') || (nav.deviceMemory ?? 8) < 3) return false;
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
}

const host = {
  /** Page scrolling stops while the visitor is inside a floor. */
  lock(on: boolean) {
    html.classList.toggle('bina-lock', on);
    document.dispatchEvent(new CustomEvent('bina:lock', { detail: on }));
  },
  cine(on: boolean) {
    html.classList.toggle('bina-cine', on);
  },
  /** Every floor and book is a history entry; leaving one goes back when that is where the visitor came from. */
  async step(to: string, from: string) {
    if (history.state?.from === to) history.back();
    else await navigate('#' + (to || 'bina'), { state: { from } });
  },
};

const idle = () =>
  new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 1200 }) : setTimeout(r, 200)));

async function build(stage: HTMLElement, cfg: BinaCfg): Promise<Film | null> {
  try {
    await idle();
    const [{ createFilm }, courses] = await Promise.all([import('./film.js'), loadCourses(cfg)]);
    return await createFilm(stage, cfg, courses, host);
  } catch (e) {
    console.warn('The library building could not be opened.', e);
    return null;
  }
}

/** Lift and search, wired once per stage: plain links until the film is ready. */
function wire(stage: HTMLElement, cfg: BinaCfg) {
  const mine = () => (film?.stage === stage && film.on ? film : null);
  const lift = stage.querySelector<HTMLElement>('[data-lift]')!;
  const btn = stage.querySelector<HTMLElement>('[data-lift-toggle]')!;
  const setLift = (open: boolean) => {
    lift.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
  };
  btn.addEventListener('click', () => setLift(!lift.classList.contains('is-open')));
  lift.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLElement>('a[data-f]');
    const f = mine();
    if (!a || !f || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    setLift(false);
    f.go('kat-' + cfg.floors[Number(a.dataset.f)].s);
  });
  stage.querySelector('[data-hit]')!.addEventListener('pointerdown', () => {
    setLift(false);
    stage.querySelector<HTMLElement>('[data-res]')!.hidden = true;
  });
  wireSearch(stage, cfg, (slug) => {
    const f = mine();
    f?.go('ders-' + slug);
    return !!f;
  });
}

/** The header is glass over the building and paper once the building has scrolled away. */
function watchHeader(section: HTMLElement, signal: AbortSignal) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const paper = meta?.content ?? '';
  let past: boolean | null = null;
  const update = () => {
    const bottom = section.getBoundingClientRect().bottom;
    // The last frame is scrolling away under the header: give the header a ground of its own.
    section.classList.toggle('is-leaving', bottom < innerHeight - 24);
    const now = bottom < 40;
    if (now === past) return;
    past = now;
    section.classList.toggle('is-past', now);
    if (meta) meta.content = now ? paper : '#1a2940';
  };
  addEventListener('scroll', update, { passive: true, signal });
  addEventListener('resize', update, { passive: true, signal });
  update();
}

async function open(section: HTMLElement) {
  page?.abort();
  const visit = (page = new AbortController());
  const cfg: BinaCfg = JSON.parse(section.querySelector('[data-bina-cfg]')!.textContent!);
  let stage = section.querySelector<HTMLElement>('[data-bina-stage]')!;
  watchHeader(section, visit.signal);

  if (film && film.lang === cfg.lang && !film.lost) {
    stage.replaceWith(film.stage);
    film.attach(section);
    return;
  }
  film?.dispose();
  film = null;

  canFilm ??= probe();
  if (building?.lang !== cfg.lang || !canFilm) {
    const fresh = stage.cloneNode(true) as HTMLElement;
    wire(stage, cfg);
    if (!canFilm) {
      section.classList.add('is-flat');
      return;
    }
    const done = build(stage, cfg).then((f) => {
      if (f)
        f.onLost = () => {
          // The browser took the GPU context away (memory, sleep): start again from the photo.
          f.dispose();
          if (film === f) film = null;
          f.stage.replaceWith(fresh);
          if (++losses > 2) canFilm = false;
          const here = document.querySelector<HTMLElement>('[data-bina]');
          if (here) open(here);
        };
      return f;
    });
    building = { lang: cfg.lang, done };
  }
  const mine = building;
  const built = await mine.done;
  if (building === mine) building = null;
  if (!built) {
    canFilm = false;
    section.classList.add('is-flat');
    return;
  }
  if (film !== built) {
    if (film || building) return built.dispose(); // the language changed meanwhile
    film = built;
  }
  if (visit.signal.aborted) return; // left the page while it was being built; the next visit gets it
  stage = section.querySelector<HTMLElement>('[data-bina-stage]')!;
  if (stage !== film.stage) stage.replaceWith(film.stage);
  film.attach(section);
}

document.addEventListener('astro:page-load', () => {
  const section = document.querySelector<HTMLElement>('[data-bina]');
  if (section) open(section);
});
document.addEventListener('astro:before-swap', () => {
  page?.abort();
  page = null;
  film?.detach();
});
