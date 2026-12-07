/**
 * Racine de l'application : polices, thème, session, toast, et la garde
 * d'authentification.
 *
 * C'est l'équivalent d'auth_check.php — le point unique par lequel tout
 * passe. Une application ne « redirige » pas : elle n'affiche simplement pas
 * les écrans auxquels on n'a pas droit. `Stack.Protected` est déclaratif :
 * une route dont la garde est fausse n'est jamais montée, donc jamais rendue
 * sans ses données.
 *
 *  - déconnecté : connexion, inscription, mot de passe oublié ;
 *  - étudiant qui vient de s'inscrire : l'accueil (onboarding.php) ;
 *  - étudiant : les onglets et les fiches ;
 *  - partenaire : son propre groupe d'onglets, natif — voir (partenaire)/ ;
 *  - admin : idem, plus léger — voir (admin)/. Les pages les plus lourdes
 *    (CRM, finances, tableau de bord fondateurs) restent sur le site.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
// Refonte 2026-11 : une seule police, Onest, sur toute l'application.
import { Onest_400Regular, Onest_500Medium, Onest_600SemiBold, Onest_700Bold } from '@expo-google-fonts/onest';

import { FournisseurSession, useSession } from '../session';
import { FournisseurTheme, useTheme } from '../useTheme';
import { useMouvementReduit } from '../composants/Animations';
import { FournisseurToast } from '../composants/Toast';
import { IntroSplash } from '../composants/IntroSplash';
import { FeuilleInscritsGlobale } from '../composants/Inscrits';
import { Ecran, Erreur } from '../composants/Ecran';
import { MiseAJourRequise } from '../composants/MiseAJourRequise';
import { PropositionNotifications } from '../composants/ReglagesNotifications';
import { surMiseAJourRequise } from '../api';
import { configurerNotifications, ecouterOuvertures } from '../notifications';
import { installerSuiviErreurs, signalerErreurRattrapee } from '../suiviErreurs';
import { fixe } from '../theme';

// Les plantages non rattrapés sont signalés au serveur (anonymement).
installerSuiviErreurs();

// Notifications : affichage au premier plan et canaux Android. Aucune
// permission n'est demandée ici (voir notifications.ts).
configurerNotifications();

/**
 * Le filet de la racine (convention expo-router) : une donnée inattendue qui
 * fait planter un écran affiche ce message et « Réessayer », au lieu de
 * fermer l'application. L'erreur est signalée une fois au serveur
 * (erreur_app.php), anonymement.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    signalerErreurRattrapee(error);
  }, [error]);
  return (
    <SafeAreaProvider>
      <FournisseurTheme>
        <Ecran avecBarre={false}>
          <Erreur message="Une erreur est survenue." onReessayer={() => void retry()} />
        </Ecran>
      </FournisseurTheme>
    </SafeAreaProvider>
  );
}

// L'écran de lancement (fond basalte, les deux anneaux) reste affiché tant
// que l'application n'est pas prête : polices chargées ET session tranchée.
// Sans cela on voyait, entre les deux, un écran vide puis un rond de
// chargement.
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ fade: true, duration: 300 });

function Navigation() {
  const { profil, nouveau, erreurLancement, reessayerLancement } = useSession();
  const { c, sombre } = useTheme();
  const reduit = useMouvementReduit();
  // Une fois la session tranchée, l'écran natif cède la place à cette
  // arrivée animée (voir IntroSplash) plutôt que de sauter cash sur l'écran
  // réel — déjà monté dessous, prêt à apparaître sous le fondu. Rejouée à
  // chaque lancement complet : `Navigation` ne remonte qu'à un vrai démarrage
  // de l'application (fermée puis rouverte), jamais à un simple retour au
  // premier plan.
  const [introVisible, setIntroVisible] = useState(true);

  useEffect(() => {
    if (profil !== undefined || erreurLancement) SplashScreen.hideAsync().catch(() => {});
  }, [profil, erreurLancement]);
  const finIntro = useCallback(() => setIntroVisible(false), []);

  // Le toucher d'une notification ouvre sa page — une fois connecté
  // seulement : déconnecté, aucune de ces pages n'existe.
  const connecte = !!profil;
  useEffect(() => {
    if (!connecte) return;
    return ecouterOuvertures((route) => router.push(route as never));
  }, [connecte]);

  // Session pas encore vérifiée : l'écran de lancement natif couvre encore
  // l'attente.
  if (profil === undefined) {
    if (erreurLancement) {
      return (
        <Ecran avecBarre={false}>
          <Erreur message={erreurLancement} onReessayer={reessayerLancement} />
        </Ecran>
      );
    }
    return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  }

  const etudiant   = profil?.type === 'etudiant';
  const partenaire = profil?.type === 'partenaire';
  const admin      = profil?.type === 'admin';
  // « Réduire les animations » : les écrans poussés s'affichent sans glisser.
  const glisse = reduit ? 'none' : 'slide_from_right';

  return (
    <>
      <StatusBar style={sombre ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'none' }}>
        <Stack.Protected guard={profil === null}>
          <Stack.Screen name="login" />
          <Stack.Screen name="inscription" />
          <Stack.Screen name="mot-de-passe" />
        </Stack.Protected>

        <Stack.Protected guard={etudiant && nouveau}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>

        <Stack.Protected guard={etudiant && !nouveau}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="evenement/[id]" />
          <Stack.Screen name="creneau/[id]" />
          <Stack.Screen name="culture/[id]" />
          <Stack.Screen name="etudiant/[id]" />
          <Stack.Screen name="avis/[id]" />
          <Stack.Screen name="profil/modifier" options={{ animation: glisse }} />
          <Stack.Screen name="bloques" options={{ animation: glisse }} />
          <Stack.Screen name="historique" options={{ animation: glisse }} />
        </Stack.Protected>

        <Stack.Protected guard={partenaire}>
          <Stack.Screen name="(partenaire)" />
        </Stack.Protected>

        <Stack.Protected guard={admin}>
          <Stack.Screen name="(admin)" />
        </Stack.Protected>

        {/* Les textes légaux se lisent avant comme après la connexion. */}
        <Stack.Screen name="legal/[page]" />

        <Stack.Protected guard={(etudiant && !nouveau) || partenaire}>
          <Stack.Screen name="compte" options={{ animation: glisse }} />
          <Stack.Screen name="supprimer-compte" />
        </Stack.Protected>
      </Stack>
      {/* La liste des inscrits d'un événement, ouverte depuis n'importe quelle carte. */}
      {etudiant && !nouveau ? <FeuilleInscritsGlobale /> : null}
      {introVisible ? <IntroSplash onTermine={finIntro} /> : null}
      {/* Une fois connecté, et une seule fois par téléphone : la proposition
          d'activer les notifications (voir notifications.ts). */}
      {(etudiant && !nouveau) || partenaire || admin ? <PropositionNotifications pret={!introVisible} /> : null}
    </>
  );
}

