/**
 * La carte d'un événement de l'espace Culture.
 *
 * Le gabarit des soirées (GabaritCarte, CarteEvenement.tsx) : l'image de
 * l'événement en haut, sinon l'aplat violet de la rubrique ; le statut et la
 * catégorie dessus ; la date en tuile ; le titre, le lieu et l'heure ; qui y
 * va, « Inviter » et l'inscription. Ce qui diffère d'une soirée :
 *
 *  - la catégorie (Expo, Concert…) à la place du style de musique ;
 *  - le prix à la place de « + Suivre » : la ville n'est pas un compte ;
 *  - une exposition ouverte affiche sa date de fin (reperesDate).
 *
 * L'organisateur, la description et les places vivent dans la fiche.
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';

import { api, ErreurApi, type EvenementCulture } from '../api';
import { LIBELLES_CULTURE } from '../catalogue';
import { libelleBoutonCulture, reperesDate, surPlusieursJours, type EtatInscriptionCulture } from '../culture';
import { dateFr, heure, majuscules, ts } from '../format';
import { libellePrix, statutsCarte } from '../regles';
import { useJeton } from '../session';
import { statuts as STATUTS } from '../theme';
import { useTheme } from '../useTheme';
import { dateTuile, GabaritCarte, LieuEtHeure, PastilleAVenir, PastilleMedia, PastilleStatut, RareteCarte } from './CarteEvenement';
import { BoutonAction, BoutonContour, Pastille, QuiYVa, useRubrique } from './Design';
import { LigneInscrits } from './Inscrits';
import { useToast } from './Toast';

/** « EXPO JUSQU'AU 3 DÉC », « CONCERT LE SAM 15 NOV À 20H30 » : sans séparateur. */
export function etiquetteCulture(ev: Pick<EvenementCulture, 'categorie' | 'date_heure' | 'date_fin'>): string {
  const categorie = majuscules(LIBELLES_CULTURE[ev.categorie] ?? ev.categorie);
  if (surPlusieursJours(ts(ev.date_heure), ts(ev.date_fin))) {
    return `${categorie} ${majuscules(`jusqu'au ${dateFr(ev.date_fin, 'j M')}`)}`;
  }
  return `${categorie} ${majuscules(dateFr(ev.date_heure, '\\l\\e D j M à H\\hi'))}`;
}

/** L'inscription, partagée par la carte et la fiche. */
export function useInscriptionCulture(ev: { id: number; deja_inscrit: boolean }) {
  const jeton = useJeton();
  const toast = useToast();
  const [etat, setEtat] = useState<EtatInscriptionCulture>(ev.deja_inscrit ? 'inscrit' : 'libre');
  const [inscrits, setInscrits] = useState<number | null>(null);
  // Le serveur a le dernier mot : une désinscription faite ailleurs (onglet
  // Pass) doit rendre le bouton « S'inscrire » au prochain chargement.
  const [inscritVu, setInscritVu] = useState(ev.deja_inscrit);
  if (ev.deja_inscrit !== inscritVu) {
    setInscritVu(ev.deja_inscrit);
    setEtat(ev.deja_inscrit ? 'inscrit' : 'libre');
    setInscrits(null);
  }
  // Refonte : les confettis ne partent qu'après une inscription réussie.
  const [fete, setFete] = useState(0);

  async function inscrire() {
    setEtat('attente');
    try {
      const rep = await api.cultureInscription(jeton, ev.id);
      setInscrits(rep.inscrits);
      setEtat('inscrit');
      setFete((n) => n + 1);
      toast('Tu es inscrit ! Invite tes potes.', 'success');
    } catch (e) {
      setEtat('libre');
      toast(e instanceof ErreurApi ? e.message : 'Erreur réseau', 'error');
    }
  }

  async function annuler() {
    setEtat('attente');
    try {
      const rep = await api.cultureInscription(jeton, ev.id, true);
      setInscrits(rep.inscrits);
      setEtat('libre');
      toast('Inscription annulée');
    } catch (e) {
      setEtat('inscrit');
      toast(e instanceof ErreurApi ? e.message : 'Erreur réseau', 'error');
    }
  }

  return { etat, inscrits, inscrire, annuler, fete };
}

export const CarteCulture = React.memo(function CarteCulture({ ev, onInviter }: { ev: EvenementCulture; onInviter: (ev: EvenementCulture) => void }) {
  const { c } = useTheme();
  const violet = useRubrique('culture');
  const { etat, inscrits, inscrire, fete } = useInscriptionCulture(ev);
  const places = inscrits === null ? ev.places : { ...ev.places, inscrits };
  const inscrit = etat === 'inscrit';
  const amis = ev.amis.nb > 0 && ev.amis.prenoms.length > 0;
  const ouvrir = () => router.push({ pathname: '/culture/[id]', params: { id: String(ev.id) } });

  const [instant] = useState(() => Date.now() / 1000);
  const statuts = statutsCarte({ flash: false, enCours: ev.en_cours, sponsorise: ev.mis_en_avant });
  const reperes = reperesDate(ts(ev.date_heure), ts(ev.date_fin), instant);
  const date = reperes.tuile === 'fin' && ev.date_fin
    ? { ...dateTuile(ev.date_fin), haut: 'au', lecture: `Jusqu'au ${dateFr(ev.date_fin, 'l j F')}` }
    : dateTuile(ev.date_heure);
  const detail = reperes.detail === 'heure' ? heure(ev.date_heure)
    : reperes.detail === 'fin' ? `jusqu'au ${dateFr(ev.date_fin, 'j M')}` : null;

  return (
    <GabaritCarte
      titre={ev.titre}
      onPress={ouvrir}
      halo={statuts[0] ? STATUTS[statuts[0]].couleur : null}
      photo={ev.couverture ?? null}
      teinte={violet.accent}
      date={date}
      accentDate={violet.accent}
      gauche={statuts.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, flexShrink: 1 }}>
          {statuts.map((s) => <PastilleStatut key={s} statut={s} />)}
        </View>
      ) : <PastilleAVenir petite quoi="Événement" />}
      droite={<PastilleMedia libelle={LIBELLES_CULTURE[ev.categorie] ?? ev.categorie} />}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -4 }}>
        <LieuEtHeure lieu={ev.lieu} detail={detail} />
        <Pastille petite libelle={libellePrix(ev.prix)} fond={violet.doux} encre={violet.texteDoux} />
      </View>

      {/* Un ancien serveur, sans aperçu des inscrits, garde « Léa y va ». */}
      {!ev.inscrits_apercu && amis ? <QuiYVa prenoms={ev.amis.prenoms} nb={ev.amis.nb} fond={c.blanc} /> : null}

      <RareteCarte places={places} amis={amis} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {ev.inscrits_apercu ? (
            <LigneInscrits compacte apercu={ev.inscrits_apercu} total={places.inscrits} moi={ev.deja_inscrit} evenementId={ev.id} source="culture" titre={ev.titre} fond={c.blanc} />
          ) : null}
        </View>
        <BoutonContour iconeSeule libelle="Inviter" icone="ajout-personne" onPress={() => onInviter(ev)} />
        <BoutonAction
          fin
          libelle={libelleBoutonCulture(etat === 'attente' ? 'libre' : etat, places.complet)}
          accent={violet.accent}
          fait={inscrit}
          desactive={inscrit || places.complet}
          chargement={etat === 'attente'}
          onPress={inscrire}
          confettis={fete}
        />
      </View>
    </GabaritCarte>
  );
});
