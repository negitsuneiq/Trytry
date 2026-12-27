// Structured data (schema.org JSON-LD) for the base layout. Document pages are
// recognised from their URL, so the page itself needs no extra props.
import { documents, universityBySlug } from './data';
import type { Course } from './courses';
import { LICENSE_INFO } from './schema';
import { plainTex } from './math';
import { SITE } from '../site.config';
import { t, type Lang } from '../i18n/strings';

const docById = new Map(documents.map((d) => [d.id, d]));
const TYPE_LABEL: Record<string, string> = {
  'lecture-notes': 'Lecture notes',
  'problem-set': 'Problem set',
  exam: 'Exam',
  book: 'Book',
  other: 'Course material',
};

/** `/<base>/<lang>/doc/<id>` → the document record, if the path is a document page. */
export function docFromPath(pathname: string, base: string): import('./schema').DocumentRecord | undefined {
  const m = /^\/(?:en|tr)\/doc\/([^/]+)\/?$/.exec(pathname.slice(base.replace(/\/$/, '').length));
  return m ? docById.get(decodeURIComponent(m[1])) : undefined;
}

export function documentJsonLd(doc: import('./schema').DocumentRecord, url: string) {
  const uni = universityBySlug.get(doc.university);
  const license = doc.license_url ?? LICENSE_INFO[doc.license]?.url ?? undefined;
  return {
    '@context': 'https://schema.org',
    '@type': ['CreativeWork', 'LearningResource'],
    name: plainTex(doc.title),
    url,
    author: doc.authors.map((name) => ({ '@type': 'Person', name })),
    inLanguage: 'en',
    educationalLevel: doc.level === 'graduate' ? 'Graduate' : 'Undergraduate',
    learningResourceType: TYPE_LABEL[doc.type] ?? 'Course material',
    isAccessibleForFree: true,
    ...(license ? { license } : {}),
    ...(doc.year ? { datePublished: String(doc.year) } : {}),
    ...(doc.description ? { description: doc.description } : {}),
    isBasedOn: doc.source_url,
    ...(uni ? { provider: { '@type': 'CollegeOrUniversity', name: uni.name, url: uni.department_url } } : {}),
  };
}

/** The trail above a page's heading: [name, absolute URL] from the outside in. */
export function breadcrumbJsonLd(trail: [string, string][]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
  };
}

export function courseJsonLd(course: Course, url: string, description: string) {
  const uni = universityBySlug.get(course.university);
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: plainTex(course.title),
    ...(course.code ? { courseCode: course.code } : {}),
    description,
    url,
    inLanguage: 'en',
    isAccessibleForFree: true,
    educationalLevel: course.level === 'graduate' ? 'Graduate' : 'Undergraduate',
    ...(course.instructors.length ? { author: course.instructors.slice(0, 4).map((name) => ({ '@type': 'Person', name })) } : {}),
    ...(uni ? { provider: { '@type': 'CollegeOrUniversity', name: uni.name, url: uni.department_url } } : {}),
  };
}

export function courseListJsonLd(list: Course[], urlOf: (c: Course) => string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: list.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: urlOf(c) })),
  };
}

export function websiteJsonLd(lang: Lang, url: string, libraryUrl: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.name,
    url,
    inLanguage: lang,
    description: t(lang).meta.description,
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${libraryUrl}?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}
