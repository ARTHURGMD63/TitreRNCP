/**
 * La feuille modale du site (.modal-overlay + .modal-sheet).
 *
 * Un voile rgba(17,17,22,.45) qui apparaît en fondu, et la feuille qui
 * monte du bas en 300 ms ease-out (refonte 2026-11) : surface, rayon 28 en
 * haut, poignée, 90 % de la hauteur au plus. Un toucher sur le voile la
 * ferme, comme un clic à côté sur le site. Elle passe au-dessus de tout,
 * barre d'onglets comprise.
 *
 * La poignée se glisse aussi vers le bas pour refermer, au doigt : un
 * PanResponder (natif à React Native, pas de dépendance de plus) suit le
 * tracé vertical sur la poignée seule — jamais sur le contenu défilable, pour
 * ne jamais entrer en conflit avec le défilement de la feuille elle-même.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fixe, rayon } from '../theme';
import { useTheme } from '../useTheme';
import { useMouvementReduit } from './Animations';
import { VueToast } from './Toast';

type Props = {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /**
   * Appelé une fois la feuille entièrement partie (animation finie, Modal
   * retirée). Ce qui fait apparaître un nouvel écran ou une autre feuille
   * doit attendre ce moment : sur iOS, une Modal montée pendant qu'une autre
   * est encore présentée ne s'ouvre plus jamais (voir ChampDate).
   */
  onFerme?: () => void;
};

// Refonte 2026-11 : montée en 300 ms ease-out, voile rgba(17,17,22,.45).
// La descente accélère (ease-in) et dure moins : un panneau qu'on renvoie
// doit partir, pas freiner en bas de l'écran.
const courbe = Easing.out(Easing.cubic);
const courbeSortie = Easing.in(Easing.cubic);

export function Feuille({ visible, onClose, children, onFerme }: Props) {
  const { c } = useTheme();
  const reduit = useMouvementReduit();
  const { height } = useWindowDimensions();
  const bas = useSafeAreaInsets().bottom;

  // La Modal reste montée le temps de l'animation de fermeture.
  const [monte, setMonte] = useState(visible);
  const [precedent, setPrecedent] = useState(visible);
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

  const onFermeRef = useRef(onFerme);
  useEffect(() => { onFermeRef.current = onFerme; }, [onFerme]);

  // Fermeture complète, signalée une seule fois. iOS : quand la Modal a fini
  // de disparaître (onDismiss, plus bas), avec un filet d'une demi-seconde si
  // l'événement ne venait pas — une date validée ne doit jamais se perdre.
  // Ailleurs, dès qu'elle est démontée.
  const etaitMonte = useRef(monte);
  const fermeSignale = useRef(true);
  const signalerFerme = useRef(() => {
    if (fermeSignale.current) return;
    fermeSignale.current = true;
    onFermeRef.current?.();
  });
  useEffect(() => {
    let filet: ReturnType<typeof setTimeout> | null = null;
    if (monte) {
      fermeSignale.current = false;
    } else if (etaitMonte.current) {
      if (Platform.OS === 'ios') filet = setTimeout(() => signalerFerme.current(), 500);
      else signalerFerme.current();
    }
    etaitMonte.current = monte;
    return () => { if (filet) clearTimeout(filet); };
  }, [monte]);

  // Ouverture : la Modal se monte avant que l'animation ne commence.
  if (visible !== precedent) {
    setPrecedent(visible);
    if (visible) setMonte(true);
  }

  useEffect(() => {
    if (visible) {
      voile.setValue(0);
      glisse.setValue(height);
      arrache.setValue(0);
      Animated.parallel([
        Animated.timing(voile, { toValue: 1, duration: reduit ? 0 : 220, useNativeDriver: true }),
        Animated.timing(glisse, { toValue: 0, duration: reduit ? 0 : 300, easing: courbe, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(voile, { toValue: 0, duration: reduit ? 0 : 200, useNativeDriver: true }),
        Animated.timing(glisse, { toValue: height, duration: reduit ? 0 : 220, easing: courbeSortie, useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) setMonte(false);
      });
    }
  }, [visible, height, voile, glisse, arrache, reduit]);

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

  return (
    <Modal visible={monte} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent
      onDismiss={Platform.OS === 'ios' ? () => signalerFerme.current() : undefined}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Animated.View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: voile }}>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer" style={{ flex: 1 }}>
              <View style={{ flex: 1, backgroundColor: fixe.voile }} />
            </Pressable>
          </Animated.View>
          <Animated.View
            accessibilityViewIsModal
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
      <VueToast />
    </Modal>
  );
}
