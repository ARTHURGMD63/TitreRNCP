/**
 * La fiche d'un établissement — ouverte depuis Réseau (partie
 * Établissements) et depuis « Organisé par » sur la fiche d'un événement.
 *
 * Essai du 8 décembre 2026 : un lieu ne s'ouvrait nulle part. Sa fiche dit
 * ce qu'on veut savoir avant d'y aller, adaptée au genre de lieu :
 *  - en haut, sa photo de couverture (sinon l'aplat de la rubrique), son
 *    type et son ambiance, sa note et ses abonnés ;
 *  - « + Suivre » et « Itinéraire » ;
 *  - ses photos, sa présentation, ses horaires et son adresse ;
 *  - pour un restaurant ou un bar, sa carte, page par page, en plein écran ;
 *  - pour un club sportif, ses disciplines ;
 *  - ses événements à venir, chacun ouvrant sa fiche.
 */

import React, { useCallback, useState } from 'react';
import { FlatList, Linking, Modal, Platform, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, type EvenementDuLieu, type FicheEtablissement, type PhotoLieu } from '../../api';
import { SPORTS } from '../../catalogue';
import { PressableAnime } from '../../composants/Animations';
import { BoutonSuivreLieu, PastilleEnCours } from '../../composants/CarteEvenement';
import { BoutonContour, Pastille, useRubrique } from '../../composants/Design';
import { Chargement, Ecran, Erreur } from '../../composants/Ecran';
import { BoutonRetour } from '../../composants/Elements';
import { Icone } from '../../composants/Icone';
import { Photo } from '../../composants/Photo';
import { Display, Mono, T } from '../../composants/Texte';
import { dateFr } from '../../format';
import { lienItineraire, libellePrix, lireIdEvenement } from '../../regles';
import { useJeton } from '../../session';
import { espace, fixe, fs, gutter, lh, rayon, sans } from '../../theme';
import { useTheme } from '../../useTheme';

/** Titre de section, en texte seul, comme sur la fiche d'un événement. */
function Section({ children }: { children: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Mono accessibilityRole="header">{children}</Mono>
    </View>
  );
}

/** Un bloc blanc arrondi, le gabarit des cartes de la fiche. */
function Bloc({ children }: { children: React.ReactNode }) {
  const { c } = useTheme();
  return <View style={{ backgroundColor: c.blanc, borderRadius: rayon.carte, padding: espace.carte, gap: 6 }}>{children}</View>;
}

/** Une rangée de vignettes qui défile à l'horizontale ; un toucher ouvre la visionneuse. */
function Vignettes({ photos, largeur, hauteur, libelle, onOuvrir }: {
  photos: PhotoLieu[];
  largeur: number;
  hauteur: number;
  libelle: (i: number) => string;
  onOuvrir: (i: number) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: gutter }} style={{ marginHorizontal: -gutter }}>
      {photos.map((p, i) => (
        <PressableAnime key={p.id} onPress={() => onOuvrir(i)} accessibilityRole="imagebutton" accessibilityLabel={libelle(i)}
          style={{ width: largeur, height: hauteur, borderRadius: rayon.md, overflow: 'hidden' }}>
          <Photo uri={p.mini} style={{ width: '100%', height: '100%' }} />
        </PressableAnime>
      ))}
    </ScrollView>
  );
}

/**
 * Les photos en plein écran, une par page, sur fond noir : on les fait
 * défiler du doigt, la carte d'un restaurant se lit page après page.
 */
function Visionneuse({ photos, depart, titre, onClose }: { photos: PhotoLieu[] | null; depart: number; titre: string; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const [page, setPage] = useState(depart);
  const [departVu, setDepartVu] = useState(depart);
  if (depart !== departVu) {
    setDepartVu(depart);
    setPage(depart);
  }

  return (
    <Modal visible={photos !== null} transparent={false} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: fixe.basalte }}>
        {photos ? (
          <FlatList
            data={photos}
            keyExtractor={(p) => String(p.id)}
            horizontal
            pagingEnabled
            initialScrollIndex={depart}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(ev) => setPage(Math.round(ev.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => (
              // iOS : un pincement agrandit la page (une carte se lit de près).
              <ScrollView style={{ width, height }} maximumZoomScale={4} minimumZoomScale={1} centerContent
                showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false}>
                <Photo uri={item.url} contentFit="contain" accessibilityLabel={item.legende ?? titre} style={{ width, height }} />
              </ScrollView>
            )}
          />
        ) : null}
        <View style={{ position: 'absolute', top: top + 12, left: gutter, right: gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: sans(600), fontSize: fs[4], color: fixe.craie }}>
            {photos && photos.length > 1 ? `${titre}, ${page + 1} / ${photos.length}` : titre}
          </Text>
          <PressableAnime onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer" hitSlop={1}
            style={{ width: 42, height: 42, borderRadius: rayon.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: fixe.voileAccent }}>
            <Icone nom="croix" taille={20} couleur={fixe.craie} />
          </PressableAnime>
        </View>
        <View style={{ height: bottom }} />
      </View>
    </Modal>
  );
}

