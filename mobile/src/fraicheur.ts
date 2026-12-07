/**
 * Recharger un écran à son retour, mais seulement quand c'est utile
 * (listes.ts : aRecharger).
 */
import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';

import { aRecharger, versionEcritures, type DernierChargement } from './listes';

/**
 * Comme `useFocusEffect(() => charger())`, sans recharger à chaque passage
 * d'un onglet à l'autre : seulement au premier affichage, quand `charger`
 * change (un filtre a bougé), après une écriture, ou passé une minute.
 */
export function useChargementAuRetour(charger: () => unknown, ageMax?: number): void {
  const dernier = useRef<DernierChargement>(null);
  const precedent = useRef<(() => unknown) | null>(null);
  useFocusEffect(useCallback(() => {
    const maintenant = Date.now();
    const version = versionEcritures();
    if (precedent.current !== charger || aRecharger(dernier.current, maintenant, version, ageMax)) {
      precedent.current = charger;
      dernier.current = { le: maintenant, version };
      void charger();
    }
  }, [charger, ageMax]));
}
