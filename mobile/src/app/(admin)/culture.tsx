/**
 * Culture — publier les événements que la ville met en avant.
 *
 * Il n'existe pas de compte « ville » : l'équipe publie pour elle. Une liste
 * (à venir, puis terminés) et un formulaire en feuille pour créer, modifier ou
 * supprimer. Les règles de saisie sont celles du serveur
 * (cultureValiderSaisie(), includes/culture.php) : le formulaire affiche son
 * refus tel quel plutôt que d'en recopier une partie.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

import { api, ErreurApi, type CategorieCulture, type EvenementCultureAdmin } from '../../api';
import { Bouton } from '../../composants/Bouton';
import { etiquetteCulture } from '../../composants/CarteCulture';
import { Chargement, Contenu, EnTete, Ecran, Erreur } from '../../composants/Ecran';
import { Badge, BoutonRetour, Encart } from '../../composants/Elements';
import { Feuille } from '../../composants/Feuille';
import { Aide, Case, Champ, ChampDate, Etiquette, isoDateHeure, Selecteur } from '../../composants/Formulaire';
import { Photo } from '../../composants/Photo';
import { Display, Mono, T, TitreEcran } from '../../composants/Texte';
import { useToast } from '../../composants/Toast';
import { confirmer } from '../../confirmer';
import { libellePlaces } from '../../culture';
import { lireDateFormulaire } from '../../format';
import { joindrePhoto } from '../../photoEnvoi';
import { useJeton } from '../../session';
import { fs, lh, rayon } from '../../theme';
import { useTheme } from '../../useTheme';

type Brouillon = {
  id: number | null;
  titre: string;
  description: string;
  categorie: string;
  organisateur: string;
  lieu: string;
  ville: string;
  debut: Date | null;
  fin: Date | null;
  quota: string;
  prix: string;
  lien: string;
  mis_en_avant: boolean;
  /** L'image déjà en ligne ; null sans image ou quand on la retire. */
  image: string | null;
  /** L'image choisie sur le téléphone, envoyée à l'enregistrement. */
  nouvelleImage: ImagePicker.ImagePickerAsset | null;
};

const VIDE: Brouillon = {
  id: null, titre: '', description: '', categorie: 'expo', organisateur: 'Ville de Clermont-Ferrand',
  lieu: '', ville: 'Clermont-Ferrand', debut: null, fin: null, quota: '0', prix: '0', lien: '', mis_en_avant: false,
  image: null, nouvelleImage: null,
};

function depuis(e: EvenementCultureAdmin): Brouillon {
  return {
    id: e.id, titre: e.titre, description: e.description, categorie: e.categorie, organisateur: e.organisateur,
    lieu: e.lieu, ville: e.ville, debut: lireDateFormulaire(e.date_heure), fin: lireDateFormulaire(e.date_fin),
    quota: String(e.places.quota), prix: String(e.prix), lien: e.lien ?? '', mis_en_avant: e.mis_en_avant,
    image: e.couverture ?? null, nouvelleImage: null,
  };
}

