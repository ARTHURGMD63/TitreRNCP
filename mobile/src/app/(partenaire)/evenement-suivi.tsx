/**
 * Suivi d'un événement — api/v1/partenaire_evenement_suivi.php.
 *
 * Tout ce qu'un établissement veut savoir d'une soirée, du plus important au
 * plus fin : le remplissage, la présence, la montée en charge des
 * inscriptions, qui vient, la mise en avant (et ses notifications) et ce que
 * l'événement coûte. Aucun chiffre estimé : ils viennent des inscriptions.
 */

import React, { useCallback, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { api, ErreurApi, type SuiviEvenementPartenaire } from '../../api';
import { Apparition, Compteur } from '../../composants/Animations';
import { Bouton } from '../../composants/Bouton';
import { CarteRefonte, Pastille, useRubrique } from '../../composants/Design';
import { ChronoMiseEnAvant } from '../../composants/ChronoMiseEnAvant';
import { Chargement, Contenu, EnTete, Ecran, Erreur } from '../../composants/Ecran';
import { BoutonRetour, Jauge } from '../../composants/Elements';
import { Mono, T, TitreEcran, TitreSection } from '../../composants/Texte';
import { dateFr } from '../../format';
import { afficherTelephone, lienAppel } from '../../telephone';
import { heureEntree } from '../../regles';
import { Icone } from '../../composants/Icone';
import { libelleVoirPlus, PAS_LISTE, plafondSuivant, tranche } from '../../reglesPro';
import { useJeton } from '../../session';
import { fixe, fs, halo, rayon, sans } from '../../theme';
import { useTheme } from '../../useTheme';

const STATUTS = { passe: 'Passé', complet: 'Complet', actif: 'À venir', annule: 'Annulé' } as const;

/** Histogramme minimal des inscriptions par jour : une barre par jour. */
function Courbe({ points, couleur, piste }: { points: SuiviEvenementPartenaire['courbe']; couleur: string; piste: string }) {
  const max = Math.max(1, ...points.map((p) => p.inscriptions));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 90 }}>
      {points.map((p) => (
        <View key={p.jour} accessibilityLabel={`${dateFr(p.jour, 'j M')} : ${p.inscriptions} inscription${p.inscriptions > 1 ? 's' : ''}`}
          style={{ flex: 1, minWidth: 3, height: Math.max(4, (p.inscriptions / max) * 90), borderRadius: 3, backgroundColor: p.inscriptions > 0 ? couleur : piste }} />
      ))}
    </View>
  );
}

