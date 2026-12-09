/**
 * Pass — wallet.php.
 *
 * Refonte 2026-11 : « Ton pass, [en poche.] », puis dans l'ordre :
 *  - le carrousel des pass : carte bleue, « Pass étudiant · 1/1 », le nom,
 *    « Actif », la croix d'annulation ; au centre le QR, toujours sur fond
 *    blanc, révélé d'un appui comme avant (une ligne de scan le balaie alors
 *    une fois) ; en bas l'événement, la date, le compte à rebours et la
 *    réduction ;
 *  - « N pass actif », puis la liste des passes et leur économie ;
 *  - depuis le 2026-11-16, tout ce à quoi l'étudiant est inscrit : les
 *    soirées gardent la carte pleine couleur et son grand QR ; Culture, clubs
 *    de sport et parties ont un billet clair à part (CarteActivite) : date,
 *    lieu, compte à rebours, « Voir la fiche », et un QR derrière un bouton
 *    pour un club (rien à scanner pour Culture et les parties) ; trois lignes,
 *    chacune son carrousel : Événements, Sport (clubs et parties), Culture ;
 *  - les pass actifs regroupés par jour (2026-11-19), le plus proche ouvert ;
 *  - les squads prévus, puis le lien vers l'historique (écran à part, rangé
 *    par mois, aussi ouvert depuis Moi).
 *
 * « Tes économies » n'est plus ici depuis le 2026-11-19 : l'onglet Moi les
 * montre déjà. Sous chaque QR, « Télécharger le billet » crée un PDF aux
 * couleurs d'Outsee avec le titulaire, l'événement et le QR (billetPdf.ts).
 *
 * « Luminosité au max » et « Ajouter à Apple Wallet » ne sont pas affichés :
 * l'application ne sait ni régler la luminosité ni générer de pass Wallet.
 */

import React, { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { api, type Pass, type ReponseWallet } from '../../api';
import { Apparition, PressableAnime } from '../../composants/Animations';
import { Bouton } from '../../composants/Bouton';
import { EnTeteApp } from '../../composants/Design';
import { Chargement, Contenu, EnTete, Ecran, Erreur } from '../../composants/Ecran';
import { Icone, type NomIcone } from '../../composants/Icone';
import { T, TitreEcran, TitreSection } from '../../composants/Texte';
import { useToast } from '../../composants/Toast';
import { court, dateFr, murDeParis } from '../../format';
import { parJour, type Groupe } from '../../regroupement';
import { economiePass } from '../../composants/LignesPass';
import { useJeton, useSession } from '../../session';
import { fs, gutter, lh, rayon } from '../../theme';
import { useTheme } from '../../useTheme';
import { CarteActivite, CartePass, CarteSquadAgenda, clePass, genreDe, GENRES, ouvrirFiche, useMinute } from '../../composants/CartesPass';

/**
 * « 1 pass actif » et la pastille « Agenda ». La pastille a l'air d'un
 * bouton (flèche) : elle en est un, vers l'onglet qui remplit la liste.
 */
function EnTeteListe({ titre, droite, vers, style }: { titre: string; droite: string; vers: '/(tabs)' | '/(tabs)/squads'; style?: object }) {
  const { c } = useTheme();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }, style]}>
      <TitreSection>{titre}</TitreSection>
      <Pressable
        onPress={() => router.navigate(vers)}
        accessibilityRole="link"
        accessibilityLabel={`Ouvrir ${droite}`}
        hitSlop={2}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: rayon.bouton, backgroundColor: c.blanc }}
      >
        <T taille={fs[4]} poids={500}>{droite}</T>
        <Icone nom="fleche-b" taille={16} couleur={c.noir} />
      </Pressable>
    </View>
  );
}

/**
 * Les pass d'un même jour, dans un seul bloc : « Demain · 2 pass ». Le jour
 * le plus proche est ouvert ; les autres se déplient d'un appui, pour que
 * plusieurs pass ne fassent pas un écran interminable.
 */
