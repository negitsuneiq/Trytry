// npm test — licence detection on the wordings that have fooled it before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectLicense } from './license.ts';

const lic = (s: string) => detectLicense(s).license;

test('a function space is not a licence', () => {
  assert.equal(lic('well-defined because f ∈ Cc0 (Rn ) and Γn ∈ L1loc (Rn ). Also, standard'), 'unknown');
  assert.equal(lic('released under CC0 1.0 Universal'), 'CC0-1.0');
  assert.equal(lic('Creative Commons Zero'), 'CC0-1.0');
});

test('a picture credit does not license the document', () => {
  assert.equal(lic('18.05 Spring 2022 This image is in the public domain. 1/23 Announcements'), 'unknown');
  assert.equal(lic('Image courtesy of xkcd. License: CC BY-NC. https://xkcd.com/904/'), 'unknown');
  assert.equal(lic('Green, Stokes and Gauss). Image source: Wikimedia, CC BY-SA). 32.2. Proving'), 'unknown');
  assert.equal(lic('Image: xkcd, CC BY-NC. ' + 'x '.repeat(120) + 'These notes are licensed under CC BY-SA 4.0.'), 'CC-BY-SA-4.0');
});

test('a statement about the document counts', () => {
  assert.equal(lic('Update, August, 2019. This document is placed in the public domain.'), 'Public-Domain');
  assert.equal(lic('This work is licensed under https://creativecommons.org/licenses/by-nc-sa/4.0/'), 'CC-BY-NC-SA-4.0');
});

test('an exclusion is seen across a line break', () => {
  const f = detectLicense('© Getty Images. All rights reserved. This content is excluded from our\nCreative Commons license. For more');
  assert.equal(f.excluded, true);
  assert.equal(f.license, 'all-rights-reserved');
});
