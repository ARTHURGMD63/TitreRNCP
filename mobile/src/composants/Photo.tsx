/**
 * Une photo venue du serveur (avatar, couverture de lieu, photo de soirée).
 *
 * expo-image plutôt que l'Image de React Native : cache disque en plus du
 * cache mémoire (une photo vue hier ne se retélécharge pas, ni sur iOS ni
 * sur Android), réduction à la taille affichée, et pas de scintillement au
 * retour sur un écran. `recyclingKey` évite qu'une carte recyclée par une
 * liste virtualisée montre un instant la photo de la précédente.
 */
import React from 'react';
import { Image, type ImageStyle } from 'expo-image';
import type { StyleProp } from 'react-native';

export function Photo({ uri, style, accessibilityLabel, onError, contentFit = 'cover' }: {
  uri: string | null | undefined;
  style: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
  onError?: () => void;
  contentFit?: 'cover' | 'contain';
}) {
  return (
    <Image
      source={uri ? { uri } : null}
      recyclingKey={uri ?? null}
      cachePolicy="memory-disk"
      contentFit={contentFit}
      transition={120}
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      onError={onError}
      style={style}
    />
  );
}
