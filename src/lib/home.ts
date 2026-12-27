// Build-time data for the home page scenes. Everything is derived from
// documents.json, so the page tells the truth about the catalogue.

import { documents, universities, docsForUniversity } from './data';
import type { DocType, DocumentRecord } from './schema';

/** Documents per type, in the order the definition sentence names them. */
export const typeCounts: Record<DocType, number> = { 'lecture-notes': 0, 'problem-set': 0, exam: 0, book: 0, other: 0 };
for (const d of documents) typeCounts[d.type]++;

/** Hosted documents to show as covers: the fullest ones, notes before exercises, each from a different course. */
function covers(docs: DocumentRecord[], n = 3): DocumentRecord[] {
  const notes = (d: DocumentRecord) => Number(d.type === 'lecture-notes' || d.type === 'book');
  const seen = new Set<string>();
  const all = docs.filter((d) => d.hosted).sort((a, b) => notes(b) - notes(a) || (b.pages ?? 0) - (a.pages ?? 0) || a.id.localeCompare(b.id));
  const own = all.filter((d) => {
    const course = `${d.university} ${d.course_code ?? d.course_title ?? d.id}`;
    return !seen.has(course) && seen.add(course);
  });
  return [...own, ...all.filter((d) => !own.includes(d))].slice(0, n);
}

export function samplesOfType(type: DocType, n = 3): DocumentRecord[] {
  return covers(documents.filter((d) => d.type === type), n);
}

/** One plate per ranked department, with what is already on the shelves. */
export const departmentPlates = universities.map((u) => {
  const docs = docsForUniversity(u.slug);
  return { u, count: docs.length, samples: covers(docs) };
});
