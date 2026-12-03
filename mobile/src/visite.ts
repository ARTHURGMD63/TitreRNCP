/**
 * Les écrans de formulaire et de scan de l'espace pro sont des onglets
 * masqués : expo-router les garde montés d'une ouverture à l'autre (un
 * `router.push` y devient un simple saut d'onglet). Sans remise à zéro, la
 * création d'un événement s'ouvrait pré-remplie avec le précédent, et le
 * scanner gardait le résultat — et la caméra allumée — de la soirée d'avant.
 *
 * `useVisite()` donne à l'écran un `visible` (faux hors focus : rien n'est
 * rendu, la caméra est démontée) et une `cle` qui change à chaque nouvelle
 * visite, à poser en `key` sur le contenu pour le remonter à neuf.
 */
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

export function useVisite(): { visible: boolean; cle: number } {
  const [etat, setEtat] = useState({ visible: false, cle: 0 });
  useFocusEffect(useCallback(() => {
    setEtat((e) => ({ visible: true, cle: e.cle + 1 }));
    return () => setEtat((e) => ({ ...e, visible: false }));
  }, []));
  return etat;
}
