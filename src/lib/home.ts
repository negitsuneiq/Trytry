// Build-time data for the home page scenes. Everything is derived from
// documents.json, so the page tells the truth about the catalogue.

import { documents, universities, docsForUniversity } from './data';
import type { DocType, DocumentRecord } from './schema';

/** Documents per type, in the order the definition sentence names them. */
export const typeCounts: Record<DocType, number> = { 'lecture-notes': 0, 'problem-set': 0, exam: 0, book: 0, other: 0 };
for (const d of documents) typeCounts[d.type]++;

export function samplesOfType(type: DocType, n = 3): DocumentRecord[] {
  return documents.filter((d) => d.type === type && d.hosted).slice(0, n);
}

/** One plate per ranked department, with what is already on the shelves. */
export const departmentPlates = universities.map((u) => {
  const docs = docsForUniversity(u.slug);
  return { u, count: docs.length, samples: docs.filter((d) => d.hosted).slice(0, 3) };
});
