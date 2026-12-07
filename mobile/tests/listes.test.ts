/**
 * Longues listes : pagination par tranches et rechargement au retour.
 *
 * Lancement : npm test (lanceur intégré à Node, aucune dépendance).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { AGE_MAX_AU_RETOUR, aRecharger, ajouterSansDoublon, noterEcriture, versionEcritures } from '../src/listes.ts';

test('une page ajoutée garde l’ordre et écarte les doublons', () => {
  const liste = [{ id: 1 }, { id: 2 }, { id: 3 }];
  // Une soirée publiée entre deux appels décale la pagination : la 3 revient.
  const page = [{ id: 3 }, { id: 4 }, { id: 5 }];
  assert.deepEqual(ajouterSansDoublon(liste, page).map((e) => e.id), [1, 2, 3, 4, 5]);
  assert.deepEqual(ajouterSansDoublon([], page).map((e) => e.id), [3, 4, 5]);
});

test('un écran jamais chargé se charge', () => {
  assert.equal(aRecharger(null, 1000, 0), true);
});

test('changer d’onglet ne recharge pas des données fraîches', () => {
  assert.equal(aRecharger({ le: 1000, version: 2 }, 1000 + 5_000, 2), false);
});

test('une écriture depuis le dernier chargement recharge', () => {
  assert.equal(aRecharger({ le: 1000, version: 2 }, 1000 + 5_000, 3), true);
});

test('au-delà d’une minute, on recharge même sans écriture', () => {
  assert.equal(aRecharger({ le: 0, version: 0 }, AGE_MAX_AU_RETOUR, 0), true);
  assert.equal(aRecharger({ le: 0, version: 0 }, AGE_MAX_AU_RETOUR - 1, 0), false);
});

test('chaque écriture augmente la version', () => {
  const avant = versionEcritures();
  noterEcriture();
  noterEcriture();
  assert.equal(versionEcritures(), avant + 2);
});
