/**
 * Scan des pass à l'entrée — la modale de partenaire/dashboard.php, en
 * plein écran natif.
 *
 * Un scan à la fois. Le résultat d'un pass reconnu reste affiché tant que
 * l'accueil n'a pas appuyé sur « Scanner le suivant » : photo, nom, prénom,
 * date de naissance et âge, école, numéro de billet — de quoi comparer avec
 * la pièce d'identité. Vert : entrée validée ; rouge : âge insuffisant ;
 * orange : déjà scanné (avec l'heure). Un QR étranger ou une panne réseau
 * ne donne qu'un message bref, et la caméra repart seule.
 *
 * La pastille en haut compte les entrées (« 12/40 ») et ouvre la liste de
 * TOUS les inscrits, cochés au fur et à mesure des scans : c'est elle qui
 * répond à « qui est déjà entré ce soir ».
 *
 * « Valider manuellement » (feuille dédiée) cherche parmi les inscrits pas
 * encore check-in de CET événement et les valide sans scan — pour quand le
 * QR code ne marche pas (lumière, code abîmé, plusieurs soirées le même
 * soir). Voir api/v1/partenaire_invites.php et le paramètre inscription_id
 * de api/v1/partenaire_scan.php.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, ErreurApi, type InscritScan, type PersonneCheckin, type PersonneScannee } from '../../api';
import { Bouton } from '../../composants/Bouton';
import { teinteAvatar } from '../../composants/Design';
import { Avatar } from '../../composants/Elements';
import { Feuille } from '../../composants/Feuille';
import { Icone } from '../../composants/Icone';
import { Display, T } from '../../composants/Texte';
import { ajouterCheckin, delaiResultatScan, heureEntree, ligneNaissance, lireCodePass, lireIdEvenement, marquerPresent, MESSAGE_QR_ETRANGER, messageEchecScan, personneRefuseeAge, retirerInvite } from '../../regles';
import { DELAI_RECHERCHE, libelleVoirPlus, PAS_LISTE, plafondSuivant, tranche } from '../../reglesPro';
import { useToast } from '../../composants/Toast';
import { confirmer } from '../../confirmer';
import { useJeton } from '../../session';
import { useVisite } from '../../visite';
import { fixe, fs, lh, rayon, sans } from '../../theme';
import { useTheme } from '../../useTheme';

type Personne = PersonneScannee;

/** Ce que l'écran garde affiché après un pass reconnu, jusqu'à « Scanner le suivant ». */
type Resultat = { genre: 'valide' | 'refuse' | 'deja'; personne: Personne; message: string };

const STYLES_RESULTAT = {
  valide: { fond: '#E3F6EC', bord: '#1E9E5A', encre: '#137A44', icone: 'valide', titre: 'ENTRÉE VALIDÉE' },
  refuse: { fond: '#FFE3E8', bord: '#D21F3C', encre: '#A3132B', icone: 'interdit', titre: 'ENTRÉE REFUSÉE' },
  deja: { fond: '#FFF1DC', bord: '#E08A00', encre: '#9A5B00', icone: 'horloge', titre: 'DÉJÀ SCANNÉ' },
} as const;

export default function ScanPassRoute() {
  const { evenementId } = useLocalSearchParams<{ evenementId?: string }>();
  const { visible, cle } = useVisite();
  return visible ? <ScanPass key={`${evenementId ?? 'nouveau'}-${cle}`} /> : null;
}

