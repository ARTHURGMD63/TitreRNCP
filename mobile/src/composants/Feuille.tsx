/**
 * La feuille modale du site (.modal-overlay + .modal-sheet).
 *
 * Un voile rgba(17,17,22,.45) qui apparaît en fondu, et la feuille qui
 * monte du bas en 300 ms ease-out (refonte 2026-11) : surface, rayon 28 en
 * haut, poignée, 90 % de la hauteur au plus. Un toucher sur le voile la
 * ferme, comme un clic à côté sur le site. Elle passe au-dessus de tout,
 * barre d'onglets comprise.
 *
 * Elle n'est plus une Modal native : elle se dessine dans <HoteFeuilles>,
 * une couche posée à la racine de l'application, au-dessus de la pile
 * d'écrans. Sur iOS, une Modal ne s'ouvre pas tant qu'une autre est encore
 * présentée ou en train de partir ; à l'inscription, École et Promo restaient
 * muets après le choix de la date de naissance (essai sur iPhone du
 * 2026-12-08). Une couche ordinaire n'a pas cette limite : deux feuilles
 * peuvent se suivre, ou s'empiler, sans attente.
 *
 * La poignée se glisse aussi vers le bas pour refermer, au doigt : un
 * PanResponder (natif à React Native, pas de dépendance de plus) suit le
 * tracé vertical sur la poignée seule — jamais sur le contenu défilable, pour
 * ne jamais entrer en conflit avec le défilement de la feuille elle-même.
 */

import React, { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, KeyboardAvoidingView, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fixe, rayon } from '../theme';
import { useTheme } from '../useTheme';
import { useMouvementReduit } from './Animations';

// ─── La couche des feuilles ─────────────────────────────────────────────────

type Hote = { poser: (id: string, noeud: React.ReactNode | null) => void };

const ContexteHote = createContext<Hote | null>(null);

/**
 * À poser une fois, à la racine, sous les fournisseurs de thème et de session
 * et au-dessus de la navigation. Le toast reste dessiné après elle, donc
 * au-dessus des feuilles (z-index 300 contre 200 sur le site).
 */
