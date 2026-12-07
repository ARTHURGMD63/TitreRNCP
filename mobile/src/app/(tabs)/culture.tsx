/**
 * L'espace Culture — les événements mis en avant par la ville.
 *
 * Expositions, concerts, patrimoine : ce que la ville propose, à côté des
 * soirées des établissements. Même lecture que le hub — chips de catégorie,
 * cartes (la première en violet), « Voir plus » — et la même invitation
 * d'un ami. Un onglet à part entière, accent violet depuis la refonte.
 *
 * Retour du 4 décembre 2026 : la loupe, comme dans Explorer et Réseau
 * (titre, lieu, organisateur), et des chips de catégorie sans carré de
 * couleur.
 */

import React, { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';

import { api, type CategorieCulture, type EvenementCulture } from '../../api';
import { Apparition } from '../../composants/Animations';
import { Bouton } from '../../composants/Bouton';
import { EnTeteApp, rangeeChips, useRubrique } from '../../composants/Design';
import { CarteCulture } from '../../composants/CarteCulture';
import { Chargement, Contenu, EnTete, EcranListe, Erreur } from '../../composants/Ecran';
import { Pilule } from '../../composants/Elements';
import { BarreRecherche } from '../../composants/BarreRecherche';
import { RangeeDefilante } from '../../composants/RangeeDefilante';
import { Icone } from '../../composants/Icone';
import { FeuilleInvitation } from '../../composants/Social';
import { Display, T, TitreEcran } from '../../composants/Texte';
import { useChargementAuRetour } from '../../fraicheur';
import { ajouterSansDoublon } from '../../listes';
import { useJeton } from '../../session';
import { espace, fs, lh, rayon } from '../../theme';
import { useTheme } from '../../useTheme';

export default function EspaceCulture() {
  const { c } = useTheme();
  const violet = useRubrique('culture');
  const jeton = useJeton();

  const [categorie, setCategorie] = useState('');
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const [saisie, setSaisie] = useState('');
  const [q, setQ] = useState('');
  const [cherche, setCherche] = useState(false);
  // Pages affichées : la suite arrive seule (?tranche=1), un rechargement
  // redemande tout d'un coup.
  const page = useRef(1);
  const [evenements, setEvenements] = useState<EvenementCulture[] | null>(null);
  const [categories, setCategories] = useState<CategorieCulture[]>([]);
  const [reste, setReste] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [rafraichit, setRafraichit] = useState(false);
  const [chargeSuite, setChargeSuite] = useState(false);
  const [invitation, setInvitation] = useState<{ type: 'culture'; id: number; nom: string } | null>(null);

  const derniere = useRef(0);
  // Deux filtres touchés vite : seule la dernière réponse s'affiche (la
  // pastille active et la liste ne doivent pas se contredire).
  const charger = useCallback(async () => {
    const numero = ++derniere.current;
    try {
      setErreur(null);
      const r = await api.culture(jeton, { categorie, q: q || undefined, pe: page.current });
      if (numero !== derniere.current) return;
      setCategories(r.filtres.categories);
      // La pagination est cumulative : la réponse remplace la liste.
      setEvenements(r.evenements);
      setReste(r.pagination.a_suivre);
    } catch (e) {
      if (numero !== derniere.current) return;
      setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
    } finally {
      if (numero === derniere.current) {
        setRafraichit(false);
        setChargeSuite(false);
        setCherche(false);
      }
    }
  }, [jeton, categorie, q]);

  const chargerSuite = useCallback(async () => {
    if (chargeSuite) return;
    setChargeSuite(true);
    const numero = ++derniere.current;
    const suivante = page.current + 1;
    try {
      const r = await api.culture(jeton, { categorie, q: q || undefined, pe: suivante, tranche: 1 });
      if (numero !== derniere.current) return;
      page.current = suivante;
      setEvenements((liste) => ajouterSansDoublon(liste ?? [], r.evenements));
      setReste(r.pagination.a_suivre);
    } catch (e) {
      if (numero === derniere.current) setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
    } finally {
      if (numero === derniere.current) setChargeSuite(false);
    }
  }, [jeton, categorie, q, chargeSuite]);

  // Au retour sur l'onglet : rechargé après une écriture (une désinscription
  // faite depuis l'onglet Pass ou la fiche) ou passé une minute.
  useChargementAuRetour(charger);

  const inviter = useCallback((e: EvenementCulture) => setInvitation({ type: 'culture', id: e.id, nom: e.titre }), []);
  const rendu = useCallback((e: EvenementCulture, i: number) => {
    const carte = <CarteCulture ev={e} accent={i === 0} onInviter={inviter} />;
    return i < 4 ? <Apparition index={3 + i}>{carte}</Apparition> : carte;
  }, [inviter]);

  const choisir = (code: string) => { setCategorie(code); page.current = 1; setEvenements(null); };
  // La liste reste à l'écran pendant la recherche : seule la loupe tourne.
  const chercher = (terme: string) => {
    if (terme === q) return;
    setCherche(true);
    setQ(terme);
    page.current = 1;
  };
  // Fermer la recherche la retire : la liste ne reste pas filtrée en cachette.
  const basculerRecherche = () => {
    if (rechercheOuverte) { setSaisie(''); chercher(''); }
    setRechercheOuverte(!rechercheOuverte);
  };

  const entete = (
    <>
      <EnTete style={{ paddingBottom: 4 }}>
        {/* Un onglet à part entière, comme Personnes ou Sport : la marque en
            tête, pas de retour vers Explorer. */}
        <Apparition index={0}>
          <EnTeteApp
            rubrique="culture"
            onRecherche={basculerRecherche}
            rechercheOuverte={rechercheOuverte}
            onNotifications={() => router.navigate('/notifications')}
          />
        </Apparition>
        <Apparition index={1}>
          <TitreEcran avant="La culture" surligne="en ville." rubrique="culture" style={{ marginBottom: 12 }} />
          <T taille={fs[4]} couleur={c.gris} interligne={lh.normal} style={{ marginBottom: 16 }}>
            Expos, concerts, patrimoine : ce que la ville met en avant. Inscris-toi et embarque tes potes.
          </T>
        </Apparition>
        {rechercheOuverte ? (
          <View style={{ marginBottom: 16 }}>
            <BarreRecherche
              valeur={saisie}
              onChange={setSaisie}
              onChercher={chercher}
              chargement={cherche}
              placeholder="Une expo, un concert, un lieu..."
              accessibilityLabel="Chercher un événement culturel"
            />
          </View>
        ) : null}
      </EnTete>

      <Apparition index={2}>
        <RangeeDefilante style={{ marginBottom: 20 }} contentContainerStyle={rangeeChips}>
          <Pilule libelle="Tout" actif={categorie === ''} onPress={() => choisir('')} />
          {categories.map((k) => (
            <Pilule key={k.code} libelle={k.libelle} actif={categorie === k.code} onPress={() => choisir(k.code)} />
          ))}
        </RangeeDefilante>
      </Apparition>
    </>
  );

  const vide = erreur ? <Erreur message={erreur} onReessayer={charger} /> : evenements === null ? <Chargement /> : (
    <Contenu>
      <View style={{ backgroundColor: c.blanc, borderRadius: rayon.carte, ...espace.vide, alignItems: 'center', marginBottom: espace.entreCartes }}>
        <View style={{ marginBottom: 14 }}><Icone nom="musee" taille={24} couleur={c.gris} /></View>
        <Display taille={fs[5]} interligne={lh.tight} style={{ marginBottom: 6, textAlign: 'center' }}>
          {q ? 'Aucun résultat' : categorie ? 'Rien dans cette catégorie' : 'Rien de prévu pour le moment'}
        </Display>
        <T taille={fs[3]} poids={500} couleur={c.grisFonce} interligne={lh.snug} style={{ textAlign: 'center', maxWidth: 290 }}>
          {q
            ? `Rien pour « ${q} ». Essaie un autre mot.`
            : categorie
            ? 'Aucun événement de ce type à venir. Essaie une autre catégorie.'
            : "La ville n'a pas encore annoncé ses prochains rendez-vous. Reviens d'ici quelques jours."}
        </T>
        {categorie ? <Bouton libelle="Tout voir" accent={violet.accent} onPress={() => choisir('')} style={{ marginTop: 20, alignSelf: 'center' }} /> : null}
      </View>
    </Contenu>
  );

  const pied = !erreur && evenements?.length && reste ? (
    <Contenu>
      <Bouton libelle="Voir plus d'événements" variante="contour" plein chargement={chargeSuite} onPress={() => { void chargerSuite(); }} style={{ marginTop: 4 }} />
    </Contenu>
  ) : <View style={{ height: 24 }} />;

  return (
    <EcranListe
      donnees={erreur ? [] : evenements ?? []}
      rendu={rendu}
      cle={(e) => String(e.id)}
      gouttiere
      entete={entete}
      vide={vide}
      pied={pied}
      rafraichit={rafraichit}
      onRafraichir={() => { setRafraichit(true); void charger(); }}
      horsDefilement={<FeuilleInvitation cible={invitation} onClose={() => setInvitation(null)} />}
    />
  );
}