export default function SuiviEvenement() {
  const { c } = useTheme();
  const bleu = useRubrique('bleu');
  const jeton = useJeton();
  const { id } = useLocalSearchParams<{ id?: string }>();

  const [suivi, setSuivi] = useState<SuiviEvenementPartenaire | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [rafraichit, setRafraichit] = useState(false);
  // La liste des inscrits : 50 lignes, puis « Voir plus » ; remise à 50 pour
  // un autre événement (l'écran reste monté d'une ouverture à l'autre).
  const [plafond, setPlafond] = useState(PAS_LISTE);
  const [idVu, setIdVu] = useState(id);
  if (id !== idVu) {
    setIdVu(id);
    setPlafond(PAS_LISTE);
  }

  const charger = useCallback(async () => {
    try {
      setErreur(null);
      setSuivi(await api.partenaireSuiviEvenement(jeton, Number(id)));
    } catch (e) {
      setErreur(e instanceof ErreurApi ? e.message : 'Chargement impossible.');
    } finally {
      setRafraichit(false);
    }
  }, [jeton, id]);

  useFocusEffect(useCallback(() => { void charger(); }, [charger]));

  if (!suivi) {
    return <Ecran>{erreur ? <Erreur message={erreur} onReessayer={charger} /> : <Chargement />}</Ecran>;
  }

  const { evenement: ev, chiffres: ch, courbe, ecoles, mise_en_avant: mea, cout } = suivi;
  // Aucun montant affiché dans l'application (stores, constat MOB-05) : on
  // compte ce qui sort de la formule — le supplément, la mise en avant payante.
  const enPlus = (cout.supplement > 0 ? 1 : 0) + (cout.sponsoring > 0 ? 1 : 0);
  // Annulée : ni scan ni modification, le serveur les refuserait (409).
  const aVenir = ev.statut !== 'passe' && ev.statut !== 'annule';

  return (
    <Ecran rafraichit={rafraichit} onRafraichir={() => { setRafraichit(true); void charger(); }}>
      <EnTete style={{ paddingBottom: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <BoutonRetour vers="/(partenaire)/evenements" libelle="Retour à mes événements" />
        </View>
        <Mono style={{ marginBottom: 8 }}>{dateFr(ev.date_heure, 'l j F à H\\hi')}{ev.lieu ? `, ${ev.lieu}` : ''}</Mono>
        <TitreEcran avant="Suivi de" surligne={`${ev.titre}.`} style={{ marginBottom: 12 }} />
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
          <Pastille libelle={STATUTS[ev.statut]} fond={ev.statut === 'actif' ? c.succesClair : c.surface2} encre={ev.statut === 'actif' ? c.succes : c.gris} />
          {ev.is_flash ? <Pastille libelle="Flash" icone="eclair" fond={bleu.doux} encre={bleu.texteDoux} /> : null}
          {ev.is_gratuit ? <Pastille libelle="Gratuit" fond={c.noir} encre={c.surEncre} /> : null}
        </View>
      </EnTete>

      <Contenu style={{ paddingTop: 0 }}>
        {/* L'essentiel : trois compteurs, en carte bleue comme le tableau de bord. */}
        <Apparition index={1}>
          <View style={[{ backgroundColor: bleu.accent, borderRadius: rayon.carte, padding: 14, gap: 14, marginBottom: 16 }, halo(bleu.accent)]}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                { l: 'Inscrits', v: ch.inscrits, format: (n: number) => String(Math.round(n)) },
                { l: 'Présents', v: ch.presents, format: (n: number) => String(Math.round(n)) },
                { l: 'Annulés', v: ch.annules, format: (n: number) => String(Math.round(n)) },
              ].map((s, i) => (
                <View key={s.l} style={{ flex: 1, borderRadius: rayon.bouton, padding: 12, backgroundColor: 'rgba(255,255,255,0.16)', gap: 2 }}>
                  <Compteur valeur={s.v} format={s.format} delai={i * 120}
                    style={{ fontFamily: sans(700), fontSize: 20, color: fixe.blanc, fontVariant: ['tabular-nums'] }} />
                  <T taille={fs[4]} couleur={bleu.surAccent2}>{s.l}</T>
                </View>
              ))}
            </View>
            {aVenir ? (
              <Bouton libelle="Scanner un pass" icone="qr" variante="contour" plein
                onPress={() => router.push({ pathname: '/scan', params: { evenementId: String(ev.id) } })} />
            ) : null}
          </View>
        </Apparition>

        <Apparition index={2}>
          <CarteRefonte>
            <TitreSection>Remplissage et présence</TitreSection>
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T taille={fs[4]} poids={700}>{ch.inscrits}{ch.quota > 0 ? ` / ${ch.quota}` : ''} places</T>
                <T taille={fs[4]} couleur={c.gris}>
                  {ch.taux_remplissage !== null ? `${ch.taux_remplissage} % rempli` : 'Entrée libre'}
                  {ch.places_restantes !== null ? `, ${ch.places_restantes} restantes` : ''}
                </T>
              </View>
              <Jauge pourcentage={ch.taux_remplissage ?? 0} piste={c.surface2} remplissage={bleu.accent} hauteur={8} />
            </View>
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T taille={fs[4]} poids={700}>{ch.presents} présents</T>
                <T taille={fs[4]} couleur={c.gris}>
                  {ch.taux_presence !== null ? `${ch.taux_presence} % des inscrits` : 'Aucun inscrit'}
                </T>
              </View>
              <Jauge pourcentage={ch.taux_presence ?? 0} piste={c.surface2} remplissage={c.succes} hauteur={8} />
            </View>
          </CarteRefonte>
        </Apparition>

        <Apparition index={3}>
          <CarteRefonte>
            <View>
              <Mono>Depuis la publication le {dateFr(ev.publie_le, 'j M')}</Mono>
              <TitreSection style={{ marginTop: 4 }}>Inscriptions par jour</TitreSection>
            </View>
            {courbe.length ? (
              <>
                <Courbe points={courbe} couleur={bleu.accent} piste={c.surface2} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T taille={fs[4]} couleur={c.gris}>{dateFr(courbe[0].jour, 'j M')}</T>
                  <T taille={fs[4]} couleur={c.gris}>{dateFr(courbe[courbe.length - 1].jour, 'j M')}</T>
                </View>
              </>
            ) : (
              <T taille={fs[4]} couleur={c.gris}>Aucune inscription pour l&apos;instant.</T>
            )}
          </CarteRefonte>
        </Apparition>

        {ecoles.length ? (
          <Apparition index={4}>
            <CarteRefonte>
              <TitreSection>Qui vient ?</TitreSection>
              {ecoles.map((e) => (
                <View key={e.nom}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <T taille={fs[4]} poids={600}>{e.nom}</T>
                    <T taille={fs[4]} couleur={c.gris}>{e.nombre}, {e.pourcentage} %</T>
                  </View>
                  <Jauge pourcentage={e.pourcentage} piste={c.surface2} remplissage={bleu.accent} hauteur={8} />
                </View>
              ))}
            </CarteRefonte>
          </Apparition>
        ) : null}

        <Apparition index={5}>
          <CarteRefonte>
            <TitreSection>Liste des inscrits ({suivi.participants.length})</TitreSection>
            {suivi.participants.length ? tranche(suivi.participants, plafond).visibles.map((p) => (
              <View key={p.id} style={{ gap: 2, paddingVertical: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <T taille={fs[4]} poids={700} style={{ flexShrink: 1 }}>{p.prenom} {p.nom}</T>
                  {p.present ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Icone nom="valide" taille={15} couleur={c.succes} />
                      <T taille={fs[4]} poids={600} couleur={c.succes}>{heureEntree(p.checkin_le) ?? 'Présent'}</T>
                    </View>
                  ) : null}
                </View>
                {p.ecole || p.promo ? <T taille={fs[4]} couleur={c.gris}>{[p.ecole, p.promo].filter(Boolean).join(', ')}</T> : null}
                {p.telephone ? (
                  <Text
                    onPress={() => { void Linking.openURL(lienAppel(p.telephone as string)); }}
                    accessibilityRole="link"
                    accessibilityLabel={`Appeler ${p.prenom} ${p.nom}`}
                    style={{ fontFamily: sans(600), fontSize: fs[4], color: c.grisFonce, textDecorationLine: 'underline', alignSelf: 'flex-start' }}
                  >
                    {afficherTelephone(p.telephone)}
                  </Text>
                ) : null}
              </View>
            )) : <T taille={fs[4]} couleur={c.gris}>Personne n&apos;est encore inscrit.</T>}
            {suivi.participants.length > plafond ? (
              <Bouton libelle={libelleVoirPlus(suivi.participants.length - plafond)} variante="contour" plein
                onPress={() => setPlafond((p) => plafondSuivant(p, suivi.participants.length))} style={{ marginTop: 8 }} />
            ) : null}
            {suivi.participants.length && suivi.telephones_jusqu_au ? (
              <T taille={fs[3]} couleur={c.gris} style={{ marginTop: 8 }}>
                {`Les numéros servent uniquement à joindre un inscrit au sujet de cet événement. Ils restent visibles jusqu’au ${dateFr(suivi.telephones_jusqu_au, 'j M Y')}.`}
              </T>
            ) : null}
          </CarteRefonte>
        </Apparition>

        {mea.active ? (
          <Apparition index={6}>
            <CarteRefonte>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <TitreSection>Mise en avant</TitreSection>
                <Pastille libelle={mea.en_cours ? 'En cours' : 'Terminée'} fond={mea.en_cours ? c.succesClair : c.surface2} encre={mea.en_cours ? c.succes : c.gris} />
              </View>
              <T taille={fs[4]} poids={700}>{mea.libelle}{mea.offerte ? ', offerte' : ''}</T>
              <ChronoMiseEnAvant
                debut={mea.debut}
                jusquau={mea.jusqu_au}
                restantS={mea.restant_s}
                dureeS={mea.duree_s}
                enCours={mea.en_cours}
                couleur={c.gris}
                piste={c.surface2}
                remplissage={c.succes}
              />
              {mea.notifications_incluses > 0 ? (
                <View style={{ gap: 4, marginTop: 4 }}>
                  <T taille={fs[4]} poids={700}>Notifications ({mea.notifications.length} / {mea.notifications_incluses})</T>
                  {mea.notifications.length === 0 ? (
                    <T taille={fs[4]} couleur={c.gris}>Aucune programmée. Elles sont comprises : programme-les depuis « Modifier ».</T>
                  ) : mea.notifications.map((n) => (
                    <T key={n.envoyer_le} taille={fs[4]} couleur={c.gris}>
                      {n.envoyee ? 'Envoyée' : 'Programmée'}, {dateFr(n.envoyer_le, 'l j F à H\\hi')}
                    </T>
                  ))}
                </View>
              ) : null}
            </CarteRefonte>
          </Apparition>
        ) : null}

        <Apparition index={6}>
          <CarteRefonte>
            <TitreSection>Ce que cet événement utilise</TitreSection>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <T taille={fs[4]}>Événement</T>
              <T taille={fs[4]} poids={600}>{cout.supplement > 0 ? 'En supplément' : 'Compris dans ta formule'}</T>
            </View>
            {mea.active ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <T taille={fs[4]}>Mise en avant</T>
                <T taille={fs[4]} poids={600}>{cout.sponsoring > 0 ? 'En supplément' : 'Offerte'}</T>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: c.grisClair, paddingTop: 8 }}>
              <T taille={fs[4]} poids={700}>En plus de ta formule</T>
              <Text style={{ fontFamily: sans(700), fontSize: fs[4], color: enPlus > 0 ? c.danger : c.succes }}>
                {enPlus > 0 ? String(enPlus) : 'Rien'}
              </Text>
            </View>
          </CarteRefonte>
        </Apparition>

        <Bouton libelle="Modifier l'événement" icone="crayon" variante="contour" plein
          onPress={() => router.push({ pathname: '/evenement-form', params: { id: String(ev.id) } })} />
      </Contenu>
    </Ecran>
  );
}
