/**
 * Inscription — auth/register.php.
 *
 * Le sélecteur Étudiant·e / Partenaire, la photo de profil de l'étudiant
 * (facultative, envoyée une fois le compte créé), puis les mêmes champs dans le même
 * ordre : prénom et nom côte à côte, email, mot de passe, date de naissance
 * (réservée aux majeurs, bornée comme le champ du site), école (avec une
 * recherche) et promo, centres d'intérêt, compte public ou privé (sans
 * choix par défaut : l'étudiant le choisit) ; ou, pour un partenaire,
 * l'établissement. L'étudiant donne aussi son mobile (v43), vérifié par un
 * code SMS avant la création du compte quand le serveur en envoie : le
 * premier appui envoie alors le code, le second crée le compte. Sans SMS
 * configuré, le premier appui crée directement le compte. Pas de choix de ville : Outsee n'est ouvert qu'à
 * Clermont-Ferrand pour l'instant, le serveur l'enregistre d'office. Les
 * conditions générales s'ouvrent depuis la case, comme les liens du site.
 *
 * Toutes les vérifications décisives restent celles du serveur
 * (api/v1/inscription.php, mêmes règles et mêmes messages que le site).
 */

import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';

import { api, ErreurApi } from '../api';
import { ECOLES, INTERETS, MOTS_CLES_ECOLES, PROMOS, TYPES_ETABLISSEMENT } from '../catalogue';
import { Bouton } from '../composants/Bouton';
import { Avatar, Encart } from '../composants/Elements';
import { Aide, Case, Champ, ChampDate, Etiquette, isoDate, QuestionLien, SelecteurInterets, Selecteur } from '../composants/Formulaire';
import { Marque } from '../composants/Marque';
import { T, TitreEcran } from '../composants/Texte';
import { refusInscription } from '../regles';
import { useSession } from '../session';
import { afficherTelephone, normaliserTelephone } from '../telephone';
import { fs, lh, rayon, sans } from '../theme';
import { useTheme } from '../useTheme';

type Type = 'etudiant' | 'partenaire';

