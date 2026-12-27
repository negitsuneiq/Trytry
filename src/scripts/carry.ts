// Carrying the reading list to another browser: the list itself travels in the
// fragment of a link to /saved/ (#l=…). Browsers never send the fragment to
// the server, so the list still goes nowhere but to whoever opens the link.

import { read, type Carried } from './saved';

const ID = /^[a-z0-9][a-z0-9-]{0,199}$/;
const MAX_CHARS = 200_000;

const toUrl = (b: Uint8Array) => {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromUrl = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const through = async (b: Uint8Array, t: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(t as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer());

/** The list as the value of `#l=`, or null when there is nothing to carry. First letter: z = deflated, j = plain. */
export async function pack(): Promise<string | null> {
  const d = read();
  if (!d.d.length && !d.c.length && !d.f.length) return null;
  const sec = (ts: number) => Math.round(ts / 1000);
  const body: Carried = { v: 1, d: d.d.map((e) => [e[0], sec(e[1])]), c: d.c.map((e) => [e[0], sec(e[1])]), f: d.f.map((e) => (e[2] ? [e[0], sec(e[1]), e[2]] : [e[0], sec(e[1])])) };
  const bytes = new TextEncoder().encode(JSON.stringify(body));
  try {
    return 'z' + toUrl(await through(bytes, new CompressionStream('deflate-raw')));
  } catch {
    return 'j' + toUrl(bytes);
  }
}

/** The carried list, or null when the text is not one. Only well-formed ids get through: they end up in links. */
export async function unpack(s: string): Promise<Carried | null> {
  if (s.length > MAX_CHARS) return null;
  try {
    const raw = fromUrl(s.slice(1));
    const bytes = s[0] === 'z' ? await through(raw, new DecompressionStream('deflate-raw')) : s[0] === 'j' ? raw : null;
    if (!bytes) return null;
    const o = JSON.parse(new TextDecoder().decode(bytes)) as Partial<Carried>;
    if (o?.v !== 1) return null;
    const rows = (x: unknown): [string, number, string?][] =>
      Array.isArray(x)
        ? x
            .filter((e) => Array.isArray(e) && typeof e[0] === 'string' && ID.test(e[0]) && Number.isFinite(e[1]))
            .map((e) => (typeof e[2] === 'string' && ID.test(e[2]) ? [e[0], e[1], e[2]] : [e[0], e[1]]))
        : [];
    const out: Carried = { v: 1, d: rows(o.d), c: rows(o.c), f: rows(o.f) };
    return out.d.length + out.c.length + out.f.length ? out : null;
  } catch {
    return null;
  }
}
