// "/" puts the cursor in the page's search box; on pages without one it opens
// the library with the cursor in its search.

import { navigate } from 'astro:transitions/client';

const visible = (el: HTMLElement) => el.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? el.offsetParent !== null;
const box = () => [...document.querySelectorAll<HTMLInputElement>('main input[type="search"]')].find(visible);

let wired = false;
let pending = false;
export function initHotkeys(): void {
  if (pending) {
    pending = false;
    box()?.focus();
  }
  if (wired) return;
  wired = true;
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    if ((e.target as Element | null)?.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    const b = box();
    if (b) {
      b.focus();
      b.select();
      return;
    }
    const library = document.querySelector<HTMLAnchorElement>('.site-header a[href$="/library/"]');
    if (library) {
      pending = true;
      void navigate(library.href);
    }
  });
}
