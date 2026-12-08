/**
 * La partie « Établissements » de l'onglet Réseau (retour du 4 décembre
 * 2026) : les personnes morales, c'est-à-dire les lieux, clubs et
 * associations inscrits avec un compte pro, à côté des étudiants.
 *
 * Ceux qu'on suit d'abord, puis ceux qui ont le plus d'événements à venir.
 * « + Suivre » est le même bouton que sur les cartes d'Explorer : suivre un
 * lieu, c'est recevoir ses soirées dans « Pour moi ».
 */

import React, { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';

import { api, type EtablissementAnnuaire } from '../api';
import { LIBELLES_TYPE } from '../catalogue';
import { ajouterSansDoublon } from '../listes';
import { fs } from '../theme';
import { useTheme } from '../useTheme';
import { PressableAnime } from './Animations';
import { BoutonSuivreLieu } from './CarteEvenement';
import { teinteAvatar } from './Design';
import { Avatar } from './Elements';
import { T } from './Texte';

/** Charge l'annuaire des établissements pour une recherche donnée. */
export function useAnnuaireEtablissements(jeton: string, q: string) {
  const [liste, setListe] = useState<EtablissementAnnuaire[] | null>(null);
  const [reste, setReste] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargeSuite, setChargeSuite] = useState(false);
  const page = useRef(1);
  const derniere = useRef(0);

  const charger = useCallback(async () => {
    const numero = ++derniere.current;
    page.current = 1;
    try {
      setErreur(null);
      const r = await api.etablissements(jeton, { q: q || undefined, p: 1 });
      if (numero !== derniere.current) return;
      setListe(r.etablissements);
      setReste(r.pagination.a_suivre);
    } catch (e) {
      if (numero === derniere.current) setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
    }
  }, [jeton, q]);

  const chargerSuite = useCallback(async () => {
    if (chargeSuite) return;
    setChargeSuite(true);
    const numero = ++derniere.current;
    const suivante = page.current + 1;
    try {
      const r = await api.etablissements(jeton, { q: q || undefined, p: suivante, tranche: 1 });
      if (numero !== derniere.current) return;
      page.current = suivante;
      setListe((l) => ajouterSansDoublon(l ?? [], r.etablissements));
      setReste(r.pagination.a_suivre);
    } catch (e) {
      if (numero === derniere.current) setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
    } finally {
      if (numero === derniere.current) setChargeSuite(false);
    }
  }, [jeton, q, chargeSuite]);

  return { liste, reste, erreur, charger, chargerSuite, chargeSuite };
}

/**
 * Une ligne de l'annuaire : photo ronde, nom, type et ville, « + Suivre ».
 * Toute la ligne ouvre la fiche du lieu ; « + Suivre » garde son action.
 */
export const LigneEtablissement = React.memo(function LigneEtablissement({ e }: { e: EtablissementAnnuaire }) {
  const { c } = useTheme();
  const detail = [e.ambiance ?? LIBELLES_TYPE[e.type] ?? e.type, e.ville].filter(Boolean).join(', ');
  const aVenir = e.a_venir > 0 ? `${e.a_venir} événement${e.a_venir > 1 ? 's' : ''} à venir` : null;
  return (
    <PressableAnime
      onPress={() => router.push({ pathname: '/etablissement/[id]', params: { id: String(e.id) } })}
      accessibilityRole="link"
      accessibilityLabel={[e.nom, detail, aVenir].filter(Boolean).join(', ')}
      accessibilityHint="Ouvre la fiche du lieu"
      style={{ backgroundColor: c.blanc, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}
    >
      <Avatar photo={e.couverture} prenom={e.nom} taille={44} fond={teinteAvatar(e.nom)} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T numberOfLines={1} taille={15} poids={600}>{e.nom}</T>
        <T numberOfLines={1} taille={fs[3]} couleur={c.gris}>{detail}</T>
        {aVenir ? <T numberOfLines={1} taille={fs[3]} couleur={c.grisFonce}>{aVenir}</T> : null}
      </View>
      <BoutonSuivreLieu etabId={e.id} suivi={e.suivi} />
    </PressableAnime>
  );
});
