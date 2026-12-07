/**
 * La carte d'un événement de l'espace Culture.
 *
 * Même gabarit que la carte des soirées (CarteEvenement) — pastilles de
 * statut, surtitre, titre, amis qui y vont, « Inviter » et l'inscription —
 * pour qu'on la lise sans réapprendre. Ce qui change dit ce qui diffère :
 *
 *  - l'organisateur (la ville, un musée) à la place de l'établissement, avec
 *    l'icône du musée ; pas de note ni de « + Suivre » ;
 *  - une exposition en cours s'annonce « JUSQU'AU 3 DÉC » plutôt que par son
 *    jour d'ouverture, passé depuis longtemps ;
 *  - l'entrée libre (quota 0) n'a pas de jauge : « 412 inscrits » n'y serait
 *    rapporté à rien ;
 *  - « À la une » quand la ville le met en avant.
 *
 * Retour du 4 décembre 2026 : plus de point, de pictogramme ni de carré de
 * couleur (« Expo jusqu'au 26 déc » se lit d'un trait) ; l'organisateur est
 * présenté comme un compte, avec sa pastille ronde ; toute la carte ouvre la
 * fiche ; les inscrits apparaissent en photos.
 */

import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';

import { api, ErreurApi, type EvenementCulture } from '../api';
import { LIBELLES_CULTURE } from '../catalogue';
import { libelleBoutonCulture, libellePlaces, surPlusieursJours, type EtatInscriptionCulture } from '../culture';
import { dateFr, majuscules, ts } from '../format';
import { libellePrix } from '../regles';
import { useJeton } from '../session';
import { fixe, fs, lh, sans } from '../theme';
import { useTheme } from '../useTheme';
import { PastilleAVenir, PastilleEnCours, STYLE_CARTE, TITRE } from './CarteEvenement';
import { BoutonAction, BoutonContour, CarteRefonte, Pastille, QuiYVa, teinteAvatar, useRubrique } from './Design';
import { Avatar } from './Elements';
import { LigneInscrits } from './Inscrits';
import { T } from './Texte';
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

/**
 * Refonte 2026-11 : la 1ʳᵉ carte de la liste est violette (`accent`), les
 * suivantes blanches. Dans l'ordre : pastilles de statut et « À la une »,
 * le prix à droite ; le surtitre et le titre ; l'organisateur en gras ; le
 * lieu et ses places sur une ligne ; la description ; « qui y va » ;
 * « Inviter » et « S'inscrire ». La jauge reste dans la fiche.
 */
export const CarteCulture = React.memo(function CarteCulture({ ev, onInviter, accent = false }: { ev: EvenementCulture; onInviter: (ev: EvenementCulture) => void; accent?: boolean }) {
  const { c } = useTheme();
  const violet = useRubrique('culture');
  const { etat, inscrits, inscrire, fete } = useInscriptionCulture(ev);
  const places = inscrits === null ? ev.places : { ...ev.places, inscrits };
  const inscrit = etat === 'inscrit';
  const ouvrir = () => router.push({ pathname: '/culture/[id]', params: { id: String(ev.id) } });

  const encre = accent ? fixe.blanc : c.noir;
  const secondaire = accent ? violet.surAccent2 : c.gris;
  const voile = fixe.voileAccent;

  return (
    <CarteRefonte accent={accent ? violet.accent : undefined} style={{ padding: 0 }}>
      {/* Toute la carte ouvre la fiche ; les boutons gardent leur action. */}
      <Pressable onPress={ouvrir} accessibilityRole="link" accessibilityLabel={ev.titre} accessibilityHint="Ouvre la fiche de l'événement" style={STYLE_CARTE}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, flexWrap: 'wrap' }}>
          {ev.en_cours ? <PastilleEnCours petite quoi="Événement" surAccent={accent} /> : <PastilleAVenir petite quoi="Événement" surAccent={accent} />}
          {ev.mis_en_avant ? <Pastille petite libelle="À la une" icone="etoile-fine" fond={accent ? voile : violet.doux} encre={accent ? fixe.blanc : violet.texteDoux} /> : null}
        </View>
        <Pastille petite libelle={libellePrix(ev.prix)} fond={accent ? fixe.blanc : c.noir} encre={accent ? fixe.basalte : c.surEncre} />
      </View>

      {/* Le surtitre et le titre, en texte seul. */}
      <View style={{ gap: 1, marginTop: 2 }}>
        <Text numberOfLines={1} style={{ fontFamily: sans(600), fontSize: fs[1], letterSpacing: 0.06 * fs[1], textTransform: 'uppercase', color: secondaire }}>{etiquetteCulture(ev)}</Text>
        <Text numberOfLines={2} style={{ fontFamily: sans(700), fontSize: TITRE, lineHeight: TITRE * 1.2, letterSpacing: -0.02 * TITRE, color: encre }}>{ev.titre}</Text>
      </View>

      {/* Le compte associé : l'organisateur, avec sa pastille ronde. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Avatar prenom={ev.organisateur} taille={26} fond={teinteAvatar(ev.organisateur)} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T numberOfLines={1} taille={fs[3]} poids={600} couleur={encre}>{ev.organisateur}</T>
          <T numberOfLines={1} taille={fs[3]} couleur={secondaire}>{ev.lieu}, {libellePlaces(places)}</T>
        </View>
      </View>

      {ev.description ? (
        <T taille={fs[3]} couleur={secondaire} interligne={lh.snug} numberOfLines={2}>
          {Array.from(ev.description).length > 100 ? Array.from(ev.description).slice(0, 100).join('') + '…' : ev.description}
        </T>
      ) : null}

      {ev.inscrits_apercu ? (
        <LigneInscrits apercu={ev.inscrits_apercu} total={places.inscrits} evenementId={ev.id} source="culture" titre={ev.titre}
          fond={accent ? violet.accent : c.blanc} encre={accent ? fixe.blanc : undefined} />
      ) : (
        <QuiYVa prenoms={ev.amis.prenoms} nb={ev.amis.nb} surAccent={accent} fond={accent ? violet.accent : c.blanc} />
      )}

      {/* Les actions se rangent à droite, à la taille de leur libellé. */}
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 2 }}>
        <BoutonContour iconeSeule libelle="Inviter" icone="ajout-personne" onPress={() => onInviter(ev)} surAccent={accent} />
        <BoutonAction
          fin
          style={{ minWidth: 124 }}
          libelle={libelleBoutonCulture(etat === 'attente' ? 'libre' : etat, places.complet)}
          accent={violet.accent}
          surAccent={accent}
          fait={inscrit}
          desactive={inscrit || places.complet}
          chargement={etat === 'attente'}
          onPress={inscrire}
          confettis={fete}
        />
      </View>
      </Pressable>
    </CarteRefonte>
  );
});
