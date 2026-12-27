// Build-time data for the library building on the home page (src/scripts/bina).
// One floor per university, tallest collection at street level; every book on a
// shelf is a real course. Short keys: the course file is fetched by the browser.

import { courses } from './courses';
import { universities } from './data';
import { uniShort } from './cover';
import { DOC_TYPES } from './schema';
import { topicName } from './topics';

/** Floors of the 3D model. */
const FLOORS = 19;

/** Order of the colour and pattern tables in src/scripts/bina/art.js. */
export const BINA_TOPICS = [
  'logic',
  'information-computation',
  'combinatorics',
  'number-theory',
  'algebraic-geometry',
  'algebra',
  'topology',
  'geometry',
  'mathematical-physics',
  'dynamical-systems',
  'differential-equations',
  'analysis',
  'functional-analysis',
  'numerical-analysis',
  'optimization',
  'probability',
  'statistics',
];
export const binaTopicNames = (lang: 'en' | 'tr') => BINA_TOPICS.map((t) => topicName(t, lang));

export interface BinaFloor {
  /** university slug */
  s: string;
  /** full name */
  n: string;
  /** short name, lettered on the building */
  k: string;
  courses: number;
  docs: number;
}

export const binaFloors: BinaFloor[] = universities
  .map((u) => {
    const cs = courses.filter((c) => c.university === u.slug);
    return { s: u.slug, n: u.name, k: uniShort(u.slug, u.name), courses: cs.length, docs: cs.reduce((n, c) => n + c.docs.length, 0) };
  })
  .filter((f) => f.courses > 0)
  .sort((a, b) => b.courses - a.courses || b.docs - a.docs)
  .slice(0, FLOORS);

export interface BinaCourse {
  /** slug of the course page */
  s: string;
  /** university slug */
  u: string;
  /** code */
  k: string | null;
  t: string;
  /** first three instructors, and how many there are */
  i: string[];
  m: number;
  /** topics, as indices into BINA_TOPICS */
  p: number[];
  /** pages in all */
  g: number;
  /** documents: label, DOC_TYPES index, pages, id ("~" stands for the course slug), term heading or 0 */
  d: [string, number, number | null, string, string | 0][];
}

export const binaCourses = (): BinaCourse[] => {
  const known = new Set(binaFloors.map((f) => f.s));
  return courses
    .filter((c) => known.has(c.university))
    .map((c) => ({
      s: c.slug,
      u: c.university,
      k: c.code,
      t: c.title,
      i: c.instructors.slice(0, 3),
      m: c.instructors.length,
      p: c.topics.map((t) => BINA_TOPICS.indexOf(t)).filter((i) => i >= 0),
      g: c.pages,
      d: c.docs.map((d) => [
        c.labels[d.id],
        DOC_TYPES.indexOf(d.type),
        d.pages,
        d.id.startsWith(c.slug) ? '~' + d.id.slice(c.slug.length) : d.id,
        c.terms[d.id] ?? 0,
      ]),
    }));
};
