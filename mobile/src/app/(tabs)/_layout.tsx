/**
 * Les onglets, dans l'ordre et avec les libellés du site : Explorer,
 * Personnes, Sport, Pass, Moi — dessinés par la barre flottante de la
 * charte. Personnes n'a pas d'onglet propre sur le site (explore.php le
 * propose en sélecteur en haut d'Explorer) ; ici il en a un, plus facile à
 * retrouver qu'une bascule cachée dans un autre écran.
 *
 * Notifications, Classement et Abonnements vivent ici aussi, sans onglet
 * propre : sur le site ces pages gardent la barre du bas, et c'est ce qui
 * permet de la garder ici.
 */

import { Tabs } from 'expo-router';

import { BarreOnglets } from '../../composants/BarreOnglets';
import { useTheme } from '../../useTheme';

export default function Onglets() {
  const { c } = useTheme();

  return (
    <Tabs
      tabBar={(props) => <BarreOnglets {...props} />}
      // Les onglets sont tous montés (donc chargés) dès l'ouverture plutôt
      // qu'à la première visite, qui affichait sinon un écran de chargement.
      // Pas de transition entre les onglets : l'écran change d'un coup.
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg }, animation: 'none', lazy: false }}
    >
      <Tabs.Screen name="index" options={{ title: 'Explorer' }} />
      <Tabs.Screen name="personnes" options={{ title: 'Personnes' }} />
      <Tabs.Screen name="squads" options={{ title: 'Sport' }} />
      <Tabs.Screen name="wallet" options={{ title: 'Pass' }} />
      <Tabs.Screen name="moi" options={{ title: 'Moi' }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="classement" options={{ href: null }} />
      <Tabs.Screen name="abonnements" options={{ href: null }} />
      {/* lazy: true à part des autres — une MapView native est trop lourde
          pour se monter au lancement chez qui n'ouvre jamais la carte. */}
      <Tabs.Screen name="carte" options={{ href: null, lazy: true }} />
      {/* Onglet Culture : indépendant d'Explorer et de Sport. */}
      <Tabs.Screen name="culture" options={{ title: 'Culture' }} />
    </Tabs>
  );
}
