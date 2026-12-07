/**
 * Personnes — explore.php?view=people, désormais son propre onglet plutôt
 * qu'un sélecteur Événements / Personnes au sommet d'Explorer : un aller-
 * retour de plus dans la barre du bas, mais deux écrans qu'on ne confond
 * plus et qu'on retrouve chacun directement.
 *
 * Recherche, filtres école et intérêt (dont « Comme moi »), suggestions,
 * annuaire, « Voir plus de profils ». Un lien « Trouve des étudiants » ou
 * une étiquette #intérêt du profil ouvre directement cet onglet avec le
 * bon filtre, comme avant avec ?view=people&interest=…
 *
 * Retour du 4 décembre 2026 : deux parties, « Utilisateurs » (les personnes
 * physiques, l'annuaire ci-dessous) et « Établissements » (les personnes
 * morales : lieux, clubs et associations au compte pro). La recherche
 * s'applique à la partie affichée.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, Share, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { adresseServeur, api, type EtablissementAnnuaire, type ProfilAnnuaire, type ReponsePersonnes } from '../../api';
import { LigneEtablissement, useAnnuaireEtablissements } from '../../composants/AnnuaireEtablissements';
import { Apparition } from '../../composants/Animations';
import { BarreRecherche } from '../../composants/BarreRecherche';
import { Bouton } from '../../composants/Bouton';
import { EnTeteApp, useRubrique } from '../../composants/Design';
import { Chargement, Contenu, EnTete, EcranListe, Erreur } from '../../composants/Ecran';
import { Segments } from '../../composants/Elements';
import { Selecteur } from '../../composants/Formulaire';
import { Icone } from '../../composants/Icone';
import { CarteSuggestion, LARGEUR_SUGGESTION, LignePersonne } from '../../composants/Social';
import { T, TitreEcran, TitreSection } from '../../composants/Texte';
import { useChargementAuRetour } from '../../fraicheur';
import { ajouterSansDoublon } from '../../listes';
import { useJeton } from '../../session';
import { espace, fixe, fs, gutter, lh, rayon } from '../../theme';
import { useTheme } from '../../useTheme';

export default function Personnes() {
  const { c } = useTheme();
  const jeton = useJeton();
  const params = useLocalSearchParams<{ interest?: string; n?: string }>();

  const [partie, setPartie] = useState<'utilisateurs' | 'etablissements'>('utilisateurs');
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const [saisie, setSaisie] = useState('');
  const [q, setQ] = useState('');
  const [cherche, setCherche] = useState(false);
  // Une réponse plus ancienne qu'une frappe récente est ignorée.
  const derniere = useRef(0);

  const [ecole, setEcole] = useState('');
  const [interet, setInteret] = useState(params.interest ?? '');
  // Pages affichées : la suite arrive seule (?tranche=1) et s'ajoute ; un
  // rechargement redemande tout d'un coup (liste cumulée).
  const page = useRef(1);
  // Un filtre qui change repart de la première page.
  const filtresVus = useRef('');
  const [annuaire, setAnnuaire] = useState<ReponsePersonnes | null>(null);

  const [erreur, setErreur] = useState<string | null>(null);
  const [rafraichit, setRafraichit] = useState(false);
  const [chargeSuite, setChargeSuite] = useState(false);

  // Une étiquette #intérêt tapée depuis un autre écran change de cible sans
  // remonter le composant (même onglet, juste un nouveau paramètre) : sans
  // ce suivi, le second tap sur une étiquette différente n'avait aucun effet.
  // `n` change à chaque toucher depuis Moi : le même intérêt touché deux
  // fois réapplique le filtre (l'onglet masqué n'est jamais démonté).
  const lien = `${params.interest ?? ''}|${params.n ?? ''}`;
  const [interetVu, setInteretVu] = useState(lien);
  if (lien !== interetVu) {
    setInteretVu(lien);
    if (params.interest !== undefined) { setInteret(params.interest); }
  }

  const charger = useCallback(async () => {
    const numero = ++derniere.current;
    const filtres = JSON.stringify([q, ecole, interet]);
    if (filtres !== filtresVus.current) { filtresVus.current = filtres; page.current = 1; }
    try {
      setErreur(null);
      const r = await api.personnes(jeton, { q, ecole, interest: interet, p: page.current });
      if (numero === derniere.current) setAnnuaire(r);
    } catch (e) {
      if (numero === derniere.current) setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
    } finally {
      if (numero === derniere.current) {
        setRafraichit(false);
        setChargeSuite(false);
        setCherche(false);
      }
    }
  }, [jeton, q, ecole, interet]);

  const chargerSuite = useCallback(async () => {
    if (chargeSuite) return;
    setChargeSuite(true);
    const numero = ++derniere.current;
    const suivante = page.current + 1;
    try {
      const r = await api.personnes(jeton, { q, ecole, interest: interet, p: suivante, tranche: 1 });
      if (numero !== derniere.current) return;
      page.current = suivante;
      // Les suggestions et les filtres de la première page restent.
      setAnnuaire((a) => a && { ...a, profils: ajouterSansDoublon(a.profils, r.profils), pagination: r.pagination });
    } catch (e) {
      if (numero === derniere.current) setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
    } finally {
      if (numero === derniere.current) setChargeSuite(false);
    }
  }, [jeton, q, ecole, interet, chargeSuite]);

  // Au retour : rechargé après une écriture (un abonnement) ou passé une minute.
  useChargementAuRetour(charger);

  // La partie Établissements se charge à la première visite, puis à chaque
  // nouvelle recherche.
  const lieux = useAnnuaireEtablissements(jeton, q);
  const chargerLieux = lieux.charger;
  useEffect(() => {
    if (partie === 'etablissements') void chargerLieux().finally(() => setCherche(false));
  }, [partie, chargerLieux]);
  const renduLieu = useCallback((e: EtablissementAnnuaire) => <View style={{ marginBottom: 8 }}><LigneEtablissement e={e} /></View>, []);

  const rendu = useCallback((p: ProfilAnnuaire, i: number) => {
    const ligne = <LignePersonne p={p} etat={p.etat_suivi} interetsCommuns={p.interets_communs} squadsCommuns={p.squads_communs} score={p.score} />;
    return <View style={{ marginBottom: 8 }}>{i < 5 ? <Apparition index={4 + i}>{ligne}</Apparition> : ligne}</View>;
  }, []);

  const f = annuaire?.filtres;

  const chercher = (terme: string) => {
    if (terme === q) return;
    setCherche(true);
    setQ(terme);
   
  };
  // Fermer la recherche la retire : l'annuaire ne reste pas filtré en cachette.
  const basculerRecherche = () => {
    if (rechercheOuverte) { setSaisie(''); chercher(''); }
    setRechercheOuverte(!rechercheOuverte);
  };
  const filtreInteretActif = interet !== '';

  const entete = (
    <>
      <EnTete style={{ paddingBottom: 4 }}>
        <Apparition index={0}>
          <EnTeteApp
            onRecherche={basculerRecherche}
            rechercheOuverte={rechercheOuverte}
            onNotifications={() => router.navigate('/notifications')}
          />
        </Apparition>
        <Apparition index={1}>
          <TitreEcran avant="Trouve tes" surligne="futurs potes." style={{ marginBottom: 16 }} />
        </Apparition>
        <Apparition index={2}>
          <Segments
            options={[{ code: 'utilisateurs', libelle: 'Utilisateurs' }, { code: 'etablissements', libelle: 'Établissements' }]}
            valeur={partie}
            onChange={setPartie}
            style={{ marginBottom: 16 }}
          />
        </Apparition>

        {rechercheOuverte ? (
          <View style={{ marginBottom: 16 }}>
            <BarreRecherche
              valeur={saisie}
              onChange={setSaisie}
              onChercher={chercher}
              chargement={cherche}
              placeholder={partie === 'utilisateurs' ? 'Un prénom, un nom, une passion...' : 'Un bar, un club, une ville...'}
              accessibilityLabel={partie === 'utilisateurs' ? 'Chercher un nom ou une passion' : 'Chercher un établissement'}
            />
          </View>
        ) : null}
      </EnTete>

      {partie === 'utilisateurs' ? (
      <Contenu style={{ paddingTop: 0, paddingBottom: 0 }}>
        <Apparition index={2}>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          <Selecteur
            apparence="filtre"
            style={{ flex: 1 }}
            titre="École"
            valeur={ecole}
            onChange={(v) => { setEcole(v); }}
            options={[{ valeur: '', libelle: 'Toutes les écoles' }, ...(f?.ecoles ?? []).map((e) => ({ valeur: e, libelle: e }))]}
          />
          {f && f.catalogue.length ? (
            <Selecteur
              apparence="filtre"
              style={{ flex: 1 }}
              titre="Intérêts"
              valeur={f.comme_moi ? f.valeur_comme_moi : interet}
              onChange={(v) => { setInteret(v); }}
              options={[
                { valeur: '', libelle: 'Tous les intérêts' },
                ...(f.mes_interets.length ? [{ valeur: f.valeur_comme_moi, libelle: 'Comme moi' }] : []),
                ...f.catalogue.map((i) => ({ valeur: i, libelle: '#' + i })),
              ]}
            />
          ) : null}
        </View>
        </Apparition>

        {/* Le formulaire du profil a quitté Moi pour « Modifier le profil » :
            le lien y mène directement. */}
        {f?.interets_manquants && annuaire && annuaire.profils.length > 0 ? (
          <View style={{ backgroundColor: c.alerteClair, borderRadius: rayon.bouton, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 16 }}>
            <T taille={fs[4]} poids={600} couleur={c.alerte}>
              Tu n&apos;as pas encore de centres d&apos;intérêt.{' '}
              <T taille={fs[4]} poids={700} couleur={c.alerte} onPress={() => router.push('/profil/modifier' as never)} accessibilityRole="link" style={{ textDecorationLine: 'underline' }}>Ajoute-les depuis ton profil</T>
            </T>
          </View>
        ) : null}

        {(ecole || filtreInteretActif || q) && annuaire ? (
          <View style={{ marginBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T taille={fs[4]} couleur={c.gris}>
              {annuaire.profils.length} résultat{annuaire.profils.length > 1 ? 's' : ''}
            </T>
            <T
              accessibilityRole="button"
              style={{ minHeight: 44, paddingVertical: 12 }}
              taille={fs[4]}
              poids={700}
              couleur={c.surRougeClair}
              onPress={() => { setSaisie(''); setQ(''); setRechercheOuverte(false); setEcole(''); setInteret(''); }}
            >
              Réinitialiser
            </T>
          </View>
        ) : null}

        {!erreur && annuaire && annuaire.suggestions.length ? (
          <Apparition index={3} style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 }}>
              <TitreSection>À suivre</TitreSection>
              <T taille={fs[3]} couleur={c.gris}>D&apos;après tes goûts</T>
            </View>
            {/* Le carrousel déborde jusqu'au bord de l'écran : la dernière
                carte coupée dit qu'il y en a d'autres. */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={LARGEUR_SUGGESTION + 8} decelerationRate="fast"
              style={{ marginHorizontal: -gutter }} contentContainerStyle={{ gap: 8, paddingHorizontal: gutter, paddingBottom: 4 }}>
              {annuaire.suggestions.map((sg) => (
                <CarteSuggestion
                  key={sg.id}
                  p={sg}
                  motif={sg.interets_communs.length ? '#' + sg.interets_communs.slice(0, 2).join(' #') : sg.squads_communs > 0 ? 'Sport en commun' : 'Même école'}
                />
              ))}
            </ScrollView>
          </Apparition>
        ) : null}
      </Contenu>
      ) : null}
    </>
  );

  const vide = erreur ? <Erreur message={erreur} onReessayer={charger} /> : annuaire === null ? <Chargement /> : (
    <Contenu>
      <Apparition index={3}>
        <EtatVidePersonnes filtre={!!(ecole || filtreInteretActif || q)} />
      </Apparition>
    </Contenu>
  );

  const pied = !erreur && annuaire?.profils.length && annuaire.pagination.a_suivre ? (
    <Contenu>
      <Bouton libelle="Voir plus de profils" variante="contour" plein chargement={chargeSuite} onPress={() => { void chargerSuite(); }} style={{ marginTop: 6 }} />
    </Contenu>
  ) : <View style={{ height: 24 }} />;

  if (partie === 'etablissements') {
    return (
      <EcranListe
        donnees={lieux.erreur ? [] : lieux.liste ?? []}
        rendu={renduLieu}
        cle={(e) => String(e.id)}
        gouttiere
        entete={entete}
        vide={lieux.erreur ? <Erreur message={lieux.erreur} onReessayer={() => { void lieux.charger(); }} /> : lieux.liste === null ? <Chargement /> : (
          <Contenu>
            <View style={{ backgroundColor: c.blanc, borderRadius: rayon.carte, ...espace.vide, alignItems: 'center' }}>
              <T taille={fs[5]} couleur={c.gris} style={{ textAlign: 'center' }}>
                {q ? `Aucun établissement pour « ${q} ».` : 'Aucun établissement inscrit pour le moment.'}
              </T>
            </View>
          </Contenu>
        )}
        pied={!lieux.erreur && lieux.liste?.length && lieux.reste ? (
          <Contenu>
            <Bouton libelle="Voir plus d'établissements" variante="contour" plein chargement={lieux.chargeSuite} onPress={() => { void lieux.chargerSuite(); }} style={{ marginTop: 6 }} />
          </Contenu>
        ) : <View style={{ height: 24 }} />}
        rafraichit={rafraichit}
        onRafraichir={() => { setRafraichit(true); void lieux.charger().finally(() => setRafraichit(false)); }}
      />
    );
  }

  return (
    <EcranListe
      donnees={erreur ? [] : annuaire?.profils ?? []}
      rendu={rendu}
      cle={(p) => String(p.id)}
      gouttiere
      entete={entete}
      vide={vide}
      pied={pied}
      rafraichit={rafraichit}
      onRafraichir={() => { setRafraichit(true); void charger(); }}
    />
  );
}

