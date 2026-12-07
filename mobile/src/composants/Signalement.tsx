/**
 * Signaler un événement publié par un étudiant (guideline Apple 1.2 : tout
 * contenu publié par un utilisateur doit pouvoir être signalé).
 *
 * Le signalement vise l'auteur, par la même file de modération que
 * « Signaler ce profil » (moderation.php, action report) ; les précisions
 * nomment l'événement pour que l'équipe le retrouve.
 */

import React, { useState } from 'react';

import { actions, ErreurApi } from '../api';
import { useJeton } from '../session';
import { fs, lh, lsEm } from '../theme';
import { useTheme } from '../useTheme';
import { Bouton } from './Bouton';
import { Feuille } from './Feuille';
import { Champ, Selecteur } from './Formulaire';
import { Display, T } from './Texte';
import { useToast } from './Toast';

export const MOTIFS_SIGNALEMENT = [
  { valeur: 'contenu_inapproprie', libelle: 'Contenu inapproprié' },
  { valeur: 'harcelement', libelle: 'Harcèlement ou intimidation' },
  { valeur: 'spam', libelle: 'Spam ou publicité' },
  { valeur: 'usurpation', libelle: "Usurpation d'identité" },
  { valeur: 'autre', libelle: 'Autre' },
];

export type CibleSignalement = { auteurId: number; titre: string; evenementId: number };

export function FeuilleSignalementEvenement({ cible, onClose }: { cible: CibleSignalement | null; onClose: () => void }) {
  const { c } = useTheme();
  const jeton = useJeton();
  const toast = useToast();
  const [motif, setMotif] = useState('contenu_inapproprie');
  const [details, setDetails] = useState('');
  const [envoi, setEnvoi] = useState(false);

  async function envoyer() {
    if (!cible || envoi) return;
    setEnvoi(true);
    try {
      const precision = `Événement « ${cible.titre} » (n° ${cible.evenementId})${details.trim() ? ` : ${details.trim()}` : ''}`;
      const rep = await actions.moderation(jeton, { action: 'report', target_id: cible.auteurId, motif, details: precision.slice(0, 500) });
      toast(rep.message || 'Signalement envoyé.', 'success');
      setMotif('contenu_inapproprie');
      setDetails('');
      onClose();
    } catch (e) {
      toast(e instanceof ErreurApi ? e.message : 'Erreur réseau', 'error');
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Feuille visible={cible !== null} onClose={onClose}>
      <Display taille={fs[6]} interligne={lh.tight} style={{ marginBottom: 6, letterSpacing: lsEm.tight * fs[7] }}>Signaler cet événement</Display>
      <T taille={fs[3]} poids={500} couleur={c.grisFonce} interligne={lh.snug} style={{ marginBottom: 20 }}>
        Ton signalement est envoyé à l&apos;équipe de modération. Il reste anonyme pour son auteur.
      </T>
      <Selecteur etiquette="Motif" valeur={motif} onChange={setMotif} options={MOTIFS_SIGNALEMENT} />
      <Champ etiquette="Précisions (facultatif)" value={details} onChangeText={setDetails} multiligne maxLength={400}
        placeholder="Ce qui pose problème, si tu veux le préciser." numberOfLines={3} />
      <Bouton libelle="Envoyer le signalement" plein chargement={envoi} onPress={envoyer} />
      <Bouton libelle="Annuler" variante="contour" plein onPress={onClose} style={{ marginTop: 12 }} />
    </Feuille>
  );
}