function GroupeJour({ groupe, ouvert, onBascule, couleurType }: {
  groupe: Groupe<Pass>; ouvert: boolean; onBascule: () => void; couleurType: (p: Pass) => string;
}) {
  const { c } = useTheme();
  const n = groupe.elements.length;
  return (
    <View style={{ backgroundColor: c.blanc, borderRadius: rayon.tuile, overflow: 'hidden' }}>
      <Pressable
        onPress={onBascule}
        accessibilityRole="button"
        accessibilityState={{ expanded: ouvert }}
        accessibilityLabel={`${groupe.libelle}, ${n} pass`}
        style={{ minHeight: 48, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}
      >
        <T taille={fs[4]} poids={700} style={{ flex: 1 }}>{groupe.libelle}</T>
        <T taille={fs[3]} couleur={c.gris}>{n} pass</T>
        <View style={{ transform: [{ rotate: ouvert ? '180deg' : '0deg' }] }}>
          <Icone nom="chevron-b" taille={18} couleur={c.gris} />
        </View>
      </Pressable>
      {ouvert ? groupe.elements.map((p) => (
        <PressableAnime key={clePass(p)} onPress={() => ouvrirFiche(p)} accessibilityRole="button" accessibilityLabel={`${p.titre}, voir la fiche`}
          style={{ paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: c.grisClair }}>
          <View style={{ flex: 1 }}>
            <T taille={fs[4]} poids={700} numberOfLines={1}>{p.etablissement}</T>
            <T taille={fs[3]} couleur={c.gris} numberOfLines={1} style={{ marginTop: 2 }}>{`${dateFr(p.date_heure, 'H\\hi')}  ${p.titre}`}</T>
          </View>
          <T taille={fs[4]} poids={700} couleur={c.succes}>{economiePass(p)}</T>
        </PressableAnime>
      )) : null}
    </View>
  );
}

export default function Wallet() {
  const { c } = useTheme();
  const jeton = useJeton();
  const { profil } = useSession();
  const largeurEcran = Math.min(useWindowDimensions().width, 440);
  // Une carte de pass occupe toute la largeur utile ; la suivante, s'il y en
  // a, se devine au bord en faisant défiler.
  const largeurCarte = largeurEcran - gutter * 2;

  const [donnees, setDonnees] = useState<ReponseWallet | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [rafraichit, setRafraichit] = useState(false);
  // Les jours dépliés ou repliés à la main ; sinon, seul le premier est ouvert.
  const [ouverts, setOuverts] = useState<Record<string, boolean>>({});
  const maintenant = useMinute();

  const toast = useToast();
  // Des pass déjà affichés restent à l'écran si un rechargement échoue : le QR
  // doit rester présentable à l'entrée, même quand le serveur flanche.
  const dejaCharge = useRef(false);

  const charger = useCallback(async () => {
    try {
      setErreur(null);
      setDonnees(await api.wallet(jeton));
      dejaCharge.current = true;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Chargement impossible.';
      if (dejaCharge.current) toast(`Mise à jour impossible : ${message}`, 'error');
      else setErreur(message);
    } finally {
      setRafraichit(false);
    }
  }, [jeton, toast]);

  useFocusEffect(useCallback(() => { void charger(); }, [charger]));

  const passes = donnees?.pass_actifs ?? [];
  // « Aujourd'hui », « Demain » : des jours de Paris, comme les dates des pass.
  const jours = parJour(passes, murDeParis(maintenant));
  const squads = donnees?.squads ?? [];
  const toutesSections: { cle: 'soiree' | 'sport' | 'culture'; titre: string; icone: NomIcone; couleur: string; passes: Pass[] }[] = [
    { cle: 'soiree', titre: 'Événements', icone: 'ticket', couleur: GENRES.soiree.couleur, passes: passes.filter((p) => genreDe(p) === 'soiree') },
    { cle: 'sport', titre: 'Sport', icone: 'trophee', couleur: GENRES.sport.couleur, passes: passes.filter((p) => genreDe(p) === 'sport' || genreDe(p) === 'partie') },
    { cle: 'culture', titre: 'Culture', icone: 'musee', couleur: GENRES.culture.couleur, passes: passes.filter((p) => genreDe(p) === 'culture') },
  ];
  const sections = toutesSections.filter((s) => s.passes.length > 0);
  const nomTitulaire = profil ? court(profil.prenom, profil.nom) : '';
  const couleurType = (p: Pass) => {
    const g = genreDe(p);
    if (g !== 'soiree') return GENRES[g].couleur;
    const t = p.etab_type;
    return t === 'resto' ? '#F0508A' : t === 'bar' ? '#FF8A3D' : t === 'boite' ? '#8B5CF6' : t === 'afterwork' ? '#FFB020' : '#1D55F0';
  };

  return (
    <Ecran rafraichit={rafraichit} onRafraichir={() => { setRafraichit(true); void charger(); }}>
      <EnTete style={{ paddingBottom: 4 }}>
        <Apparition index={0}>
          <EnTeteApp onNotifications={() => router.navigate('/notifications')} />
        </Apparition>
        <Apparition index={1}>
          <TitreEcran avant="Ton pass," surligne="en poche." style={{ marginBottom: 16 }} />
        </Apparition>
      </EnTete>

      <Contenu>
        {erreur ? <Erreur message={erreur} onReessayer={() => charger()} /> : donnees === null ? <Chargement /> : (
          <>
            <Apparition index={2}>
              {passes.length ? (
                // Trois lignes, chacune son carrousel : les événements, le
                // sport (clubs et parties) et la culture. Une ligne sans pass
                // n'est pas affichée.
                sections.map((s) => (
                  <View key={s.cle} style={{ marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                      <TitreSection>{s.titre}</TitreSection>
                      <T taille={fs[4]} couleur={c.gris}>{s.passes.length}</T>
                    </View>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      snapToInterval={largeurCarte + 12}
                      decelerationRate="fast"
                      style={{ flexGrow: 0, marginHorizontal: -gutter, overflow: 'visible' }}
                      contentContainerStyle={{ gap: 12, paddingHorizontal: gutter, paddingBottom: 8 }}
                    >
                      {s.passes.map((p, i) => s.cle === 'soiree' ? (
                        <CartePass key={clePass(p)} p={p} index={i} total={s.passes.length} largeur={largeurCarte} nomTitulaire={nomTitulaire} onAnnule={() => charger()} />
                      ) : (
                        <CarteActivite key={clePass(p)} p={p} index={i} total={s.passes.length} largeur={largeurCarte} onAnnule={() => charger()} />
                      ))}
                    </ScrollView>
                  </View>
                ))
              ) : (
                <View style={{ backgroundColor: c.blanc, borderRadius: rayon.carte, padding: 32, alignItems: 'center', marginBottom: 16 }}>
                  <View style={{ marginBottom: 16 }}><Icone nom="ticket" taille={48} couleur={c.gris} trait={1.5} /></View>
                  <T taille={19} poids={700} interligne={lh.tight} style={{ marginBottom: 6, textAlign: 'center', letterSpacing: -0.03 * 19 }}>Aucun pass actif</T>
                  <T taille={fs[4]} couleur={c.gris} style={{ marginBottom: 18, textAlign: 'center' }}>Inscris-toi à un événement pour obtenir ton pass.</T>
                  <Bouton libelle="Explorer les événements" onPress={() => router.navigate('/(tabs)')} style={{ alignSelf: 'center' }} />
                </View>
              )}
            </Apparition>

            {/* TODO design : « Ajouter à Apple Wallet » (bouton noir pleine
                largeur) attend une génération de pass Wallet, qui n'existe
                pas. « Luminosité au max » sous le QR attend un réglage de la
                luminosité (expo-brightness, non installé). */}

            {passes.length ? (
              <Apparition index={3} style={{ marginTop: 8 }}>
                <EnTeteListe titre={`${passes.length} pass actif${passes.length > 1 ? 's' : ''}`} droite="Agenda" vers="/(tabs)" />
                <View style={{ gap: 10, marginBottom: 16 }}>
                  {jours.map((g, i) => (
                    <GroupeJour key={g.cle} groupe={g} couleurType={couleurType}
                      ouvert={ouverts[g.cle] ?? i === 0}
                      onBascule={() => setOuverts((o) => ({ ...o, [g.cle]: !(o[g.cle] ?? i === 0) }))} />
                  ))}
                </View>
              </Apparition>
            ) : null}

            {squads.length ? (
              <Apparition index={4}>
                <EnTeteListe titre={squads.length > 1 ? `${squads.length} parties de sport prévues` : '1 partie de sport prévue'} droite="Sport" vers="/(tabs)/squads" />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={largeurCarte * 0.88 + 12} decelerationRate="fast"
                  style={{ flexGrow: 0, marginHorizontal: -gutter, marginBottom: 16 }} contentContainerStyle={{ gap: 12, paddingHorizontal: gutter }}>
                  {squads.map((sq) => <CarteSquadAgenda key={sq.id} sq={sq} largeur={largeurCarte * 0.88} onQuitte={() => charger()} />)}
                </ScrollView>
              </Apparition>
            ) : null}

            {donnees.historique.length ? (
              // L'historique a son écran, rangé par mois (aussi dans Moi) :
              // en entier ici, il allongeait l'onglet à chaque sortie.
              <Apparition index={5}>
                <PressableAnime onPress={() => router.push('/historique' as never)} accessibilityRole="button" testID="ouvrir-historique"
                  style={{ minHeight: 56, paddingHorizontal: 14, paddingVertical: 12, borderRadius: rayon.tuile, backgroundColor: c.blanc, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <View style={{ flex: 1 }}>
                    <T taille={fs[4]} poids={700}>Historique de mes sorties</T>
                    <T taille={fs[3]} couleur={c.gris} style={{ marginTop: 2 }}>Rangé par mois, avec les avis à laisser</T>
                  </View>
                  <Icone nom="chevron-d" taille={18} couleur={c.gris} />
                </PressableAnime>
              </Apparition>
            ) : null}
          </>
        )}
      </Contenu>
    </Ecran>
  );
}