/** Un événement à venir : date en tuile, titre, heure et inscrits. */
function LigneEvenement({ ev }: { ev: EvenementDuLieu }) {
  const { c } = useTheme();
  const bleu = useRubrique('bleu');
  const etat = ev.deja_inscrit ? 'Tu es inscrit' : ev.complet ? 'Complet' : `${ev.inscrits} inscrit${ev.inscrits > 1 ? 's' : ''}`;
  const prix = ev.gratuit ? 'Gratuit' : libellePrix(ev.prix);
  return (
    <PressableAnime
      onPress={() => router.push({ pathname: '/evenement/[id]', params: { id: String(ev.id) } })}
      accessibilityRole="link"
      accessibilityLabel={`${ev.titre}, ${dateFr(ev.date_heure, 'l j F à H\\hi')}, ${etat}, ${prix}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.blanc, borderRadius: rayon.carte, padding: 12 }}
    >
      <View style={{ width: 52, paddingVertical: 6, borderRadius: rayon.sm, backgroundColor: c.bg, alignItems: 'center' }}>
        <Text style={{ fontFamily: sans(700), fontSize: fs[1], color: bleu.accent, textTransform: 'uppercase' }}>{dateFr(ev.date_heure, 'D')}</Text>
        <Text style={{ fontFamily: sans(700), fontSize: fs[6], color: c.noir, lineHeight: fs[6] * 1.1 }}>{dateFr(ev.date_heure, 'j')}</Text>
        <Text style={{ fontFamily: sans(500), fontSize: fs[1], color: c.gris }}>{dateFr(ev.date_heure, 'M')}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        {ev.en_cours ? <PastilleEnCours petite quoi="Événement" /> : null}
        <T numberOfLines={2} taille={fs[4] + 1} poids={700} interligne={lh.snug}>{ev.titre}</T>
        <T numberOfLines={1} taille={fs[3]} couleur={c.gris}>{`${dateFr(ev.date_heure, 'H\\hi')}, ${prix}`}</T>
        <T numberOfLines={1} taille={fs[3]} poids={ev.deja_inscrit ? 600 : 400} couleur={ev.deja_inscrit ? bleu.texteDoux : c.grisFonce}>{etat}</T>
      </View>
      <Icone nom="chevron-d" taille={18} couleur={c.gris} />
    </PressableAnime>
  );
}

export default function FicheLieu() {
  const { c } = useTheme();
  const jeton = useJeton();
  const { top } = useSafeAreaInsets();
  const id = lireIdEvenement(useLocalSearchParams<{ id: string }>().id);
  const bleu = useRubrique('bleu');
  const sport = useRubrique('sport');

  const [fiche, setFiche] = useState<FicheEtablissement | null>(null);
  const [evenements, setEvenements] = useState<EvenementDuLieu[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [visionneuse, setVisionneuse] = useState<{ photos: PhotoLieu[]; depart: number; titre: string } | null>(null);

  const charger = useCallback(async () => {
    if (id === null) {
      setErreur('Établissement introuvable.');
      return;
    }
    try {
      setErreur(null);
      const r = await api.etablissement(jeton, id);
      setFiche(r.etablissement);
      setEvenements(r.evenements);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
    }
  }, [jeton, id]);

  useFocusEffect(useCallback(() => { void charger(); }, [charger]));

  if (!fiche) {
    return (
      <Ecran avecBarre={false}>
        <View style={{ paddingHorizontal: gutter, paddingTop: 16 }}><BoutonRetour /></View>
        {erreur ? <Erreur message={erreur} onReessayer={charger} /> : <Chargement />}
      </Ecran>
    );
  }

  const f = fiche;
  const couverture = f.photos[0]?.url ?? null;
  // Un club sportif est rouge Sport ; les autres lieux, bleu Outsee.
  const teinte = f.type === 'club' ? sport : bleu;
  const secondaire = couverture ? fixe.craie : teinte.surAccent2;
  const itineraire = lienItineraire(Platform.OS, f);
  const adresse = [f.adresse, f.ville].filter(Boolean).join(', ');
  const aCarte = ['resto', 'bar', 'afterwork'].includes(f.type);
  const resume = [
    f.note !== null ? `${f.note.toLocaleString('fr-FR')} sur 5 (${f.nb_avis} avis)` : null,
    `${f.abonnes} abonné${f.abonnes > 1 ? 's' : ''}`,
  ].filter(Boolean).join(', ');

  const arrondi = { borderBottomLeftRadius: rayon.xl, borderBottomRightRadius: rayon.xl, overflow: 'hidden' as const };
  const contenuHero = (
    <View style={{ paddingTop: 96 + top, paddingHorizontal: gutter, paddingBottom: 28, gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Pastille grande libelle={f.type_libelle} fond={fixe.voileAccent} encre={fixe.surAccent} />
        {f.ambiance ? <Pastille grande libelle={f.ambiance} fond={fixe.voileAccent} encre={fixe.surAccent} /> : null}
      </View>
      <Display taille={fs[8]} couleur={fixe.surAccent} accessibilityRole="header">{f.nom}</Display>
      {f.ville ? <T taille={fs[4]} poids={600} couleur={secondaire}>{f.ville}</T> : null}
      <T taille={fs[3]} couleur={secondaire}>{resume}</T>
    </View>
  );

  return (
    <Ecran
      avecBarre={false}
      plein
      horsDefilement={
        <Visionneuse
          photos={visionneuse?.photos ?? null}
          depart={visionneuse?.depart ?? 0}
          titre={visionneuse?.titre ?? ''}
          onClose={() => setVisionneuse(null)}
        />
      }
    >
      <View style={arrondi}>
        {couverture ? (
          <>
            <Photo uri={couverture} accessibilityLabel={`Photo de ${f.nom}`} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
            <LinearGradient
              colors={['rgba(17,17,22,0.94)', 'rgba(17,17,22,0.74)', 'rgba(17,17,22,0.34)', 'rgba(17,17,22,0.18)']}
              locations={[0, 0.32, 0.62, 1]}
              start={{ x: 0, y: 1 }} end={{ x: 0, y: 0 }}
              style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            />
          </>
        ) : (
          <LinearGradient colors={[teinte.accent, teinte.accentDeep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        )}
        {contenuHero}
      </View>

      <BoutonRetour media style={{ position: 'absolute', top: top + 36, left: gutter }} />

      <View style={{ paddingHorizontal: gutter, marginTop: 20, gap: 28 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <BoutonSuivreLieu etabId={f.id} suivi={f.suivi} grand />
          {itineraire ? (
            <BoutonContour libelle="Itinéraire" icone="epingle" onPress={() => { void Linking.openURL(itineraire).catch(() => {}); }} />
          ) : null}
        </View>

        {f.photos.length > 0 ? (
          <View>
            <Section>Photos</Section>
            <Vignettes photos={f.photos} largeur={148} hauteur={110}
              libelle={(i) => `Photo ${i + 1} sur ${f.photos.length}, l'ouvrir en grand`}
              onOuvrir={(i) => setVisionneuse({ photos: f.photos, depart: i, titre: f.nom })} />
          </View>
        ) : null}

        {f.description || f.horaires || adresse ? (
          <View>
            <Section>Infos pratiques</Section>
            <View style={{ gap: 10 }}>
              {f.description ? <Bloc><T taille={fs[4]} interligne={lh.normal}>{f.description}</T></Bloc> : null}
              {f.horaires ? (
                <Bloc>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icone nom="horloge" taille={18} couleur={c.grisFonce} />
                    <T taille={fs[3]} poids={600} couleur={c.grisFonce}>Horaires</T>
                  </View>
                  <T taille={fs[4]}>{f.horaires}</T>
                </Bloc>
              ) : null}
              {adresse ? (
                <Bloc>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icone nom="epingle" taille={18} couleur={c.grisFonce} />
                    <T taille={fs[3]} poids={600} couleur={c.grisFonce}>Adresse</T>
                  </View>
                  <T taille={fs[4]}>{adresse}</T>
                </Bloc>
              ) : null}
            </View>
          </View>
        ) : null}

        {aCarte ? (
          <View>
            <Section>La carte</Section>
            {f.carte.length > 0 ? (
              <Vignettes photos={f.carte} largeur={120} hauteur={168}
                libelle={(i) => `Page ${i + 1} sur ${f.carte.length} de la carte, l'ouvrir en grand`}
                onOuvrir={(i) => setVisionneuse({ photos: f.carte, depart: i, titre: 'La carte' })} />
            ) : (
              <Bloc><T taille={fs[4]} couleur={c.gris}>La carte n’est pas encore en ligne.</T></Bloc>
            )}
          </View>
        ) : null}

        {f.sports.length > 0 ? (
          <View>
            <Section>Disciplines</Section>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {f.sports.map((s) => (
                <View key={s} style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: rayon.bouton, backgroundColor: c.blanc }}>
                  <T taille={fs[4]} poids={500}>{SPORTS[s] ?? s}</T>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View style={{ marginBottom: 32 }}>
          <Section>Événements à venir</Section>
          {evenements.length > 0 ? (
            <View style={{ gap: 8 }}>
              {evenements.map((ev) => <LigneEvenement key={ev.id} ev={ev} />)}
            </View>
          ) : (
            <Bloc><T taille={fs[4]} couleur={c.gris}>Aucun événement à venir pour le moment. Suis ce lieu pour être prévenu du prochain.</T></Bloc>
          )}
        </View>
      </View>
    </Ecran>
  );
}

