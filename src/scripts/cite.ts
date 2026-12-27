// "Cite": builds BibTeX and a plain-text reference in the browser from the
// structured data the document page already carries, and copies them.

interface Ld {
  '@type': string | string[];
  name: string;
  author?: { name: string }[];
  datePublished?: string;
  learningResourceType?: string;
  provider?: { name: string };
  isBasedOn?: string;
}

const tex = (s: string) => s.replace(/[\\{}]/g, '').replace(/([&%$#_])/g, '\\$1');
const ascii = (s: string) => s.normalize('NFKD').replace(/[^A-Za-z0-9]/g, '').toLowerCase();

export function references(d: Ld, today: string, accessed: string): { bib: string; text: string } {
  const people = (d.author ?? []).map((a) => a.name);
  const last = people[0]?.trim().split(/\s+/).pop() ?? d.provider?.name.split(' ').pop() ?? 'anon';
  const word = d.name.split(/\s+/).find((w) => ascii(w).length > 3 && !/\d/.test(w)) ?? 'notes';
  const kind = [d.learningResourceType, d.provider?.name].filter(Boolean).join(', ');
  const url = d.isBasedOn ?? location.href;
  const fields: [string, string | undefined][] = [
    ['author', people.length ? people.map(tex).join(' and ') : undefined],
    ['title', `{${tex(d.name)}}`],
    ['year', d.datePublished],
    ['howpublished', tex(kind)],
    ['url', url],
    ['urldate', today],
  ];
  const bib = `@misc{${ascii(last)}${d.datePublished ?? ''}${ascii(word)},\n${fields.filter(([, v]) => v).map(([k, v]) => `  ${k} = {${v}}`).join(',\n')}\n}`;
  const who = people.length ? `${people.join(', ')}. ` : '';
  const text = `${who}“${d.name}”. ${kind}${d.datePublished ? `, ${d.datePublished}` : ''}. ${url} (${accessed} ${today}).`;
  return { bib, text };
}

function record(): Ld | null {
  for (const el of document.querySelectorAll('script[type="application/ld+json"]')) {
    const o = JSON.parse(el.textContent ?? '{}') as Ld;
    if ([o['@type']].flat().includes('LearningResource')) return o;
  }
  return null;
}

/** Clipboard API where it is allowed, else the old selection copy. */
async function copy(text: string, from: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(from);
    const sel = getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    return document.execCommand('copy');
  }
}

let wired = false;
export function initCite(): void {
  if (wired) return;
  wired = true;
  document.addEventListener('click', async (e) => {
    const target = e.target as Element | null;
    const btn = target?.closest<HTMLButtonElement>('[data-cite]');
    if (btn) {
      const box = document.getElementById('cite');
      const d = record();
      if (!box || !d) return;
      const open = box.hidden;
      if (open) {
        const now = new Date();
        const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
        const r = references(d, today, box.dataset.accessed ?? '');
        box.querySelector('[data-cite-text]')!.textContent = r.text;
        box.querySelector('[data-cite-bib]')!.textContent = r.bib;
      }
      box.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      return;
    }
    const cp = target?.closest<HTMLButtonElement>('[data-cite-copy]');
    const src = cp && document.querySelector<HTMLElement>(`[data-cite-${cp.dataset.citeCopy}]`);
    if (!cp || !src) return;
    if (!(await copy(src.textContent ?? '', src))) return;
    const label = cp.dataset.label ?? cp.textContent ?? '';
    cp.textContent = cp.dataset.copied ?? label;
    setTimeout(() => (cp.textContent = label), 1800);
  });
}
