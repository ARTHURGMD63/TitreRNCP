/**
 * Le compte associé, en haut d'une fiche d'événement (retour du 4 décembre
 * 2026) : la photo ronde de l'organisateur (sinon son initiale), son nom,
 * puis les actions, « Inviter » et « S'inscrire ».
 *
 * Partagée par la fiche d'une soirée ou d'un événement de club, et par la
 * fiche d'un événement Culture. Avec `onPress`, le nom ouvre la fiche de
 * l'organisateur (essai du 2026-12-08), et un chevron le signale.
 */

import React from 'react';
import { View } from 'react-native';

import { espace, fs, rayon } from '../theme';
import { useTheme } from '../useTheme';
import { PressableAnime } from './Animations';
import { teinteAvatar } from './Design';
import { Avatar } from './Elements';
import { Icone } from './Icone';
import { T } from './Texte';

export function BandeOrganisateur({ nom, detail, photo, onPress, children }: {
  nom: string;
  /** Une ligne sous le nom : la ville, le lieu. */
  detail?: string;
  photo: string | null;
  /** Ouvre la fiche de l'organisateur. */
  onPress?: () => void;
  /** Les boutons, rangés sur une ligne sous le nom. */
  children?: React.ReactNode;
}) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.blanc, borderRadius: rayon.carte, padding: espace.carte, gap: 14 }}>
      <PressableAnime
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'link' : undefined}
        accessibilityLabel={`Organisé par ${nom}${detail ? `, ${detail}` : ''}`}
        accessibilityHint={onPress ? 'Ouvre la fiche du lieu' : undefined}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
      >
        <Avatar photo={photo} prenom={nom} taille={48} fond={teinteAvatar(nom)} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T taille={fs[2]} couleur={c.gris}>Organisé par</T>
          <T taille={fs[5]} poids={700} numberOfLines={1}>{nom}</T>
          {detail ? <T taille={fs[3]} couleur={c.gris} numberOfLines={1}>{detail}</T> : null}
        </View>
        {onPress ? <Icone nom="chevron-d" taille={18} couleur={c.gris} /> : null}
      </PressableAnime>
      {children ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{children}</View> : null}
    </View>
  );
}