function ScanPass() {
  // Les feuilles (liste, validation manuelle) suivent le thème ; l'écran
  // caméra, lui, reste sombre.
  const { c } = useTheme();
  const jeton = useJeton();
  const { top, bottom } = useSafeAreaInsets();
  const { evenementId } = useLocalSearchParams<{ evenementId: string }>();
  // null : adresse sans événement valable. L'écran d'erreur s'affiche plus
  // bas, une fois tous les hooks appelés (constat BUG-07).
  const idEvenement = lireIdEvenement(evenementId);
  const [permission, demanderPermission] = useCameraPermissions();

  const toast = useToast();

  const [messageEchec, setMessageEchec] = useState<string | null>(null);
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [checkins, setCheckins] = useState<PersonneCheckin[]>([]);
  // Tous les inscrits, cochés au fil des scans.
  const [inscrits, setInscrits] = useState<InscritScan[]>([]);
  const [listeOuverte, setListeOuverte] = useState(false);
  const enTraitement = useRef(false);
  // Le dernier code lu et l'instant de la reprise : le pass encore dans le
  // cadre après « Scanner le suivant » ne doit pas être relu aussitôt (la
  // carte verte devenait « Déjà scanné » pour la même personne).
  const dernierCode = useRef<{ code: string; reprise: number }>({ code: '', reprise: 0 });
  // La reprise après un résultat : annulée si l'écran se ferme avant, pour ne
  // pas modifier l'état d'un écran démonté.
  const reprise = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (reprise.current) clearTimeout(reprise.current); }, []);

  // ── Validation manuelle : quand le scan ne fonctionne pas ──
  const [manuelOuvert, setManuelOuvert] = useState(false);
  const [rechercheManuelle, setRechercheManuelle] = useState('');
  const [invitesManuels, setInvitesManuels] = useState<{ inscription_id: number; prenom: string; nom: string; ecole: string | null; promo: string | null; photo_url: string | null }[] | null>(null);
  const [validationEnCours, setValidationEnCours] = useState<number | null>(null);
  // La liste des inscrits (pastille) : 50 lignes, puis « Voir plus ».
  const [plafondListe, setPlafondListe] = useState(PAS_LISTE);

  // Une requête par frappe arrivait dans le désordre : « Mar » répondu après
  // « Martin » remplaçait le bon résultat. La recherche part après une pause
  // de frappe, et seule la réponse du dernier appel est gardée.
  const derniereRecherche = useRef(0);
  const pauseRecherche = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (pauseRecherche.current) clearTimeout(pauseRecherche.current); }, []);

  const chercherInvites = useCallback(async (q: string) => {
    if (idEvenement === null) return;
    if (pauseRecherche.current) clearTimeout(pauseRecherche.current);
    const numero = ++derniereRecherche.current;
    try {
      const rep = await api.partenaireInvites(jeton, idEvenement, q || undefined);
      if (numero === derniereRecherche.current) setInvitesManuels(rep.invites);
    } catch {
      if (numero === derniereRecherche.current) setInvitesManuels([]);
    }
  }, [jeton, idEvenement]);

  function chercherApresPause(q: string) {
    if (pauseRecherche.current) clearTimeout(pauseRecherche.current);
    pauseRecherche.current = setTimeout(() => { pauseRecherche.current = null; void chercherInvites(q); }, DELAI_RECHERCHE);
  }

  async function validerManuellement(invite: { inscription_id: number; prenom: string; nom: string; ecole: string | null; promo: string | null; photo_url: string | null }) {
    if (idEvenement === null || validationEnCours !== null) return;
    // Une entrée validée ne s'annule pas : dans une liste serrée, à la porte,
    // on vérifie le nom avant d'enregistrer.
    const ecole = [invite.ecole, invite.promo].filter(Boolean).join(' · ');
    if (!(await confirmer(`Valider l'entrée de ${invite.prenom} ${invite.nom}${ecole ? ` (${ecole})` : ''} ?`))) return;
    setValidationEnCours(invite.inscription_id);
    try {
      const rep = await api.partenaireScan(jeton, { inscription_id: invite.inscription_id, event_id: idEvenement });
      setCheckins((liste) => ajouterCheckin(liste, { ...rep.personne, checkin_le: new Date().toISOString() }));
      setInscrits((liste) => marquerPresent(liste, invite.inscription_id, rep.checkin_le ?? null));
      setInvitesManuels((liste) => retirerInvite(liste, invite.inscription_id));
      toast(`${rep.personne.prenom} ${rep.personne.nom} validé·e`, 'success');
    } catch (e) {
      toast(e instanceof ErreurApi ? e.message : 'Erreur réseau', 'error');
    } finally {
      setValidationEnCours(null);
    }
  }

  // La liste connue au moment d'ouvrir le scanner, pour CET événement
  // (partenaire_checkins.php) : elle s'enrichit ensuite localement à chaque
  // scan réussi. Avant, l'écran rechargeait tout le tableau de bord, qui ne
  // parle que de la prochaine soirée : scanner pour une autre affichait 0
  // (constat MOB-15). Les entrées déjà connues localement sont gardées si la
  // réponse arrive après un premier scan.
  // Rechargée à chaque ouverture de la liste : un autre téléphone de
  // l'accueil a peut-être scanné entre-temps.
  const chargerListe = useCallback(async () => {
    if (idEvenement === null) return;
    try {
      const rep = await api.partenaireCheckins(jeton, idEvenement);
      setCheckins((locales) => locales.reduceRight((liste, p) => ajouterCheckin(liste, p), rep.checkins));
      if (rep.inscrits) setInscrits(rep.inscrits);
    } catch {
      // La liste se rechargera à la prochaine ouverture.
    }
  }, [jeton, idEvenement]);

  useEffect(() => {
    if (idEvenement === null) return;
    let annule = false;
    api.partenaireCheckins(jeton, idEvenement).then((rep) => {
      if (annule) return;
      setCheckins((locales) => locales.reduceRight((liste, p) => ajouterCheckin(liste, p), rep.checkins));
      if (rep.inscrits) setInscrits(rep.inscrits);
    }).catch(() => {});
    return () => { annule = true; };
  }, [jeton, idEvenement]);

  /** Ferme le résultat et réarme la caméra. */
  function suivant() {
    setResultat(null);
    dernierCode.current.reprise = Date.now();
    enTraitement.current = false;
  }

  const scanner = useCallback(async (resultat: BarcodeScanningResult) => {
    if (enTraitement.current || idEvenement === null) return;
    enTraitement.current = true;

    // Un QR code qui n'est pas un pass (menu, site, code abîmé) est écarté
    // ici, sans appel : le refus est immédiat, même sans réseau.
    const code = lireCodePass(resultat.data);
    if (code && code === dernierCode.current.code && Date.now() - dernierCode.current.reprise < 4000) {
      enTraitement.current = false;
      return;
    }
    if (code) dernierCode.current = { code, reprise: Number.POSITIVE_INFINITY };
    if (!code) {
      setMessageEchec(MESSAGE_QR_ETRANGER);
      reprise.current = setTimeout(() => { dernierCode.current.reprise = Date.now(); enTraitement.current = false; setMessageEchec(null); }, delaiResultatScan(false));
      return;
    }
    try {
      const rep = await api.partenaireScan(jeton, { qr_code: `outsee:${code}`, event_id: idEvenement });
      // Le résultat reste affiché : la caméra ne repart qu'avec « Scanner le suivant ».
      setResultat({ genre: 'valide', personne: rep.personne, message: '' });
      setCheckins((liste) => ajouterCheckin(liste, { ...rep.personne, checkin_le: new Date().toISOString() }));
      setInscrits((liste) => marquerPresent(liste, rep.personne.inscription_id, rep.checkin_le ?? null));
    } catch (e) {
      const erreur = e instanceof ErreurApi ? e : null;
      const refusee = personneRefuseeAge<Personne>(erreur);
      const dejaVu = erreur?.code === 'deja_scanne' && erreur.donnees?.personne && typeof erreur.donnees.personne === 'object'
        ? (erreur.donnees.personne as Personne) : null;
      if (refusee && erreur) {
        setResultat({ genre: 'refuse', personne: refusee, message: erreur.message });
      } else if (dejaVu && erreur) {
        setResultat({ genre: 'deja', personne: dejaVu, message: erreur.message });
      } else {
        // Pas de personne à montrer : message bref, puis la caméra repart seule.
        setMessageEchec(messageEchecScan(erreur));
        reprise.current = setTimeout(() => { dernierCode.current.reprise = Date.now(); enTraitement.current = false; setMessageEchec(null); }, delaiResultatScan(false));
      }
    }
  }, [jeton, idEvenement]);

  // Une adresse sans événement valable (lien abîmé, paramètre absent) : rien
  // à scanner, et surtout aucun appel avec un identifiant inventé.
  if (idEvenement === null) {
    return (
      <View style={{ flex: 1, backgroundColor: fixe.basalte, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingTop: top, paddingBottom: bottom }}>
        <Icone nom="echec" taille={40} couleur={fixe.craie} />
        <Display taille={fs[5]} couleur={fixe.craie} style={{ textAlign: 'center', marginTop: 16, marginBottom: 10 }}>
          Événement introuvable
        </Display>
        <T taille={fs[4]} couleur={fixe.craie} interligne={lh.normal} style={{ textAlign: 'center', marginBottom: 24, opacity: 0.8 }}>
          Ouvre le scanner depuis la fiche de ta soirée, dans Événements.
        </T>
        <Bouton libelle="Retour" variante="contour" plein onPress={() => router.back()}
          styleTexte={{ color: fixe.craie }} style={{ borderColor: fixe.craie }} />
      </View>
    );
  }

  if (!permission) {
    return <View style={{ flex: 1, backgroundColor: fixe.basalte }} />;
  }

  if (!permission.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: fixe.basalte, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingTop: top, paddingBottom: bottom }}>
        <Icone nom="appareil" taille={40} couleur={fixe.craie} />
        <Display taille={fs[5]} couleur={fixe.craie} style={{ textAlign: 'center', marginTop: 16, marginBottom: 10 }}>
          Accès à la caméra nécessaire
        </Display>
        <T taille={fs[4]} couleur={fixe.craie} interligne={lh.normal} style={{ textAlign: 'center', marginBottom: 24, opacity: 0.8 }}>
          Pour scanner les pass à l&apos;entrée, autorise Outsee à utiliser la caméra.
        </T>
        {/* Refusée pour de bon : le système ne repose plus la question, seuls
            les réglages du téléphone peuvent la rendre. */}
        <Bouton
          libelle={permission.canAskAgain ? 'Autoriser la caméra' : 'Ouvrir les réglages'}
          plein
          onPress={() => void (permission.canAskAgain ? demanderPermission() : Linking.openSettings().catch(() => {}))}
          style={{ marginBottom: 12 }}
        />
        <Bouton libelle="Retour" variante="contour" plein onPress={() => router.back()}
          styleTexte={{ color: fixe.craie }} style={{ borderColor: fixe.craie }} />
      </View>
    );
  }

  const cadre = resultat ? STYLES_RESULTAT[resultat.genre].bord : messageEchec ? '#FF4D6A' : fixe.craie;
  const presents = inscrits.length ? inscrits.filter((i) => i.present).length : checkins.length;

  return (
    <View style={{ flex: 1, backgroundColor: fixe.basalte }}>
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={(r) => void scanner(r)}
      />

      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Fermer le scanner"
        style={{ position: 'absolute', top: top + 16, right: 20, width: 46, height: 46, borderRadius: rayon.bouton, backgroundColor: 'rgba(17,17,22,0.6)', alignItems: 'center', justifyContent: 'center' }}
      >
        <Icone nom="croix" taille={20} couleur={fixe.craie} />
      </Pressable>

      <Pressable
        onPress={() => { setPlafondListe(PAS_LISTE); setListeOuverte(true); }}
        accessibilityRole="button"
        onPressIn={() => void chargerListe()}
        accessibilityLabel={`${presents} entrées${inscrits.length ? ` sur ${inscrits.length} inscrits` : ''}, voir la liste des inscrits`}
        testID="scan-liste"
        style={{ position: 'absolute', top: top + 16, left: 20, flexDirection: 'row', alignItems: 'center', gap: 7, height: 46, paddingHorizontal: 16, borderRadius: rayon.bouton, backgroundColor: 'rgba(17,17,22,0.6)' }}
      >
        <Icone nom="valide" taille={16} couleur={fixe.craie} />
        <Text style={{ fontFamily: sans(700), fontSize: fs[4], color: fixe.craie }}>{presents}{inscrits.length ? `/${inscrits.length}` : ''}</Text>
      </Pressable>

      <Pressable
        onPress={() => { setManuelOuvert(true); setRechercheManuelle(''); void chercherInvites(''); }}
        accessibilityRole="button"
        accessibilityLabel="Valider une présence manuellement"
        testID="scan-manuel"
        hitSlop={{ top: 1, bottom: 1 }}
        style={{ position: 'absolute', bottom: bottom + 100, left: 24, right: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 42, paddingHorizontal: 12, borderRadius: rayon.bouton, backgroundColor: 'rgba(17,17,22,0.6)' }}
      >
        <Icone nom="outil" taille={16} couleur={fixe.craie} />
        <Text style={{ fontFamily: sans(700), fontSize: fs[3], color: fixe.craie }}>Le scan ne marche pas ? Valider manuellement</Text>
      </Pressable>

      <View
        pointerEvents="none"
        style={{
          position: 'absolute', left: 40, right: 40, top: '50%', marginTop: -125,
          height: 250, borderRadius: rayon.carte, borderWidth: 3, borderColor: cadre,
        }}
      />

      {resultat ? (
        <View
          testID={`scan-resultat-${resultat.genre}`}
          style={{ position: 'absolute', left: 16, right: 16, bottom: bottom + 24, backgroundColor: STYLES_RESULTAT[resultat.genre].fond, borderRadius: rayon.carte, borderWidth: 2, borderColor: STYLES_RESULTAT[resultat.genre].bord, padding: 18, gap: 14 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icone nom={STYLES_RESULTAT[resultat.genre].icone} taille={18} couleur={STYLES_RESULTAT[resultat.genre].encre} />
            <Text style={{ fontFamily: sans(700), fontSize: fs[3], letterSpacing: 0.06 * fs[3], color: STYLES_RESULTAT[resultat.genre].encre }}>{STYLES_RESULTAT[resultat.genre].titre}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar photo={resultat.personne.photo_url} prenom={resultat.personne.prenom} taille={72} fond={fixe.blanc} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: sans(700), fontSize: fs[6], color: fixe.basalte }}>{resultat.personne.prenom} {resultat.personne.nom}</Text>
              {ligneNaissance(resultat.personne) ? (
                <Text testID="scan-naissance" style={{ fontFamily: sans(700), fontSize: fs[5], color: fixe.basalte }}>{ligneNaissance(resultat.personne)}</Text>
              ) : null}
              <Text style={{ fontFamily: sans(500), fontSize: fs[4], color: fixe.grisFonceSurClair }}>
                {resultat.personne.ecole ?? '—'}{resultat.personne.promo ? ' · ' + resultat.personne.promo : ''}
              </Text>
              {resultat.personne.numero_billet ? (
                <Text style={{ fontFamily: sans(600), fontSize: fs[3], color: fixe.grisFonceSurClair }}>Billet {resultat.personne.numero_billet}</Text>
              ) : null}
            </View>
          </View>
          {resultat.message ? (
            <Text style={{ fontFamily: sans(700), fontSize: fs[4], color: STYLES_RESULTAT[resultat.genre].encre }}>{resultat.message}</Text>
          ) : null}
          <Bouton libelle="Scanner le suivant" plein onPress={suivant} testID="scan-suivant" />
        </View>
      ) : messageEchec ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: bottom + 40, alignItems: 'center', paddingHorizontal: 24 }}>
          <Text style={{ fontFamily: sans(700), fontSize: fs[4], color: '#FF4D6A', textAlign: 'center' }}>{messageEchec}</Text>
        </View>
      ) : (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: bottom + 40, alignItems: 'center', paddingHorizontal: 24 }}>
          <Text style={{ fontFamily: sans(700), fontSize: fs[4], color: fixe.craie, textAlign: 'center' }}>En attente de scan...</Text>
        </View>
      )}

      <Feuille visible={listeOuverte} onClose={() => setListeOuverte(false)}>
        <T taille={20} poids={700} style={{ marginBottom: 4, letterSpacing: -0.03 * 20 }}>Inscrits</T>
        <T taille={fs[4]} couleur={c.gris} style={{ marginBottom: 12 }}>
          {inscrits.length ? `${presents} entré${presents > 1 ? 's' : ''} sur ${inscrits.length}` : `${checkins.length} check-in${checkins.length > 1 ? 's' : ''}`}
        </T>
        {inscrits.length === 0 ? (
          <T taille={fs[4]} couleur={c.gris}>Personne n&apos;est encore inscrit.</T>
        ) : (
          // 300 à 500 inscrits rendus d'un coup figeaient la feuille : la
          // liste s'ouvre sur les 50 premiers (ordre alphabétique), puis
          // « Voir plus ». La Feuille défile déjà : pas de FlatList dedans.
          tranche(inscrits, plafondListe).visibles.map((p, i, visibles) => (
            <LigneInscrit
              key={p.inscription_id}
              p={p}
              derniere={i === visibles.length - 1}
              enCours={validationEnCours === p.inscription_id}
              onValider={validerManuellement}
            />
          ))
        )}
        {inscrits.length > plafondListe ? (
          <Bouton libelle={libelleVoirPlus(inscrits.length - plafondListe)} variante="contour" plein
            onPress={() => setPlafondListe((p) => plafondSuivant(p, inscrits.length))} style={{ marginTop: 12 }} />
        ) : null}
      </Feuille>

      <Feuille visible={manuelOuvert} onClose={() => setManuelOuvert(false)}>
        <T taille={20} poids={700} style={{ marginBottom: 6, letterSpacing: -0.03 * 20 }}>Valider manuellement</T>
        <T taille={fs[4]} couleur={c.gris} style={{ marginBottom: 16 }}>
          Cherche la personne parmi les inscrits pas encore validés, si le QR code ne fonctionne pas.
        </T>
        <TextInput
          value={rechercheManuelle}
          onChangeText={(v) => { setRechercheManuelle(v); chercherApresPause(v); }}
          placeholder="Prénom ou nom..."
          returnKeyType="search"
          onSubmitEditing={() => void chercherInvites(rechercheManuelle)}
          testID="scan-manuel-recherche"
          placeholderTextColor={c.gris}
          autoFocus
          accessibilityLabel="Chercher un inscrit par son prénom ou son nom"
          style={{ minHeight: 46, paddingVertical: 12, paddingHorizontal: 18, borderWidth: 1, borderColor: c.line2, borderRadius: rayon.bouton, backgroundColor: c.surface2, fontFamily: sans(400), fontSize: fs[4], color: c.noir, marginBottom: 16 }}
        />
        {invitesManuels === null ? (
          <T taille={fs[4]} couleur={c.gris}>Chargement...</T>
        ) : invitesManuels.length === 0 ? (
          <T taille={fs[4]} couleur={c.gris}>Personne à faire correspondre.</T>
        ) : (
          invitesManuels.map((invite, i) => (
            <View key={invite.inscription_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: i < invitesManuels.length - 1 ? 1 : 0, borderBottomColor: c.grisClair }}>
              <Avatar photo={invite.photo_url} prenom={invite.prenom} taille={40} fond={teinteAvatar(invite.prenom + invite.inscription_id)} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: sans(700), fontSize: fs[4], color: c.noir }}>{invite.prenom} {invite.nom}</Text>
                <Text style={{ fontFamily: sans(400), fontSize: fs[4], color: c.gris }}>{invite.ecole ?? '—'}{invite.promo ? ' · ' + invite.promo : ''}</Text>
              </View>
              <Bouton
                libelle="Valider"
                onPress={() => void validerManuellement(invite)}
                chargement={validationEnCours === invite.inscription_id}
                variante="primaire"
                testID={`scan-manuel-valider-${invite.inscription_id}`}
              />
            </View>
          ))
        )}
      </Feuille>
    </View>
  );
}