export function HoteFeuilles({ children }: { children: React.ReactNode }) {
  const [noeuds, setNoeuds] = useState<ReadonlyMap<string, React.ReactNode>>(() => new Map());

  const poser = useCallback((id: string, noeud: React.ReactNode | null) => {
    setNoeuds((avant) => {
      if (noeud === null && !avant.has(id)) return avant;
      const apres = new Map(avant);
      if (noeud === null) apres.delete(id);
      else apres.set(id, noeud);
      return apres;
    });
  }, []);
  const valeur = useMemo(() => ({ poser }), [poser]);
  const ouverte = noeuds.size > 0;

  return (
    <ContexteHote.Provider value={valeur}>
      {/* Pendant qu'une feuille est ouverte, TalkBack ne lit plus l'écran
          dessous (VoiceOver s'arrête déjà à accessibilityViewIsModal). */}
      <View style={{ flex: 1 }} importantForAccessibility={ouverte ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {/* Dans l'ordre d'ouverture : la dernière ouverte passe au-dessus. */}
      {[...noeuds].map(([id, noeud]) => <React.Fragment key={id}>{noeud}</React.Fragment>)}
    </ContexteHote.Provider>
  );
}

// ─── La feuille ─────────────────────────────────────────────────────────────

type Props = {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
};

// Refonte 2026-11 : montée en 300 ms ease-out, voile rgba(17,17,22,.45).
// La descente accélère (ease-in) et dure moins : un panneau qu'on renvoie
// doit partir, pas freiner en bas de l'écran.
const courbe = Easing.out(Easing.cubic);
const courbeSortie = Easing.in(Easing.cubic);

export function Feuille({ visible, onClose, children }: Props) {
  const { c } = useTheme();
  const hote = useContext(ContexteHote);
  const id = useId();
  const reduit = useMouvementReduit();
  const { height } = useWindowDimensions();
  const bas = useSafeAreaInsets().bottom;

  // Vrai de l'ouverture jusqu'à la fin de la descente : la feuille reste
  // dessinée le temps de l'animation de fermeture. Elle l'est aussi dès que
  // `visible` passe à vrai, sans attendre cet état (voir `dessinee`).
  const [monte, setMonte] = useState(visible);
  if (visible && !monte) setMonte(true);
  const dessinee = visible || monte;
  const [voile] = useState(() => new Animated.Value(0));
  const [glisse] = useState(() => new Animated.Value(height));
  // Décalage du glissé au doigt, ajouté à `glisse` : les deux animations
  // (ouverture/fermeture programmée, et geste) ne se marchent jamais dessus.
  const [arrache] = useState(() => new Animated.Value(0));
  // Le PanResponder (ci-dessous) est créé une seule fois et doit toujours
  // appeler le dernier `onClose` reçu : le ref se met à jour dans un effet,
  // jamais pendant le rendu lui-même.
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (visible) {
      voile.setValue(0);
      glisse.setValue(height);
      arrache.setValue(0);
      Animated.parallel([
        Animated.timing(voile, { toValue: 1, duration: reduit ? 0 : 220, useNativeDriver: true }),
        Animated.timing(glisse, { toValue: 0, duration: reduit ? 0 : 300, easing: courbe, useNativeDriver: true }),
      ]).start();
      return;
    }
    // Retirée seulement au bout de la descente : une réouverture en pleine
    // descente interrompt l'animation (finished = false) et la garde. Pendant
    // la descente, la couche laisse passer les touchers (pointerEvents).
    Animated.parallel([
      Animated.timing(voile, { toValue: 0, duration: reduit ? 0 : 200, useNativeDriver: true }),
      Animated.timing(glisse, { toValue: height, duration: reduit ? 0 : 220, easing: courbeSortie, useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (finished) setMonte(false);
    });
  }, [visible, height, voile, glisse, arrache, reduit]);

  // Le bouton retour d'Android ferme la feuille ouverte la plus récente
  // (les écouteurs passent du dernier inscrit au premier).
  useEffect(() => {
    if (!visible) return;
    const abonnement = BackHandler.addEventListener('hardwareBackPress', () => {
      onCloseRef.current();
      return true;
    });
    return () => abonnement.remove();
  }, [visible]);

  // Glisser la poignée vers le bas referme la feuille — au-delà d'un seuil de
  // distance ou de vitesse, comme un tiroir qu'on lâche en plein mouvement.
  // PanResponder est une API impérative : ses callbacks ne s'exécutent
  // jamais pendant le rendu, seulement sur un geste réel — la règle ne le
  // sait pas et signale à tort la fermeture sur onCloseRef.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 4 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_e, g) => { if (g.dy > 0) arrache.setValue(g.dy); },
    onPanResponderRelease: (_e, g) => {
      if (g.dy > 120 || g.vy > 0.8) {
        onCloseRef.current();
      } else {
        Animated.spring(arrache, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
      }
    },
    onPanResponderTerminate: () => {
      Animated.spring(arrache, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
    },
  }));

  const noeud = dessinee ? (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal pointerEvents={visible ? 'auto' : 'none'}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: voile }]}>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer" style={{ flex: 1 }}>
              <View style={{ flex: 1, backgroundColor: fixe.voile }} />
            </Pressable>
          </Animated.View>
          <Animated.View
            style={{
              maxHeight: height * 0.9, backgroundColor: c.blanc,
              borderTopLeftRadius: rayon.panneau, borderTopRightRadius: rayon.panneau,
              transform: [{ translateY: Animated.add(glisse, arrache) }],
            }}
          >
            <View {...pan.panHandlers} accessibilityLabel="Glisser vers le bas pour fermer" style={{ paddingTop: 12, paddingBottom: 6 }}>
              <View style={{ width: 40, height: 5, backgroundColor: c.line2, borderRadius: 99, alignSelf: 'center' }} />
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 36 + bas }}
            >
              {children}
            </ScrollView>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </View>
  ) : null;

  // Le contenu est remis à la couche à chaque rendu : la feuille suit l'état
  // de l'écran qui l'ouvre comme si elle y était dessinée.
  useLayoutEffect(() => {
    hote?.poser(id, noeud);
  });
  useEffect(() => () => hote?.poser(id, null), [hote, id]);

  // Hors de la couche (jamais le cas dans l'application), sur place.
  return hote ? null : noeud;
}