/**
 * L'état vide de l'annuaire (refonte 2026-11) : des cercles d'avatars et une
 * loupe, « Personne à suivre pour l'instant… », et « Compléter mes intérêts »
 * qui ouvre Modifier le profil.
 */
function EtatVidePersonnes({ filtre }: { filtre: boolean }) {
  const { c } = useTheme();
  const bleu = useRubrique('bleu');
  return (
    <View style={{ backgroundColor: c.blanc, borderRadius: rayon.carte, ...espace.vide, alignItems: 'center' }}>
      <View accessible={false} style={{ width: 170, height: 110, marginBottom: 18 }}>
        <View style={{ position: 'absolute', left: 0, top: 22, width: 64, height: 64, borderRadius: 32, backgroundColor: '#CDBBF7' }} />
        <View style={{ position: 'absolute', right: 0, top: 22, width: 64, height: 64, borderRadius: 32, backgroundColor: '#F9C6D3' }} />
        <View style={{ position: 'absolute', left: 43, top: 0, width: 84, height: 84, borderRadius: 42, backgroundColor: '#C7DCFF', borderWidth: 3, borderColor: c.blanc }} />
        <View style={{ position: 'absolute', left: 63, top: 60, width: 44, height: 44, borderRadius: 14, backgroundColor: bleu.accent, borderWidth: 3, borderColor: c.blanc, alignItems: 'center', justifyContent: 'center' }}>
          <Icone nom="loupe" taille={20} couleur={fixe.blanc} trait={2.5} />
        </View>
      </View>
      <T taille={22} poids={700} interligne={lh.tight} style={{ textAlign: 'center', letterSpacing: -0.03 * 22, marginBottom: 8 }}>
        Personne à suivre pour l&apos;instant…
      </T>
      <T taille={fs[5]} couleur={c.gris} interligne={lh.normal} style={{ textAlign: 'center', marginBottom: 20 }}>
        {filtre
          ? 'Aucun profil ne correspond à ces filtres. Essaie-en un autre, ou complète tes centres d\'intérêt.'
          : 'Ajoute quelques centres d\'intérêt et on te trouve des potes qui sortent comme toi.'}
      </T>
      <Bouton libelle="Compléter mes intérêts" plein accent={bleu.accent} onPress={() => router.push('/profil/modifier' as never)} />
      <Bouton libelle="Inviter des potes" variante="contour" icone="partage" plein onPress={inviterDesPotes} style={{ marginTop: 10 }} />
    </View>
  );
}

/** Partage un lien vers la page du site qui renvoie vers les stores. */
async function inviterDesPotes() {
  try {
    await Share.share({
      title: 'Outsee',
      message: `Rejoins-moi sur Outsee pour voir où sortir ce soir : ${adresseServeur()}/application.php`,
    });
  } catch {
    // Partage annulé : rien à signaler.
  }
}
