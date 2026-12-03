/**
 * Les règles de l'espace pro et de l'administration (src/reglesPro.ts).
 *
 * Lancement : npm test (lanceur intégré à Node, aucune dépendance).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  annoncerTypeEtablissement, ecouterTypeEtablissement, estUnClub, libelleVoirPlus, memePosition, PAS_LISTE, plafondSuivant,
  questionRefusCollaboration, questionSignalementTraite, reprendreChamp, tranche,
} from '../src/reglesPro.ts';

// ─── Listes longues ─────────────────────────────────────────────────────────

const cent = Array.from({ length: 120 }, (_, i) => i);

test('tranche : une liste courte est rendue entière', () => {
  const liste = [1, 2, 3];
  const { visibles, reste } = tranche(liste, PAS_LISTE);
  assert.equal(visibles, liste);
  assert.equal(reste, 0);
});

test('tranche : une liste longue est coupée au plafond', () => {
  const { visibles, reste } = tranche(cent, 50);
  assert.equal(visibles.length, 50);
  assert.equal(visibles[49], 49);
  assert.equal(reste, 70);
});

test('tranche : un plafond négatif ou décimal ne casse rien', () => {
  assert.equal(tranche(cent, -3).visibles.length, 0);
  assert.equal(tranche(cent, 10.7).visibles.length, 10);
});

test('plafondSuivant : un pas de plus, sans dépasser la liste', () => {
  assert.equal(plafondSuivant(50, 120), 100);
  assert.equal(plafondSuivant(100, 120), 120);
  assert.equal(plafondSuivant(50, 120, 10), 60);
});

test('plafondSuivant : une liste raccourcie ne fait pas reculer le plafond', () => {
  assert.equal(plafondSuivant(100, 30), 100);
});

test('libelleVoirPlus : dit combien restent', () => {
  assert.equal(libelleVoirPlus(70), 'Voir plus (70)');
  assert.equal(libelleVoirPlus(0), 'Voir plus');
});

// ─── Formulaire rechargé ────────────────────────────────────────────────────

test('reprendreChamp : premier chargement, le serveur l\'emporte', () => {
  assert.equal(reprendreChamp('Le Zinc', '', undefined), 'Le Zinc');
});

test('reprendreChamp : champ pas modifié, la valeur du serveur est reprise', () => {
  assert.equal(reprendreChamp('Le Zinc (nouveau)', 'Le Zinc', 'Le Zinc'), 'Le Zinc (nouveau)');
});

test('reprendreChamp : saisie en cours, elle est gardée', () => {
  assert.equal(reprendreChamp('Le Zinc', 'Le Zinc Bar', 'Le Zinc'), 'Le Zinc Bar');
});

test('reprendreChamp : positions comparées par valeur', () => {
  const a = { latitude: 45.77, longitude: 3.08 };
  const serveur = { latitude: 45.78, longitude: 3.09 };
  assert.deepEqual(reprendreChamp(serveur, { ...a }, a, memePosition), serveur);
  const deplacee = { latitude: 45.7, longitude: 3.1 };
  assert.deepEqual(reprendreChamp(serveur, deplacee, a, memePosition), deplacee);
});

test('memePosition : absence et valeurs', () => {
  assert.equal(memePosition(null, null), true);
  assert.equal(memePosition(null, { latitude: 1, longitude: 2 }), false);
  assert.equal(memePosition({ latitude: 1, longitude: 2 }, { latitude: 1, longitude: 2 }), true);
});

// ─── Type d'établissement ───────────────────────────────────────────────────

test('estUnClub : seul le type club', () => {
  assert.equal(estUnClub('club'), true);
  assert.equal(estUnClub('bar'), false);
  assert.equal(estUnClub(null), false);
  assert.equal(estUnClub(undefined), false);
});

test('annoncerTypeEtablissement : prévient les abonnés, plus après désabonnement', () => {
  const recus: string[] = [];
  const arreter = ecouterTypeEtablissement((t) => recus.push(t));
  annoncerTypeEtablissement('club');
  arreter();
  annoncerTypeEtablissement('bar');
  assert.deepEqual(recus, ['club']);
});

// ─── Confirmations ──────────────────────────────────────────────────────────

test('questions de confirmation : nomment qui et quoi', () => {
  assert.match(questionRefusCollaboration('Le Zinc', 'Soirée mousse'), /Le Zinc.*« Soirée mousse »/);
  assert.match(questionSignalementTraite('Léa', 'Martin'), /Léa Martin comme traité/);
});
