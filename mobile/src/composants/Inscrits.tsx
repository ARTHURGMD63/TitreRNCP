/**
 * Qui est inscrit (retour du 4 décembre 2026).
 *
 * Sous la barre des inscrits de chaque événement (soirée, club, culture) :
 * les photos des premiers inscrits, puis « Léa, Hugo et 12 autres ». Un
 * appui ouvre la liste complète.
 *
 * Le serveur ne nomme que les personnes visibles (compte public, suivi, ou
 * soi-même ; jamais un compte bloqué) : les autres sont seulement comptés.
 *
 * Une seule feuille pour toute l'application, montée par la racine
 * (FeuilleInscritsGlobale) : les cartes du fil sont mémoïsées et n'ont pas
 * à porter chacune une fenêtre modale ni un rappel de l'écran.
 */

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';

import { api, ErreurApi, type ApercuInscrits, type ReponseInscrits } from '../api';
import { court } from '../format';
import { useJeton, useSession } from '../session';
import { fs, rayon, sans } from '../theme';
import { useTheme } from '../useTheme';
import { AvatarsEmpiles, teinteAvatar } from './Design';
import { Avatar } from './Elements';
import { Feuille } from './Feuille';
import { FermerFeuille, SurtitreFeuille } from './Social';
import { Display, T } from './Texte';

type Cible = { id: number; source: 'soiree' | 'culture'; titre: string };

// ─── La feuille unique ──────────────────────────────────────────────────────

let ecouteur: ((c: Cible | null) => void) | null = null;

/** Ouvre la liste des inscrits d'un événement, depuis n'importe quel écran. */
export function ouvrirInscrits(cible: Cible) {
  ecouteur?.(cible);
}

