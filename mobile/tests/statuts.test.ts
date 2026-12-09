/**
 * Les statuts d'une carte d'Explorer : flash, en cours, à la une (retour du
 * 2026-12-09). Le premier donne la couleur du halo.
 *
 * Lancement : npm test (lanceur intégré à Node, aucune dépendance).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { FILTRES_STATUT, statutsCarte } from '../src/regles.ts';

test('statutsCarte : aucun statut pour une soirée ordinaire', () => {
  assert.deepEqual(statutsCarte({ flash: false, enCours: false, sponsorise: false }), []);
});

test('statutsCarte : flash avant en cours, en cours avant à la une', () => {
  assert.deepEqual(statutsCarte({ flash: true, enCours: true, sponsorise: true }), ['flash', 'en_cours', 'une']);
  assert.deepEqual(statutsCarte({ flash: false, enCours: true, sponsorise: true }), ['en_cours', 'une']);
  assert.deepEqual(statutsCarte({ flash: false, enCours: false, sponsorise: true }), ['une']);
});

test('FILTRES_STATUT : les codes sont ceux que le serveur accepte (?statut=)', () => {
  assert.deepEqual(FILTRES_STATUT.map((f) => f.code), ['en_cours', 'flash', 'une']);
});