export default function Inscription() {
  const { c } = useTheme();
  const { inscription, enCours } = useSession();
  const { top, bottom } = useSafeAreaInsets();

  const [type, setType] = useState<Type>('etudiant');
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [naissance, setNaissance] = useState<Date | null>(null);
  const [ecole, setEcole] = useState('');
  const [promo, setPromo] = useState('');
  const [interets, setInterets] = useState<string[]>([]);
  const [etabNom, setEtabNom] = useState('');
  const [etabType, setEtabType] = useState('bar');
  // Rien de présélectionné : l'étudiant choisit lui-même public ou privé.
  const [visibilite, setVisibilite] = useState<'public' | 'prive' | null>(null);
  const [cgu, setCgu] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  // Le bandeau d'erreur est en haut d'un long formulaire, le bouton tout en
  // bas : sans ce défilement, un refus du serveur passait inaperçu.
  const defilement = useRef<ScrollView>(null);
  useEffect(() => {
    if (erreur) defilement.current?.scrollTo({ y: 0, animated: true });
  }, [erreur]);
  const [telephone, setTelephone] = useState('');
  // Le numéro auquel le code est parti (format international), null avant
  // l'envoi ; `avecCode` faux quand le serveur n'envoie pas de SMS.
  const [telEnvoye, setTelEnvoye] = useState<string | null>(null);
  const [avecCode, setAvecCode] = useState(true);
  const [codeTel, setCodeTel] = useState('');
  const [envoiCode, setEnvoiCode] = useState(false);
  const [infoCode, setInfoCode] = useState<string | null>(null);

  const aujourdhui = new Date();
  const borneMajeur = new Date(aujourdhui.getFullYear() - 18, aujourdhui.getMonth(), aujourdhui.getDate());
  const bornePlancher = new Date(aujourdhui.getFullYear() - 120, aujourdhui.getMonth(), aujourdhui.getDate());

  // École et promo ne concernent que les 18-25 ans : au-delà, la question
  // n'a plus de sens (voir auth/register.php, même règle côté serveur).
  let age: number | null = null;
  if (naissance) {
    age = aujourdhui.getFullYear() - naissance.getFullYear();
    const pasEncoreAnniversaire = (aujourdhui.getMonth() < naissance.getMonth()) ||
      (aujourdhui.getMonth() === naissance.getMonth() && aujourdhui.getDate() < naissance.getDate());
    if (pasEncoreAnniversaire) age--;
  }
  const afficherEcolePromo = age !== null && age >= 18 && age <= 25;

  const etudiant = type === 'etudiant';
  const telNormalise = normaliserTelephone(telephone);
  // Le code saisi ne vaut que pour le numéro auquel il est parti.
  const etapeCode = etudiant && telEnvoye !== null && telEnvoye === telNormalise && avecCode;

  async function choisirPhoto() {
    try {
      const choix = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 });
      if (!choix.canceled && choix.assets[0]) setPhoto(choix.assets[0]);
    } catch {
      setErreur('Impossible d’ouvrir tes photos. Tu pourras en ajouter une plus tard depuis ton profil.');
    }
  }

  async function envoyerCode(numero: string): Promise<boolean> {
    setEnvoiCode(true);
    try {
      const rep = await api.codeTelephone(numero);
      setTelEnvoye(rep.telephone);
      setAvecCode(rep.verification);
      setCodeTel(rep.code_dev ?? '');
      setInfoCode(rep.verification ? `Code envoyé par SMS au ${afficherTelephone(rep.telephone)}.` : null);
      return !rep.verification;
    } catch (e) {
      setErreur(e instanceof ErreurApi ? e.message : "Le SMS n'a pas pu être envoyé, réessaie dans un instant.");
      return false;
    } finally {
      setEnvoiCode(false);
    }
  }

  async function creer() {
    if (enCours || envoiCode) return;
    setErreur(null);
    const refus = refusInscription({ type, prenom, nom, email, motDePasse, age, cgu, etablissementNom: etabNom });
    if (refus) {
      setErreur(refus);
      return;
    }
    if (etudiant) {
      if (!visibilite) {
        setErreur('Choisis si ton compte est public ou privé.');
        return;
      }
      if (!telNormalise) {
        setErreur('Saisis un numéro de mobile français (06 ou 07).');
        return;
      }
      if (telEnvoye !== telNormalise) {
        // Premier appui : le code part ; sans SMS configuré, on enchaîne.
        const sansCode = await envoyerCode(telNormalise);
        if (!sansCode) return;
      } else if (avecCode && codeTel.trim().length !== 6) {
        setErreur('Saisis le code à six chiffres reçu par SMS.');
        return;
      }
    }
    try {
      await inscription({
        type, prenom: prenom.trim(), nom: nom.trim(), email: email.trim(), password: motDePasse,
        date_naissance: naissance ? isoDate(naissance) : '',
        ecole: afficherEcolePromo ? ecole : '', promo: afficherEcolePromo ? promo : '', interets,
        etablissement_nom: etabNom.trim(), etablissement_type: etabType,
        telephone: etudiant ? telNormalise : undefined, code_telephone: etudiant ? codeTel.trim() : undefined,
        compte_prive: etudiant ? visibilite !== 'public' : undefined,
        cgu,
      }, etudiant ? photo : null);
    } catch (e) {
      setErreur(e instanceof ErreurApi ? e.message : 'Erreur lors de la création du compte.');
    }
  }

  const ouvrir = (slug: string) => router.push(`/legal/${slug}` as never);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        ref={defilement}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: 24 + top, paddingBottom: 46 + bottom, paddingHorizontal: 24, width: '100%', maxWidth: 460, alignSelf: 'center' }}
      >
        <View style={{ marginBottom: 34 }}>
          <Marque />
        </View>

        <TitreEcran lignes={['Rejoins la', 'communauté.']} taille={fs[8]} style={{ marginBottom: 30 }} />

        {/* .type-toggle */}
        <View style={{ flexDirection: 'row', gap: 4, padding: 5, borderRadius: rayon.pill, backgroundColor: c.blanc, marginBottom: 24 }}>
          {(['etudiant', 'partenaire'] as Type[]).map((t) => {
            const actif = t === type;
            return (
              <Pressable
                key={t}
                onPress={() => setType(t)}
                accessibilityRole="tab"
                accessibilityState={{ selected: actif }}
                style={{ flex: 1, padding: 12, minHeight: 44, borderRadius: rayon.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: actif ? c.noir : 'transparent' }}
              >
                <Text style={{ fontFamily: sans(600), fontSize: fs[4], color: actif ? c.bg : c.gris }}>
                  {t === 'etudiant' ? 'Étudiant·e' : 'Partenaire'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {erreur ? <Encart genre="erreur">{erreur}</Encart> : null}

        {etudiant ? (
          <View style={{ marginBottom: 16 }}>
            <Etiquette>Photo de profil (facultatif)</Etiquette>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Avatar photo={photo?.uri} prenom={prenom.trim()} taille={72} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Bouton variante="contour" icone="televerser" libelle={photo ? 'Changer la photo' : 'Choisir une photo'} onPress={choisirPhoto} />
                {photo ? (
                  <Pressable onPress={() => setPhoto(null)} accessibilityRole="button" style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
                    <T taille={fs[3]} poids={600} couleur={c.grisFonce} style={{ textDecorationLine: 'underline' }}>Retirer la photo</T>
                  </Pressable>
                ) : null}
              </View>
            </View>
            <Aide>Elle est visible sur ton profil. Tu pourras la changer quand tu veux.</Aide>
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Champ style={{ flex: 1 }} etiquette="Prénom" value={prenom} onChangeText={setPrenom} placeholder="Arthur" autoComplete="given-name" textContentType="givenName" />
          <Champ style={{ flex: 1 }} etiquette="Nom" value={nom} onChangeText={setNom} placeholder="Martin" autoComplete="family-name" textContentType="familyName" />
        </View>

        <Champ etiquette="Email" value={email} onChangeText={setEmail} placeholder="prenom@ecole.fr" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" />
        {etudiant ? (
          <Champ
            etiquette="Téléphone mobile"
            value={telephone}
            onChangeText={setTelephone}
            placeholder="06 12 34 56 78"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            aide="L’établissement d’un événement auquel tu t’inscris le voit, pour te joindre au sujet de cet événement, jusqu’à 30 jours après."
          />
        ) : null}
        <Champ etiquette="Mot de passe" value={motDePasse} onChangeText={setMotDePasse} placeholder="••••••••" secureTextEntry autoComplete="new-password" textContentType="newPassword" />

        <ChampDate
          etiquette="Date de naissance"
          valeur={naissance}
          onChange={setNaissance}
          min={bornePlancher}
          max={borneMajeur}
          aide="Outsee donne accès à des soirées en bar et en discothèque : l’inscription est réservée aux personnes majeures."
        />

        {type === 'etudiant' ? (
          <>
            {afficherEcolePromo ? (
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Selecteur style={{ flex: 1 }} etiquette="École" valeur={ecole} onChange={setEcole}
                  recherche="Rechercher une école" motsCles={MOTS_CLES_ECOLES} repli="Autre"
                  options={[{ valeur: '', libelle: '— Choisir —' }, ...ECOLES.map((e) => ({ valeur: e, libelle: e }))]} />
                <Selecteur style={{ flex: 1 }} etiquette="Promo" valeur={promo} onChange={setPromo}
                  options={[{ valeur: '', libelle: '—' }, ...PROMOS.map((p) => ({ valeur: p, libelle: p }))]} />
              </View>
            ) : null}

            <View style={{ marginBottom: 16 }}>
              <Etiquette>Centres d&apos;intérêt</Etiquette>
              <Aide style={{ marginTop: 0, marginBottom: 10 }}>
                Ils servent à te proposer des étudiants qui aiment les mêmes choses que toi. Tu pourras les changer quand tu veux depuis ton profil.
              </Aide>
              <SelecteurInterets catalogue={INTERETS} choisis={interets} onChange={setInterets} />
            </View>

            <View style={{ marginBottom: 16 }}>
              <Etiquette>Visibilité du compte</Etiquette>
              <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 4, padding: 5, borderRadius: rayon.pill, backgroundColor: c.blanc }}>
                {([['public', 'Public'], ['prive', 'Privé']] as const).map(([v, libelle]) => {
                  const actif = v === visibilite;
                  return (
                    <Pressable
                      key={v}
                      onPress={() => setVisibilite(v)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: actif }}
                      style={{ flex: 1, padding: 12, minHeight: 44, borderRadius: rayon.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: actif ? c.noir : 'transparent' }}
                    >
                      <Text style={{ fontFamily: sans(600), fontSize: fs[4], color: actif ? c.bg : c.gris }}>{libelle}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Aide>
                {visibilite === 'public'
                  ? 'Compte public : tout le monde peut te suivre sans demande, et voir à quelles sorties tu t’inscris.'
                  : visibilite === 'prive'
                    ? 'Compte privé : tes abonnés doivent être acceptés, et eux seuls voient à quelles sorties tu t’inscris.'
                    : 'Choisis qui peut te suivre et voir tes sorties. Tu pourras le changer quand tu veux depuis ton profil.'}
              </Aide>
            </View>
          </>
        ) : (
          <>
            <Champ etiquette="Nom de l'établissement" value={etabNom} onChangeText={setEtabNom} placeholder="Le Bec qui Pique" />
            <Selecteur etiquette="Type" valeur={etabType} onChange={setEtabType} options={TYPES_ETABLISSEMENT} />
          </>
        )}

        {/* Les liens sont hors de la case : un toucher sur l'un ne coche
            rien, et chacun a une vraie cible de 44 pt. */}
        <Case coche={cgu} onChange={setCgu} style={{ marginTop: 10, alignItems: 'flex-start' }}>
          <T taille={fs[2]} couleur={c.grisFonce} interligne={lh.normal}>
            J’accepte les conditions générales et la politique de confidentialité.
          </T>
        </Case>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }}>
          {([['cgu', 'Lire les conditions'], ['confidentialite', 'Lire la politique']] as const).map(([slug, libelle]) => (
            <Pressable key={slug} onPress={() => ouvrir(slug)} accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center' }}>
              <T taille={fs[2]} poids={600} couleur={c.grisFonce} style={{ textDecorationLine: 'underline' }}>{libelle}</T>
            </Pressable>
          ))}
        </View>

        {etapeCode ? (
          <View style={{ marginTop: 14 }}>
            {infoCode ? <Encart genre="info">{infoCode}</Encart> : null}
            <Champ
              etiquette="Code reçu par SMS"
              value={codeTel}
              onChangeText={(v) => setCodeTel(v.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              keyboardType="number-pad"
              autoComplete="sms-otp"
              textContentType="oneTimeCode"
              maxLength={6}
              marge={8}
            />
            <Pressable
              onPress={() => { if (!envoiCode && telNormalise) void envoyerCode(telNormalise); }}
              accessibilityRole="button"
              accessibilityState={{ disabled: envoiCode }}
              style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginBottom: 4 }}
            >
              <Text style={{ fontFamily: sans(600), fontSize: fs[3], color: c.grisFonce, textDecorationLine: 'underline' }}>Renvoyer le code</Text>
            </Pressable>
          </View>
        ) : null}

        <Bouton
          libelle="Créer mon compte"
          plein
          onPress={creer}
          chargement={enCours || envoiCode}
          style={{ marginTop: 14 }}
        />

        <QuestionLien question="Déjà un compte ?" lien="Se connecter" onPress={() => router.navigate('/login')} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
