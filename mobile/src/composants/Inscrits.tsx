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
import { useJeton } from '../session';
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
          {donnees.personnes.map((p) => (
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
              {donnees.personnes.length > 0
                ? `Et ${donnees.masques} autre${donnees.masques > 1 ? 's' : ''} au compte privé.`
                : `${donnees.masques} inscrit${donnees.masques > 1 ? 's' : ''} au compte privé.`}
            </T>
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
export function LigneInscrits({ apercu, total, evenementId, source = 'soiree', titre, fond, encre }: {
  apercu?: ApercuInscrits;
  total: number;
  evenementId: number;
  source?: 'soiree' | 'culture';
  titre: string;
  /** Couleur du fond sous les avatars (leur contour). */
  fond: string;
  encre?: string;
}) {
  const { c } = useTheme();
  if (total <= 0) return null;
  const personnes = apercu?.personnes ?? [];
  const noms = personnes.slice(0, 2).map((p) => p.prenom);
  const autres = total - noms.length;
  const phrase = noms.length === 0
    ? `${total} inscrit${total > 1 ? 's' : ''}`
    : `${noms.join(', ')}${autres > 0 ? ` et ${autres} autre${autres > 1 ? 's' : ''}` : ''}`;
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
          personnes={personnes.slice(0, 5).map((p) => ({ cle: String(p.id), prenom: p.prenom, photo: p.photo_url }))}
          fond={fond}
          taille={24}
        />
      ) : null}
      <T taille={fs[3]} couleur={encre ?? c.grisFonce} numberOfLines={1} style={{ flexShrink: 1 }}>{phrase}</T>
      <T taille={fs[3]} poids={600} couleur={encre ?? c.noir}>Voir</T>
    </Pressable>
  );
}
