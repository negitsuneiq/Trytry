/** Shortens at a word, with "…". Search results cut titles at about 65 characters and descriptions at about 160. */
export function cut(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const head = flat.slice(0, max - 1);
  const sp = head.lastIndexOf(' ');
  return (sp > max * 0.6 ? head.slice(0, sp) : head).replace(/[\s,;:.—-]+$/, '') + '…';
}

/** Room for a page's own title next to the site name. */
export const TITLE_ROOM = 51;

/** Like `cut`, but a number at the end stays ("… Example Sheet 4 (2015)"): it is what tells the title from its neighbours. */
export function cutMiddle(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const tail = flat.match(/(?:\s[^\s\d]+)?(?:\s\S*\d\S*){1,2}$/)?.[0] ?? '';
  return tail && tail.length < max / 2 ? cut(flat.slice(0, -tail.length), max - tail.length) + tail : cut(flat, max);
}
