/**
 * Le panneau Filtres d'Explorer (retour du 4 décembre 2026).
 *
 * Avant, il ne proposait que des styles de musique, qui ne disent rien d'un
 * bar ou d'un resto. Chaque type de lieu a maintenant ses filtres :
 *  - Bars   : le thème (bar rock, pub, cocktails...) ;
 *  - Boîtes : la musique, comme avant ;
 *  - Restos : la cuisine (italien, burger...).
 *
 * Sur « Tout » (et « Pour moi »), les trois parties se suivent, dans cet
 * ordre, chacune en rangée qui défile de côté. Sur un onglet de lieu, seule
 * sa partie s'affiche. Le choix reste en brouillon jusqu'à « Appliquer ».
 */

import React from 'react';
import { ScrollView, Text, View } from 'react-native';

import type { OptionFiltre } from '../api';
import { fixe, fs, hauteurBouton, rayon, sans } from '../theme';
import { useTheme } from '../useTheme';
import { PressableAnime } from './Animations';
import { Feuille } from './Feuille';
import { Icone } from './Icone';
import { T } from './Texte';

export type ChoixFiltres = { ambiance: string; musique: string };

type Partie = { cle: 'bar' | 'boite' | 'resto'; titre: string; champ: keyof ChoixFiltres; options: OptionFiltre[] };

/** Les parties à montrer pour un type de lieu sélectionné. */
export function partiesPourType(type: string, catalogues: { themesBar: OptionFiltre[]; musiques: OptionFiltre[]; typesResto: OptionFiltre[] }): Partie[] {
  const toutes: Partie[] = [
    { cle: 'bar', titre: 'Bars', champ: 'ambiance', options: catalogues.themesBar },
    { cle: 'boite', titre: 'Boîtes', champ: 'musique', options: catalogues.musiques },
    { cle: 'resto', titre: 'Restos', champ: 'ambiance', options: catalogues.typesResto },
  ];
  const visibles = type === 'bar' || type === 'boite' || type === 'resto' ? toutes.filter((p) => p.cle === type) : toutes;
  return visibles.filter((p) => p.options.length > 0);
}

/** Combien de filtres sont actifs (le compteur de la chip « Filtres »). */
export function nbFiltres(choix: ChoixFiltres) {
  return (choix.ambiance ? 1 : 0) + (choix.musique ? 1 : 0);
}

export function PanneauFiltresExplorer({ visible, onClose, type, themesBar, musiques, typesResto, valeur, onAppliquer, accent }: {
  visible: boolean;
  onClose: () => void;
  /** L'onglet de lieu choisi dans Explorer (all, pour-moi, bar, boite, resto). */
  type: string;
  themesBar: OptionFiltre[];
  musiques: OptionFiltre[];
  typesResto: OptionFiltre[];
  valeur: ChoixFiltres;
  onAppliquer: (choix: ChoixFiltres) => void;
  accent: string;
}) {
  const { c } = useTheme();
  const [brouillon, setBrouillon] = React.useState(valeur);
  const [vu, setVu] = React.useState(visible);
  if (visible !== vu) {
    setVu(visible);
    if (visible) setBrouillon(valeur);
  }

  const parties = partiesPourType(type, { themesBar, musiques, typesResto });

  // Un thème de bar et une cuisine sont tous deux une « ambiance » : en
  // choisir une remplace l'autre. Retoucher l'option active la retire.
  const basculer = (champ: keyof ChoixFiltres, code: string) =>
    setBrouillon((b) => ({ ...b, [champ]: b[champ] === code ? '' : code }));

  return (
    <Feuille visible={visible} onClose={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <T taille={24} poids={700} accessibilityRole="header" style={{ letterSpacing: -0.03 * 24 }}>Filtres</T>
        <PressableAnime onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer les filtres"
          style={{ width: 44, height: 44, borderRadius: rayon.bouton, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <Icone nom="croix" taille={20} couleur={c.noir} />
        </PressableAnime>
      </View>

      {parties.map((p) => (
        <View key={p.cle} style={{ marginBottom: 22 }}>
          <T taille={fs[2]} poids={600} couleur={c.gris} style={{ textTransform: 'uppercase', letterSpacing: 0.06 * fs[2], marginBottom: 10 }}>{p.titre}</T>
          {/* Une rangée qui défile de côté : la feuille garde sa hauteur
              même avec les trois parties ouvertes. */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -22 }}
            contentContainerStyle={{ gap: 8, paddingHorizontal: 22 }}
          >
            {p.options.map((o) => {
              const actif = brouillon[p.champ] === o.code;
              return (
                <PressableAnime
                  key={o.code}
                  onPress={() => basculer(p.champ, o.code)}
                  accessibilityRole="radio"
                  accessibilityLabel={`${p.titre} : ${o.libelle}`}
                  accessibilityState={{ selected: actif }}
                  style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderRadius: rayon.bouton, backgroundColor: actif ? c.noir : c.surface2 }}
                >
                  <Text style={{ fontFamily: sans(500), fontSize: fs[5], color: actif ? c.surEncre : c.noir }}>{o.libelle}</Text>
                </PressableAnime>
              );
            })}
          </ScrollView>
        </View>
      ))}

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 2 }}>
        {nbFiltres(brouillon) > 0 ? (
          <PressableAnime
            onPress={() => setBrouillon({ ambiance: '', musique: '' })}
            accessibilityRole="button"
            style={{ minHeight: hauteurBouton.plein, paddingHorizontal: 18, borderRadius: rayon.bouton, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontFamily: sans(600), fontSize: fs[5], color: c.noir }}>Effacer</Text>
          </PressableAnime>
        ) : null}
        <PressableAnime
          onPress={() => { onAppliquer(brouillon); onClose(); }}
          accessibilityRole="button"
          style={{ flex: 1, minHeight: hauteurBouton.plein, borderRadius: rayon.bouton, backgroundColor: accent, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontFamily: sans(700), fontSize: fs[5] + 1, color: fixe.blanc }}>Appliquer</Text>
        </PressableAnime>
      </View>
    </Feuille>
  );
}
