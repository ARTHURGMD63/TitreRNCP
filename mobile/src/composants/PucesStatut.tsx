/**
 * La rangée de statuts d'Explorer (retour du 2026-12-09) : « En cours »,
 * « Flash », « À la une », chacun à la couleur de la pastille et du halo de
 * ses cartes, puis le tri par date. Un statut se choisit seul ; le retoucher
 * le retire.
 */

import React from 'react';
import { Text, View } from 'react-native';

import { FILTRES_STATUT, type StatutCarte } from '../regles';
import { fs, rayon, sans, statuts as STATUTS } from '../theme';
import { useTheme } from '../useTheme';
import { PressableAnime } from './Animations';
import { Icone } from './Icone';

function Puce({ libelle, actif, couleur, encre, onPress, icone }: {
  libelle: string;
  actif: boolean;
  /** La couleur du statut : le point au repos, le fond une fois choisi. */
  couleur?: string;
  encre?: string;
  icone?: 'calendrier';
  onPress: () => void;
}) {
  const { c } = useTheme();
  const fond = actif ? (couleur ?? c.noir) : c.blanc;
  const texte = actif ? (couleur ? encre ?? c.noir : c.surEncre) : c.noir;
  return (
    <PressableAnime
      onPress={onPress}
      hitSlop={2}
      accessibilityRole="button"
      accessibilityLabel={libelle}
      accessibilityState={{ selected: actif }}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 14,
        borderRadius: rayon.sm, borderWidth: 1.5, borderColor: actif ? fond : c.blanc, backgroundColor: fond,
      }}
    >
      {icone ? <Icone nom={icone} taille={16} couleur={texte} />
        : couleur ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: actif ? texte : couleur }} /> : null}
      <Text style={{ fontFamily: sans(600), fontSize: fs[4], color: texte }}>{libelle}</Text>
    </PressableAnime>
  );
}

export function PucesStatut({ statut, onStatut, parDate, onParDate }: {
  statut: StatutCarte | '';
  onStatut: (s: StatutCarte | '') => void;
  parDate: boolean;
  onParDate: (v: boolean) => void;
}) {
  return (
    <>
      {FILTRES_STATUT.map((f) => (
        <Puce
          key={f.code}
          libelle={f.libelle}
          actif={statut === f.code}
          couleur={STATUTS[f.code].couleur}
          encre={STATUTS[f.code].encre}
          onPress={() => onStatut(statut === f.code ? '' : f.code)}
        />
      ))}
      <Puce libelle="Par date" icone="calendrier" actif={parDate} onPress={() => onParDate(!parDate)} />
    </>
  );
}
