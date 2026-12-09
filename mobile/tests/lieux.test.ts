/**
 * La fiche d'un établissement et la couleur d'un événement (essai sur
 * iPhone du 2026-12-08).
 *
 * Lancement : npm test (lanceur intégré à Node, aucune dépendance).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lienItineraire, rubriqueEvenement } from '../src/regles.ts';

test('rubriqueEvenement : une partie de club est rouge Sport, une soirée bleu Outsee', () => {
  assert.equal(rubriqueEvenement({ sport: 'foot5' }), 'sport');
  assert.equal(rubriqueEvenement({ sport: null }), 'bleu');
  assert.equal(rubriqueEvenement({}), 'bleu');
});

const lieu = { nom: 'Chez Margot', adresse: '3 rue des Gras', ville: 'Clermont-Ferrand', latitude: null, longitude: null };

test('lienItineraire : Plans sur iOS, sur la position quand elle est connue', () => {
  assert.equal(
    lienItineraire('ios', { ...lieu, latitude: 45.77, longitude: 3.08 }),
    'https://maps.apple.com/?ll=45.77,3.08&q=Chez%20Margot',
  );
});

test("lienItineraire : sans position, l'adresse", () => {
  assert.equal(
    lienItineraire('android', lieu),
    'geo:0,0?q=Chez%20Margot%2C%203%20rue%20des%20Gras%2C%20Clermont-Ferrand',
  );
});

test("lienItineraire : ni position ni adresse, pas d'itinéraire", () => {
  assert.equal(lienItineraire('ios', { ...lieu, adresse: '', ville: ' ' }), null);
});