function Ligne({ e, onPress }: { e: EvenementCultureAdmin; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Modifier ${e.titre}`}
      style={{ backgroundColor: c.blanc, borderWidth: 1, borderColor: c.grisClair, borderRadius: rayon.base, padding: 16, marginBottom: 12, gap: 4, opacity: e.termine ? 0.65 : 1 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Mono couleur={c.surRougeClair}>{etiquetteCulture(e)}</Mono>
        {e.mis_en_avant ? <Badge libelle="À la une" fond={c.rougeClair} encre={c.surRougeClair} /> : null}
        {e.en_cours ? <Badge libelle="En cours" fond={c.surface2} encre={c.grisFonce} filet={c.line2} /> : null}
      </View>
      <T taille={fs[5]} poids={700}>{e.titre}</T>
      <T taille={fs[3]} couleur={c.gris}>{e.lieu}, {e.places.inscrits} inscrit{e.places.inscrits > 1 ? 's' : ''}, {libellePlaces(e.places)}</T>
    </Pressable>
  );
}

export default function CultureAdmin() {
  const { c } = useTheme();
  const jeton = useJeton();
  const toast = useToast();
  const [donnees, setDonnees] = useState<{ a_venir: EvenementCultureAdmin[]; termines: EvenementCultureAdmin[]; categories: CategorieCulture[] } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [rafraichit, setRafraichit] = useState(false);
  const [brouillon, setBrouillon] = useState<Brouillon | null>(null);
  const [refus, setRefus] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState<'enregistrer' | 'supprimer' | null>(null);

  const charger = useCallback(async () => {
    try {
      setErreur(null);
      setDonnees(await api.adminCulture(jeton));
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
    } finally {
      setRafraichit(false);
    }
  }, [jeton]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void charger();
  }, [charger]);

  const ouvrir = (b: Brouillon) => { setRefus(null); setBrouillon(b); };
  const modifier = (champ: Partial<Brouillon>) => setBrouillon((b) => (b ? { ...b, ...champ } : b));

  async function choisirImage() {
    const choix = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (!choix.canceled && choix.assets[0]) modifier({ nouvelleImage: choix.assets[0] });
  }

  async function enregistrer() {
    if (!brouillon) return;
    setEnvoi('enregistrer');
    setRefus(null);
    try {
      const champs = {
        ...(brouillon.id ? { id: brouillon.id } : {}),
        titre: brouillon.titre,
        description: brouillon.description,
        categorie: brouillon.categorie,
        organisateur: brouillon.organisateur,
        lieu: brouillon.lieu,
        ville: brouillon.ville,
        date_heure: brouillon.debut ? isoDateHeure(brouillon.debut) : '',
        date_fin: brouillon.fin ? isoDateHeure(brouillon.fin) : '',
        quota: Number(brouillon.quota.replace(/\s/g, '')) || 0,
        prix: Number(brouillon.prix.replace(',', '.')) || 0,
        lien: brouillon.lien,
        mis_en_avant: brouillon.mis_en_avant,
        retirer_image: brouillon.image === null,
      };
      if (brouillon.nouvelleImage) {
        const f = new FormData();
        f.append('action', 'enregistrer');
        // Un booléen part en « 1 » ou vide : PHP lirait « false » comme vrai.
        Object.entries(champs).forEach(([cle, v]) => f.append(cle, typeof v === 'boolean' ? (v ? '1' : '') : String(v)));
        await joindrePhoto(f, 'image', brouillon.nouvelleImage, 1600);
        await api.adminEnregistrerCulture(jeton, f);
      } else {
        await api.adminEnregistrerCulture(jeton, champs);
      }
      toast(brouillon.id ? 'Événement modifié' : 'Événement publié', 'success');
      setBrouillon(null);
      void charger();
    } catch (e) {
      setRefus(e instanceof ErreurApi ? e.message : 'Erreur réseau');
    } finally {
      setEnvoi(null);
    }
  }

  async function supprimer() {
    if (!brouillon?.id) return;
    if (!(await confirmer('Supprimer cet événement ? Les inscriptions seront perdues.'))) return;
    setEnvoi('supprimer');
    try {
      await api.adminSupprimerCulture(jeton, brouillon.id);
      toast('Événement supprimé');
      setBrouillon(null);
      void charger();
    } catch (e) {
      setRefus(e instanceof ErreurApi ? e.message : 'Erreur réseau');
    } finally {
      setEnvoi(null);
    }
  }

  const apercu = brouillon?.nouvelleImage?.uri ?? brouillon?.image ?? null;
  const options = (donnees?.categories ?? []).map((k) => ({ valeur: k.code, libelle: k.libelle }));

  return (
    <Ecran
      rafraichit={rafraichit}
      onRafraichir={() => { setRafraichit(true); void charger(); }}
      horsDefilement={
        <Feuille visible={brouillon !== null} onClose={() => setBrouillon(null)}>
          {brouillon ? (
            <>
              <Display taille={fs[7]} interligne={lh.tight} style={{ marginBottom: 18 }}>
                {brouillon.id ? 'Modifier l’événement' : 'Nouvel événement'}
              </Display>
              {refus ? <Encart genre="erreur"><T taille={fs[3]}>{refus}</T></Encart> : null}
              <Champ etiquette="Titre" value={brouillon.titre} onChangeText={(v) => modifier({ titre: v })} maxLength={255} />
              <View style={{ marginBottom: 18 }}>
                <Etiquette>Image (facultatif)</Etiquette>
                {apercu ? (
                  <Photo uri={apercu} accessibilityLabel="Image de l'événement" style={{ width: '100%', height: 140, borderRadius: rayon.base, marginBottom: 10 }} />
                ) : null}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Bouton style={{ flex: 1 }} variante="contour" icone="image" libelle={apercu ? 'Changer' : 'Ajouter une image'} desactive={envoi !== null} onPress={() => void choisirImage()} />
                  {apercu ? (
                    <Bouton style={{ flex: 1 }} variante="contour" libelle="Retirer" desactive={envoi !== null} onPress={() => modifier({ image: null, nouvelleImage: null })} />
                  ) : null}
                </View>
                <Aide>Une affiche ou une photo, en haut de la carte et de la fiche. Sans image, un fond violet.</Aide>
              </View>
              <Selecteur etiquette="Catégorie" valeur={brouillon.categorie} options={options} onChange={(v) => modifier({ categorie: v })} />
              <Champ etiquette="Organisateur" value={brouillon.organisateur} onChangeText={(v) => modifier({ organisateur: v })} maxLength={150} />
              <Champ etiquette="Lieu" value={brouillon.lieu} onChangeText={(v) => modifier({ lieu: v })} maxLength={255} placeholder="Musée d'art Roger-Quilliot" />
              <Champ etiquette="Ville" value={brouillon.ville} onChangeText={(v) => modifier({ ville: v })} maxLength={100} />
              <ChampDate etiquette="Début" mode="datetime" valeur={brouillon.debut} onChange={(d) => modifier({ debut: d })} />
              <ChampDate
                etiquette="Fin (facultatif)" mode="datetime" valeur={brouillon.fin} onChange={(d) => modifier({ fin: d })}
                min={brouillon.debut ?? undefined} aide="Indispensable pour une exposition : elle reste « en cours » jusqu'à cette date."
              />
              {brouillon.fin ? <Bouton variante="texte" libelle="Retirer la date de fin" onPress={() => modifier({ fin: null })} style={{ alignSelf: 'flex-start', marginTop: -8, marginBottom: 8 }} /> : null}
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Champ style={{ flex: 1 }} etiquette="Places" value={brouillon.quota} onChangeText={(v) => modifier({ quota: v })} keyboardType="number-pad" aide="0 = entrée libre" />
                <Champ style={{ flex: 1 }} etiquette="Prix (€)" value={brouillon.prix} onChangeText={(v) => modifier({ prix: v })} keyboardType="decimal-pad" aide="0 = gratuit" />
              </View>
              <Champ etiquette="Lien officiel (facultatif)" value={brouillon.lien} onChangeText={(v) => modifier({ lien: v })} autoCapitalize="none" keyboardType="url" placeholder="https://" />
              <Champ etiquette="Description" value={brouillon.description} onChangeText={(v) => modifier({ description: v })} multiligne numberOfLines={4} maxLength={5000} />
              <Case coche={brouillon.mis_en_avant} onChange={(v) => modifier({ mis_en_avant: v })} style={{ marginBottom: 16 }}>
                Mettre « À la une » (en tête de l&apos;espace Culture)
              </Case>
              <Bouton libelle={brouillon.id ? 'Enregistrer' : 'Publier'} plein chargement={envoi === 'enregistrer'} desactive={envoi !== null} onPress={enregistrer} />
              {brouillon.id ? (
                <Bouton libelle="Supprimer" variante="alerte" plein chargement={envoi === 'supprimer'} desactive={envoi !== null} onPress={supprimer} style={{ marginTop: 12 }} />
              ) : null}
            </>
          ) : null}
        </Feuille>
      }
    >
      <EnTete>
        <BoutonRetour vers="/plus" libelle="Retour à Plus" style={{ marginBottom: 18 }} />
        <TitreEcran lignes={['Culture.']} style={{ marginBottom: 16 }} />
        <Bouton libelle="Nouvel événement" icone="plus" plein onPress={() => ouvrir(VIDE)} />
      </EnTete>

      <Contenu style={{ paddingTop: 16 }}>
        {erreur ? <Erreur message={erreur} onReessayer={charger} /> : donnees === null ? <Chargement /> : (
          <>
            <Mono style={{ marginBottom: 12 }}>À venir et en cours ({donnees.a_venir.length})</Mono>
            {donnees.a_venir.length === 0 ? (
              <T taille={fs[4]} couleur={c.gris} style={{ marginBottom: 20 }}>Aucun événement publié.</T>
            ) : donnees.a_venir.map((e) => <Ligne key={e.id} e={e} onPress={() => ouvrir(depuis(e))} />)}

            {donnees.termines.length ? (
              <>
                <Mono style={{ marginTop: 16, marginBottom: 12 }}>Terminés</Mono>
                {donnees.termines.map((e) => <Ligne key={e.id} e={e} onPress={() => ouvrir(depuis(e))} />)}
              </>
            ) : null}
          </>
        )}
      </Contenu>
    </Ecran>
  );
}