/** À monter une fois, à la racine de l'application. */
export function FeuilleInscritsGlobale() {
  const { c } = useTheme();
  const jeton = useJeton();
  const [cible, setCible] = useState<Cible | null>(null);
  const [donnees, setDonnees] = useState<ReponseInscrits | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    ecouteur = (nouvelle) => { setDonnees(null); setErreur(null); setCible(nouvelle); };
    return () => { ecouteur = null; };
  }, []);

  const cle = cible ? `${cible.source}-${cible.id}` : null;
  useEffect(() => {
    if (!cible || !jeton) return;
    let actif = true;
    api.inscrits(jeton, cible.id, cible.source)
      .then((r) => { if (actif) setDonnees(r); })
      .catch((e) => { if (actif) setErreur(e instanceof ErreurApi ? e.message : 'Chargement impossible.'); });
    return () => { actif = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la clé résume la cible
  }, [cle, jeton]);

  // Soi-même n'est plus dans la liste (le serveur nous en retire depuis le
  // 2026-12-09) ; un ancien serveur nous y mettait encore, marqué `moi`.
  const autres = donnees ? donnees.personnes.filter((p) => !p.moi) : [];
  const fermer = () => setCible(null);
  const ouvrirProfil = (id: number) => {
    fermer();
    router.push({ pathname: '/etudiant/[id]', params: { id: String(id) } });
  };

  return (
    <Feuille visible={cible !== null} onClose={fermer}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 18 }}>
        <View style={{ flex: 1 }}>
          <SurtitreFeuille>{donnees ? `${donnees.total} inscrit${donnees.total > 1 ? 's' : ''}` : 'Inscrits'}</SurtitreFeuille>
          <Display taille={fs[6]}>{cible?.titre ?? ''}</Display>
        </View>
        <FermerFeuille onPress={fermer} />
      </View>
      {erreur ? (
        <T taille={fs[4]} couleur={c.gris} style={{ textAlign: 'center', paddingVertical: 24 }}>{erreur}</T>
      ) : !donnees ? (
        <View style={{ paddingVertical: 32 }}><ActivityIndicator color={c.gris} /></View>
      ) : (
        <View style={{ gap: 8 }}>
          {autres.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => (p.moi ? undefined : ouvrirProfil(p.id))}
              disabled={p.moi}
              accessibilityRole={p.moi ? undefined : 'link'}
              accessibilityLabel={p.moi ? 'Toi' : `Profil de ${court(p.prenom, p.nom)}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: c.blanc, borderWidth: 1, borderColor: c.grisClair, borderRadius: rayon.md }}
            >
              <Avatar photo={p.photo_url} prenom={p.prenom} taille={40} fond={teinteAvatar(p.prenom + p.id)} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ fontFamily: sans(600), fontSize: fs[4] + 1, color: c.noir }}>
                  {p.moi ? 'Toi' : court(p.prenom, p.nom)}
                </Text>
                {p.ecole || p.promo ? (
                  <T numberOfLines={1} taille={fs[3]} couleur={c.gris}>{[p.ecole, p.promo].filter(Boolean).join(', ')}</T>
                ) : null}
              </View>
              {p.suivi ? <T taille={fs[3]} couleur={c.gris}>Abonné</T> : null}
            </Pressable>
          ))}
          {donnees.masques > 0 ? (
            <T taille={fs[3]} couleur={c.gris} style={{ textAlign: 'center', paddingTop: 8 }}>
              {autres.length > 0
                ? `Et ${donnees.masques} autre${donnees.masques > 1 ? 's' : ''} au compte privé.`
                : `${donnees.masques} inscrit${donnees.masques > 1 ? 's' : ''} au compte privé.`}
            </T>
          ) : null}
          {donnees.total > 0 && autres.length === 0 && donnees.masques === 0 ? (
            <T taille={fs[4]} couleur={c.gris} style={{ textAlign: 'center', paddingVertical: 16 }}>Personne d’autre pour l’instant. Invite tes potes.</T>
          ) : null}
          {donnees.total === 0 ? (
            <T taille={fs[4]} couleur={c.gris} style={{ textAlign: 'center', paddingVertical: 16 }}>Personne n’est encore inscrit. Sois le premier.</T>
          ) : null}
        </View>
      )}
    </Feuille>
  );
}

// ─── La ligne sous la jauge ─────────────────────────────────────────────────

/**
 * « Léa, Hugo et 12 autres » avec leurs photos. `total` : tous les inscrits
 * (places.inscrits), visibles ou non. Rien quand personne n'est inscrit.
 */
export function LigneInscrits({ apercu, total, moi, compacte, evenementId, source = 'soiree', titre, fond, encre }: {
  apercu?: ApercuInscrits;
  /** Tous les inscrits, soi-même compris. */
  total: number;
  /**
   * Inscrit soi-même : on ne figure pas dans l'aperçu (le serveur nous en
   * retire, retour du 2026-12-09), et « et N autres » ne nous compte pas.
   */
  moi?: boolean;
  /** Pour la carte du fil, à côté des boutons : « Léa +41 », sans « Voir ». */
  compacte?: boolean;
  evenementId: number;
  source?: 'soiree' | 'culture';
  titre: string;
  /** Couleur du fond sous les avatars (leur contour). */
  fond: string;
  encre?: string;
}) {
  const { c } = useTheme();
  const idMoi = useSession().profil?.id;
  // Un ancien serveur pouvait encore nous renvoyer dans l'aperçu.
  const personnes = (apercu?.personnes ?? []).filter((p) => !(moi && p.id === idMoi));
  const sansMoi = Math.max(0, total - (moi ? 1 : 0));
  if (sansMoi <= 0) return null;
  const noms = personnes.slice(0, compacte ? 1 : 2).map((p) => p.prenom);
  const autres = sansMoi - noms.length;
  const phrase = noms.length === 0
    ? (moi ? `${sansMoi} autre${sansMoi > 1 ? 's' : ''} inscrit${sansMoi > 1 ? 's' : ''}` : `${sansMoi} inscrit${sansMoi > 1 ? 's' : ''}`)
    : `${noms.join(', ')}${autres > 0 ? ` et ${autres} autre${autres > 1 ? 's' : ''}` : ''}`;
  const libelle = compacte && noms.length > 0 ? `${noms[0]}${autres > 0 ? ` +${autres}` : ''}` : phrase;
  return (
    <Pressable
      onPress={() => ouvrirInscrits({ id: evenementId, source, titre })}
      accessibilityRole="button"
      accessibilityLabel={`${phrase}. Voir qui est inscrit`}
      hitSlop={6}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 }}
    >
      {personnes.length > 0 ? (
        <AvatarsEmpiles
          personnes={personnes.slice(0, compacte ? 3 : 5).map((p) => ({ cle: String(p.id), prenom: p.prenom, photo: p.photo_url }))}
          fond={fond}
          taille={24}
        />
      ) : null}
      <T taille={fs[3]} couleur={encre ?? c.grisFonce} numberOfLines={1} style={{ flexShrink: 1 }}>{libelle}</T>
      {compacte ? null : <T taille={fs[3]} poids={600} couleur={encre ?? c.noir}>Voir</T>}
    </Pressable>
  );
}
