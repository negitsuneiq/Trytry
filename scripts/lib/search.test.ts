// npm test — the search box: Turkish terms, course codes, typing mistakes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, makeDoc, parseQuery, resolveQuery, scoreDoc } from '../../src/scripts/search.ts';

const docs = [
  makeDoc({ code: '18.100A', title: 'Real Analysis', people: 'Casey Rodriguez', rest: 'MIT Analysis' }),
  makeDoc({ code: 'MATH 131', title: 'Topology I: Continuity and Homeomorphisms', people: 'Brian Ullery', rest: 'Harvard Topology' }),
  makeDoc({ code: null, title: 'Lebesgue Measure and Integration', people: 'Terence Tao', rest: 'UCLA Measure theory' }),
];
const find = (q: string) => {
  const { query, fixed } = resolveQuery(q, docs);
  return { hits: query ? docs.flatMap((d, i) => (scoreDoc(d, query) >= 0 ? [i] : [])) : [], fixed };
};

test('Turkish terms find English titles, with and without diacritics', () => {
  assert.deepEqual(find('gerçel analiz').hits, [0]);
  assert.deepEqual(find('süreklilik').hits, [1]);
  assert.deepEqual(find('OLCU TEORISI').hits, [2]);
});

test('course codes match without separators', () => {
  assert.deepEqual(find('18100').hits, [0]);
  assert.deepEqual(find('math131').hits, [1]);
});

test('a typing mistake is corrected only when nothing matches', () => {
  assert.deepEqual(find('contniuity'), { hits: [1], fixed: 'continuity' });
  assert.deepEqual(find('lebesque'), { hits: [2], fixed: 'lebesgue' });
  assert.deepEqual(find('topolji'), { hits: [1], fixed: 'topoloji' });
  assert.equal(find('continuity').fixed, null);
  assert.deepEqual(find('zzzzzzz'), { hits: [], fixed: null });
});

test('edit distance', () => {
  assert.equal(distance('analysis', 'analysis', 2), 0);
  assert.equal(distance('anaylsis', 'analysis', 2), 1);
  assert.equal(distance('abc', 'xyz', 1), 2);
});

test('an empty query matches everything', () => assert.equal(parseQuery('  '), null));