/**
 * La version minimale : dès qu'une réponse du serveur dit « mise à jour
 * requise » (426), toute l'application cède la place à l'écran bloquant
 * (constat ARC-02). Rien ne le referme : seule une nouvelle version, donc un
 * nouveau lancement, le fait disparaître.
 */
function GardeVersion({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => surMiseAJourRequise((m) => setMessage((avant) => avant ?? m)), []);
  if (message !== null) return <MiseAJourRequise message={message} />;
  return <>{children}</>;
}

function Polices({ children }: { children: React.ReactNode }) {
  const [pretes] = useFonts({
    Onest_400Regular, Onest_500Medium, Onest_600SemiBold, Onest_700Bold,
  });
  // Sans ses polices, l'écran s'afficherait une fraction de seconde en
  // police système puis sauterait : l'écran de lancement reste affiché.
  if (!pretes) return <View style={{ flex: 1, backgroundColor: fixe.basalte }} />;
  return <>{children}</>;
}

export default function Racine() {
  return (
    <SafeAreaProvider>
      <Polices>
        <FournisseurTheme>
          <FournisseurSession>
            <FournisseurToast>
              <GardeVersion>
                <Navigation />
              </GardeVersion>
            </FournisseurToast>
          </FournisseurSession>
        </FournisseurTheme>
      </Polices>
    </SafeAreaProvider>
  );
}
