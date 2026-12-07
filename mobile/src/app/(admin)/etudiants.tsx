/**
 * Base étudiants — admin/utilisateurs.php, lecture seule.
 *
 * Recherche, filtre école/activité, et pour chacun : sorties, présences,
 * squads, économies, dernière réservation.
 */

import React, { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';

import { actions, api, ErreurApi, type EtudiantAdmin, type ReponseEtudiantsAdmin } from '../../api';
import { Bouton } from '../../composants/Bouton';
import { Chargement, Contenu, EnTete, Ecran, EcranListe, Erreur } from '../../composants/Ecran';
import { Avatar, Segments } from '../../composants/Elements';
import { Champ, Selecteur } from '../../composants/Formulaire';
import { Icone } from '../../composants/Icone';
import { T, TitreEcran } from '../../composants/Texte';
import { useToast } from '../../composants/Toast';
import { confirmer } from '../../confirmer';
import { dateFr, nombre } from '../../format';
import { useJeton } from '../../session';
import { fs, rayon } from '../../theme';
import { useTheme } from '../../useTheme';

const LigneEtudiant = React.memo(function LigneEtudiant({ e, onSupprime }: { e: EtudiantAdmin; onSupprime: (id: number) => void }) {
  const { c } = useTheme();
  const jeton = useJeton();
  const toast = useToast();
  const [suppression, setSuppression] = useState(false);

  async function supprimer() {
    if (!(await confirmer(`Supprimer définitivement le compte de ${e.prenom} ${e.nom} ? Cette action est irréversible.`))) return;
    setSuppression(true);
    try {
      await actions.adminSupprimerUtilisateur(jeton, e.id);
      toast('Compte supprimé', 'success');
      onSupprime(e.id);
    } catch (err) {
      toast(err instanceof ErreurApi ? err.message : 'Erreur réseau', 'error');
      setSuppression(false);
    }
  }

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.grisClair }}>
      <Avatar photo={e.photo_url} prenom={e.prenom} taille={40} fond={c.bleu} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T taille={fs[4]} poids={700}>{e.prenom} {e.nom}</T>
        <T taille={fs[2]} couleur={c.gris}>{e.ecole ?? '—'}{e.promo ? ', ' + e.promo : ''}</T>
        <T taille={fs[2]} couleur={c.gris} style={{ marginTop: 2 }}>
          {e.sorties} sorties, {e.presences} présences, {e.squads} parties de sport, {nombre(Math.round(e.economies))}€
        </T>
      </View>
      <T taille={fs[2]} couleur={c.gris} style={{ textAlign: 'right', marginRight: 4 }}>
        {e.derniere_activite ? dateFr(e.derniere_activite, 'j M') : 'jamais'}
      </T>
      <Pressable onPress={supprimer} disabled={suppression} accessibilityRole="button" accessibilityLabel={`Supprimer ${e.prenom} ${e.nom}`} hitSlop={14}>
        <Icone nom="croix" taille={16} couleur={c.surRougeClair} />
      </Pressable>
    </View>
  );
});

