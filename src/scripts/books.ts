// Books page: client-side topic select and title/author filter over the
// server-rendered list. The topic lives in the address bar (?topic=slug).

import { fixedNote, makeDoc, resolveQuery, scoreDoc } from './search';

export function initBooks() {
  const root = document.querySelector<HTMLElement>('[data-books]');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1';
  const q = root.querySelector<HTMLInputElement>('[data-q]')!;
  const sel = root.querySelector<HTMLSelectElement>('[data-topic]')!;
  const count = root.querySelector<HTMLElement>('[data-books-count]')!;
  const empty = root.querySelector<HTMLElement>('[data-empty]')!;
  const clear = root.querySelector<HTMLButtonElement>('[data-clear]')!;
  const items = [...root.querySelectorAll<HTMLElement>('[data-book]')].map((el) => ({
    el,
    topics: (el.dataset.topics ?? '').split(' '),
    doc: makeDoc({ title: el.dataset.title ?? '', people: el.dataset.by, rest: (el.dataset.topics ?? '').replace(/-/g, ' ') }),
  }));
  const docs = items.map((it) => it.doc);
  const fixedEl = root.querySelector<HTMLElement>('[data-fixed]')!;

  const fromUrl = new URLSearchParams(location.search).get('topic') ?? '';
  if ([...sel.options].some((o) => o.value === fromUrl)) sel.value = fromUrl;

  const apply = () => {
    const topic = sel.value;
    const typed = q.value.trim();
    const { query, fixed } = resolveQuery(typed, docs);
    fixedEl.hidden = !fixed;
    fixedEl.textContent = fixed ? fixedNote(fixedEl.dataset.template!, typed, fixed) : '';
    let n = 0;
    for (const it of items) {
      const ok = (!topic || it.topics.includes(topic)) && (!query || scoreDoc(it.doc, query) >= 0);
      it.el.hidden = !ok;
      if (ok) n++;
    }
    count.textContent = (n === 1 ? count.dataset.one! : count.dataset.many!).replace(/\d+/, String(n));
    empty.hidden = n > 0;
    clear.hidden = !topic && !q.value;
    const url = new URL(location.href);
    if (topic) url.searchParams.set('topic', topic);
    else url.searchParams.delete('topic');
    history.replaceState(history.state, '', url);
  };

  q.addEventListener('input', apply);
  sel.addEventListener('change', apply);
  clear.addEventListener('click', () => {
    q.value = '';
    sel.value = '';
    apply();
    q.focus();
  });
  apply();
}
