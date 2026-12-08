/**
 * Photos de l'établissement — partenaire/photos.php.
 *
 * Upload (galerie ou caméra), suppression, et choix de la photo de
 * couverture (position 0). Limite de PARTENAIRE_PHOTOS_MAX côté serveur,
 * voir partenaire_photos.php.
 *
 * Un restaurant ou un bar a deux albums (v49) : les photos du lieu, et les
 * pages de sa carte, que les étudiants lisent en plein écran sur la fiche du
 * lieu.
 */

import React, { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';

import { Photo } from '../../composants/Photo';
import { api, ErreurApi, type PhotoEtablissement, type ReponsePhotosPartenaire } from '../../api';
import { Bouton } from '../../composants/Bouton';
import { Chargement, Contenu, EnTete, Ecran, Erreur } from '../../composants/Ecran';
import { Pastille } from '../../composants/Design';
import { BoutonRetour, Encart, Segments } from '../../composants/Elements';
import { Icone } from '../../composants/Icone';
import { T, TitreEcran } from '../../composants/Texte';
import { useToast } from '../../composants/Toast';
import { confirmer } from '../../confirmer';
import { useJeton } from '../../session';
import { espace, fixe, fs, rayon } from '../../theme';
import { useTheme } from '../../useTheme';
import { joindrePhoto } from '../../photoEnvoi';

export default function PhotosPartenaire() {
  const { c } = useTheme();
  const jeton = useJeton();
  const toast = useToast();

  const [donnees, setDonnees] = useState<ReponsePhotosPartenaire | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [enCours, setEnCours] = useState<number | null>(null);
  const [album, setAlbum] = useState<'lieu' | 'carte'>('lieu');

  const charger = useCallback(async () => {
    try {
      setErreur(null);
      setDonnees(await api.partenairePhotos(jeton));
    } catch (e) {
      setErreur(e instanceof ErreurApi ? e.message : 'Chargement impossible.');
    }
  }, [jeton]);

  useFocusEffect(useCallback(() => { void charger(); }, [charger]));

  async function ajouter(source: 'camera' | 'galerie') {
    // Une page de carte se garde entière : pas de recadrage.
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: album !== 'carte', quality: 0.85 };
    let choix: ImagePicker.ImagePickerResult;
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        toast("Autorise l'accès à la caméra pour prendre une photo.", 'error');
        return;
      }
      choix = await ImagePicker.launchCameraAsync(options);
    } else {
      choix = await ImagePicker.launchImageLibraryAsync(options);
    }
    if (choix.canceled || !choix.assets[0]) return;

    const photo = choix.assets[0];
    setEnvoi(true);
    try {
      const f = new FormData();
      await joindrePhoto(f, 'photo', photo, 1600);
      f.append('categorie', album);
      const rep = await api.partenaireAjouterPhoto(jeton, f);
      setDonnees((d) => (d ? { ...d, photos: [...d.photos, rep.photo] } : d));
      toast(album === 'carte' ? 'Page de la carte ajoutée.' : 'Photo ajoutée.', 'success');
    } catch (e) {
      toast(e instanceof ErreurApi ? e.message : 'La photo n’a pas pu être envoyée. Réessaie.', 'error');
    } finally {
      setEnvoi(false);
    }
  }

  async function supprimer(photo: PhotoEtablissement) {
    if (!(await confirmer('Supprimer cette photo ?'))) return;
    setEnCours(photo.id);
    try {
      await api.partenaireSupprimerPhoto(jeton, photo.id);
      setDonnees((d) => (d ? { ...d, photos: d.photos.filter((p) => p.id !== photo.id) } : d));
    } catch (e) {
      toast(e instanceof ErreurApi ? e.message : 'Erreur réseau', 'error');
    } finally {
      setEnCours(null);
    }
  }

  async function definirCouverture(photo: PhotoEtablissement) {
    setEnCours(photo.id);
    try {
      await api.partenaireDefinirCouverture(jeton, photo.id);
      toast('Photo de couverture mise à jour.', 'success');
      await charger();
    } catch (e) {
      toast(e instanceof ErreurApi ? e.message : 'Erreur réseau', 'error');
    } finally {
      setEnCours(null);
    }
  }

  if (!donnees) {
    return (
      <Ecran>
        {erreur ? <Erreur message={erreur} onReessayer={charger} /> : <Chargement />}
      </Ecran>
    );
  }

  const avecCarte = donnees.carte_possible === true;
  const carte = avecCarte && album === 'carte';
  const max = carte ? donnees.max_carte ?? 10 : donnees.max;
  const photos = donnees.photos.filter((p) => (p.categorie ?? 'lieu') === (carte ? 'carte' : 'lieu'));
  const complet = photos.length >= max;
  const unite = carte ? 'pages' : 'photos';

  return (
    <Ecran>
      <EnTete style={{ paddingBottom: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <BoutonRetour vers="/(partenaire)/moi" libelle="Retour à Moi" />
          <Pastille libelle={`${photos.length} / ${max} ${unite}`} icone="image" fond={c.blanc} encre={c.noir} grande />
        </View>
        <TitreEcran avant="Photos de" surligne="l'établissement." style={{ marginBottom: 16 }} />
        {avecCarte ? (
          <Segments
            options={[{ code: 'lieu', libelle: 'Le lieu' }, { code: 'carte', libelle: 'La carte' }]}
            valeur={album}
            onChange={setAlbum}
            style={{ marginBottom: 16 }}
          />
        ) : null}
      </EnTete>
      <Contenu style={{ paddingTop: 0 }}>
        {carte ? (
          <Encart genre="info">Une photo par page de ta carte, dans l’ordre : les étudiants la lisent en plein écran sur ta fiche.</Encart>
        ) : null}
        {complet ? (
          <Encart genre="info">Tu as atteint la limite de {max} {unite}. Supprimes-en une pour en ajouter une nouvelle.</Encart>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
          <Bouton style={{ flex: 1 }} libelle="Galerie" icone="image" chargement={envoi} desactive={complet} onPress={() => void ajouter('galerie')} />
          <Bouton style={{ flex: 1 }} libelle="Caméra" variante="contour" icone="appareil" chargement={envoi} desactive={complet} onPress={() => void ajouter('camera')} />
        </View>

        {photos.length === 0 ? (
          <View style={{ alignItems: 'center', ...espace.vide, backgroundColor: c.blanc, borderRadius: rayon.carte }}>
            <Icone nom="image" taille={32} couleur={c.gris} />
            <T taille={fs[4]} couleur={c.gris} style={{ marginTop: 12 }}>{carte ? 'Ta carte n’est pas encore en ligne.' : 'Aucune photo pour le moment.'}</T>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {photos.map((p, i) => (
              <View key={p.id} style={{ width: '48%' }}>
                <View style={{ borderRadius: rayon.tuile, overflow: 'hidden', aspectRatio: carte ? 3 / 4 : 1, backgroundColor: c.surface2 }}>
                  {p.url ? <Photo uri={p.url} style={{ width: '100%', height: '100%' }} /> : null}
                  {i === 0 && !carte ? (
                    <View style={{ position: 'absolute', top: 8, left: 8, backgroundColor: c.rouge, borderRadius: rayon.mini, paddingHorizontal: 9, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Icone nom="etoile" taille={12} couleur={fixe.blanc} />
                      <T taille={fs[2]} poids={700} couleur={fixe.blanc}>Couverture</T>
                    </View>
                  ) : null}
                  <Pressable
                    onPress={() => void supprimer(p)}
                    disabled={enCours === p.id}
                    accessibilityRole="button"
                    accessibilityLabel={carte ? `Supprimer la page ${i + 1}` : 'Supprimer cette photo'}
                    hitSlop={8}
                    style={{ position: 'absolute', top: 6, right: 6, width: 36, height: 36, borderRadius: rayon.mini, backgroundColor: 'rgba(17,17,22,0.6)', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Icone nom="croix" taille={14} couleur="#fff" />
                  </Pressable>
                </View>
                {carte ? (
                  <T taille={fs[3]} couleur={c.gris} style={{ textAlign: 'center', marginTop: 8 }}>Page {i + 1}</T>
                ) : i !== 0 ? (
                  <Pressable onPress={() => void definirCouverture(p)} disabled={enCours === p.id} accessibilityRole="button"
                    style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <T taille={fs[4]} poids={600} couleur={c.surRougeClair}>Définir en couverture</T>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </Contenu>
    </Ecran>
  );
}