/**
 * Une ligne de la liste des inscrits. Mémoïsée : un check-in ne remplace que
 * la ligne concernée (marquerPresent), les autres ne sont pas redessinées.
 * `onValider` change à chaque rendu de l'écran : il est ignoré dans la
 * comparaison, la fonction appelée reste celle de l'écran.
 */
const LigneInscrit = React.memo(function LigneInscrit({ p, derniere, enCours, onValider }: {
  p: InscritScan; derniere: boolean; enCours: boolean; onValider: (p: InscritScan) => Promise<void>;
}) {
  const { c } = useTheme();
  return (
    <View
      testID={`scan-inscrit-${p.inscription_id}`}
      accessibilityLabel={`${p.prenom} ${p.nom}, ${p.present ? 'entré' : 'pas encore entré'}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: derniere ? 0 : 1, borderBottomColor: c.grisClair }}
    >
      <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: p.present ? c.succes : 'transparent', borderWidth: p.present ? 0 : 2, borderColor: c.line2 }}>
        {p.present ? <Icone nom="check" taille={15} couleur={fixe.blanc} /> : null}
      </View>
      <Avatar photo={p.photo_url} prenom={p.prenom} taille={38} fond={teinteAvatar(p.prenom + p.id)} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: sans(700), fontSize: fs[4], color: c.noir }}>{p.prenom} {p.nom}</Text>
        <Text style={{ fontFamily: sans(400), fontSize: fs[3], color: p.present ? c.succes : c.gris }}>
          {p.present ? (heureEntree(p.checkin_le) ?? 'Entré·e') : `${p.ecole ?? '—'}${p.promo ? ' · ' + p.promo : ''}`}
        </Text>
      </View>
      {!p.present ? (
        <Bouton
          libelle="Valider"
          variante="contour"
          chargement={enCours}
          onPress={() => void onValider(p)}
          testID={`scan-liste-valider-${p.inscription_id}`}
        />
      ) : null}
    </View>
  );
}, (a, b) => a.p === b.p && a.derniere === b.derniere && a.enCours === b.enCours);
