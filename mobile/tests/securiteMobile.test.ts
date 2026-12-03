/**
 * Audit de sécurité : règles côté application (MOB-5).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lienWebSur } from '../src/regles.ts';

test("seul un lien web s'ouvre depuis la fiche Culture", () => {
  assert.equal(lienWebSur('https://www.opera-clermont.fr/saison'), true);
  assert.equal(lienWebSur('http://exemple.fr'), true);
  assert.equal(lienWebSur('intent://scan/#Intent;scheme=zxing;end'), false);
  assert.equal(lienWebSur('javascript:alert(1)'), false);
  assert.equal(lienWebSur('outsee://compte'), false);
  assert.equal(lienWebSur('https://exemple.fr/a b'), false);
  assert.equal(lienWebSur(null), false);
  assert.equal(lienWebSur(''), false);
});