export default function EtudiantsAdmin() {
  const { c } = useTheme();
  const jeton = useJeton();

  // `recherche` : posée par la modération (« voir cette personne »).
  const { recherche } = useLocalSearchParams<{ recherche?: string }>();
  const [q, setQ] = useState(recherche ?? '');
  // Le texte tapé ne relance rien à chaque frappe (c'était une requête par
  // lettre, dans le désordre) : la recherche appliquée change à la validation.
  const [qApplique, setQApplique] = useState(recherche ?? '');
  const [rechercheVue, setRechercheVue] = useState(recherche);
  if (recherche !== rechercheVue) {
    setRechercheVue(recherche);
    if (recherche) { setQ(recherche); setQApplique(recherche); }
  }
  const derniere = useRef(0);
  const [ecole, setEcole] = useState('');
  const [etat, setEtat] = useState<'' | 'actifs' | 'dormants'>('');
  const [page, setPage] = useState(1);
  const [donnees, setDonnees] = useState<ReponseEtudiantsAdmin | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [rafraichit, setRafraichit] = useState(false);
  const [suite, setSuite] = useState(false);

  const charger = useCallback(async (p = 1) => {
    const numero = ++derniere.current;
    try {
      setErreur(null);
      const rep = await api.adminEtudiants(jeton, { q: qApplique, ecole, etat: etat || undefined, p });
      if (numero !== derniere.current) return;
      setDonnees((d) => (p === 1 || !d ? rep : { ...rep, etudiants: [...d.etudiants, ...rep.etudiants] }));
      setPage(p);
    } catch (e) {
      if (numero === derniere.current) setErreur(e instanceof ErreurApi ? e.message : 'Chargement impossible.');
    } finally {
      if (numero === derniere.current) {
        setRafraichit(false);
        setSuite(false);
      }
    }
  }, [jeton, qApplique, ecole, etat]);

  useFocusEffect(useCallback(() => { void charger(1); }, [charger]));

  // Une recherche nouvelle recharge par le changement de `charger` ; la même,
  // relancée, recharge directement.
  const filtrer = () => (q !== qApplique ? setQApplique(q) : void charger(1));

  const retirer = useCallback((id: number) => {
    setDonnees((d) => d && { ...d, etudiants: d.etudiants.filter((x) => x.id !== id) });
  }, []);
  const nb = donnees?.etudiants.length ?? 0;
  // Le cadre blanc qui entourait toute la liste est posé ligne par ligne :
  // seules les lignes proches de l'écran sont rendues.
  const rendu = useCallback((e: EtudiantAdmin, i: number) => (
    <View style={{
      backgroundColor: c.blanc, borderColor: c.grisClair, borderLeftWidth: 1, borderRightWidth: 1, paddingHorizontal: 16,
      ...(i === 0 ? { borderTopWidth: 1, borderTopLeftRadius: rayon.base, borderTopRightRadius: rayon.base } : null),
      ...(i === nb - 1 ? { borderBottomWidth: 1, borderBottomLeftRadius: rayon.base, borderBottomRightRadius: rayon.base } : null),
    }}>
      <LigneEtudiant e={e} onSupprime={retirer} />
    </View>
  ), [c, nb, retirer]);

  if (!donnees) {
    return (
      <Ecran>
        {erreur ? <Erreur message={erreur} onReessayer={() => charger(1)} /> : <Chargement />}
      </Ecran>
    );
  }

  return (
    <EcranListe
      donnees={donnees.etudiants}
      rendu={rendu}
      cle={(e) => String(e.id)}
      gouttiere
      rafraichit={rafraichit}
      onRafraichir={() => { setRafraichit(true); void charger(1); }}
      entete={
        <>
          <EnTete>
            <TitreEcran lignes={['Étudiants.']} />
            <T taille={fs[4]} couleur={c.gris} style={{ marginTop: 6 }}>
              {donnees.pagination.total} résultat{donnees.pagination.total > 1 ? 's' : ''} sur {donnees.repere.total}
            </T>
          </EnTete>
          <Contenu style={{ paddingTop: 0, paddingBottom: 0 }}>
            <Champ value={q} onChangeText={setQ} onSubmitEditing={filtrer} placeholder="Nom, e-mail, centre d'intérêt…" returnKeyType="search" marge={10} />
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
              <Selecteur
                style={{ flex: 1 }} marge={0} etiquette="École" valeur={ecole} onChange={(v) => { setEcole(v); }}
                options={[{ valeur: '', libelle: 'Toutes' }, ...donnees.filtres.ecoles_disponibles.map((e) => ({ valeur: e, libelle: e }))]}
              />
            </View>
            <Segments
              options={[{ code: '', libelle: 'Tous' }, { code: 'actifs', libelle: 'Actifs' }, { code: 'dormants', libelle: 'Dormants' }]}
              valeur={etat}
              onChange={setEtat}
              style={{ marginBottom: 10 }}
            />
            <Bouton libelle="Filtrer" variante="contour" onPress={filtrer} style={{ marginBottom: 20, alignSelf: 'flex-start' }} />
          </Contenu>
        </>
      }
      vide={<T taille={fs[4]} couleur={c.gris} style={{ textAlign: 'center', marginTop: 24 }}>Aucun étudiant ne correspond.</T>}
      pied={page < donnees.pagination.pages ? (
        <Contenu style={{ paddingTop: 16 }}>
          <Bouton libelle="Voir plus" variante="contour" plein chargement={suite}
            onPress={() => { setSuite(true); void charger(page + 1); }} />
        </Contenu>
      ) : <View style={{ height: 24 }} />}
    />
  );
}
