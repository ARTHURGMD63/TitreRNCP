/**
 * Moi, côté établissement — pas d'équivalent sur le site (le nom/type/
 * adresse ne se réglaient jusqu'ici qu'à l'inscription). L'identité du
 * compte, la fiche établissement modifiable, et la déconnexion.
 *
 * Refonte 2026-11 : logo en tête, l'identité dans une carte bleue, la fiche
 * dans une carte blanche, puis Photos et Abonnement en raccourcis.
 */

import React, { useCallback, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import MapView, { Marker, PROVIDER_DEFAULT, type MapPressEvent } from 'react-native-maps';

import { ErreurApi, api, type OptionFiltre } from '../../api';
import { Apparition, PressableAnime } from '../../composants/Animations';
import { Bouton } from '../../composants/Bouton';
import { CarreIcone, EnTeteApp, Pastille, useRubrique } from '../../composants/Design';
import { Chargement, Contenu, EnTete, Ecran, Erreur } from '../../composants/Ecran';
import { Avatar, Encart } from '../../composants/Elements';
import { Icone, type NomIcone } from '../../composants/Icone';
import { Champ, Selecteur, type Option } from '../../composants/Formulaire';
import { T, TitreSection } from '../../composants/Texte';
import { TYPES_ETABLISSEMENT } from '../../catalogue';
import { PAGES_LEGALES } from '../../legal';
import { useToast } from '../../composants/Toast';
import { ecrireALEquipe } from '../../contact';
import { annoncerTypeEtablissement, memePosition, reprendreChamp } from '../../reglesPro';
import { useJeton, useSession } from '../../session';
import { fixe, fs, halo, rayon, sans } from '../../theme';
import { useTheme } from '../../useTheme';

// Clermont-Ferrand par défaut, tant qu'aucune position n'est connue.
const REGION_DEFAUT = { latitude: 45.7772, longitude: 3.087, latitudeDelta: 0.08, longitudeDelta: 0.08 };

const TYPES = TYPES_ETABLISSEMENT;

type Position = { latitude: number; longitude: number };
/** Les champs modifiables de la fiche, tels que le serveur les connaît. */
type Fiche = { nom: string; type: string; ville: string; adresse: string; ambiance: string; description: string; horaires: string; position: Position | null };

/** Un raccourci : carré d'icône, libellé, chevron. */
function Raccourci({ icone, libelle, detail, onPress }: { icone: NomIcone; libelle: string; detail: string; onPress: () => void }) {
  const { c } = useTheme();
  const bleu = useRubrique('bleu');
  return (
    <PressableAnime onPress={onPress} accessibilityRole="link" accessibilityLabel={libelle}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: rayon.tuile, backgroundColor: c.blanc, marginBottom: 10 }}>
      <CarreIcone icone={icone} fond={bleu.doux} encre={bleu.texteDoux} taille={40} />
      <View style={{ flex: 1 }}>
        <T taille={fs[4]} poids={700}>{libelle}</T>
        <T taille={fs[4]} couleur={c.gris}>{detail}</T>
      </View>
      <Icone nom="chevron-d" taille={20} couleur={c.gris} />
    </PressableAnime>
  );
}

export default function MoiPartenaire() {
  const { c } = useTheme();
  const bleu = useRubrique('bleu');
  const jeton = useJeton();
  const toast = useToast();
  const { deconnexion } = useSession();

  const [compte, setCompte] = useState<{ prenom: string; nom: string; email: string } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreurEnregistrement, setErreurEnregistrement] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);

  const [nom, setNom] = useState('');
  const [type, setType] = useState('bar');
  const [typeModifiable, setTypeModifiable] = useState(true);
  const [ville, setVille] = useState('');
  const [adresse, setAdresse] = useState('');
  // Le thème d'un bar ou la cuisine d'un resto (v48) : c'est le filtre
  // qu'un étudiant choisit dans Explorer (retour du 4 décembre 2026).
  const [ambiance, setAmbiance] = useState('');
  // La présentation et les horaires de la fiche publique du lieu (v49).
  const [description, setDescription] = useState('');
  const [horaires, setHoraires] = useState('');
  const [catalogues, setCatalogues] = useState<{ bar: Option[]; resto: Option[] }>({ bar: [], resto: [] });
  const [position, setPosition] = useState<Position | null>(null);
  // La fiche telle que le serveur la connaît (dernier chargement ou dernier
  // enregistrement réussi). Le rechargement au retour sur l'écran ne remplace
  // un champ que si l'utilisateur ne l'a pas modifié depuis : une saisie pas
  // encore enregistrée n'est plus effacée. Écrite seulement dans les appels
  // asynchrones, jamais pendant le rendu.
  const reference = useRef<Fiche | null>(null);

  const charger = useCallback(async () => {
    try {
      setErreur(null);
      const rep = await api.partenaireProfil(jeton);
      const et = rep.etablissement;
      const serveur: Fiche = {
        nom: et.nom, type: et.type, ville: et.ville, adresse: et.adresse, ambiance: et.ambiance ?? '',
        description: et.description ?? '', horaires: et.horaires ?? '',
        position: et.latitude !== null && et.longitude !== null ? { latitude: et.latitude, longitude: et.longitude } : null,
      };
      const avant = reference.current ?? undefined;
      reference.current = serveur;
      setCompte(rep.compte);
      setNom((v) => reprendreChamp(serveur.nom, v, avant?.nom));
      setType((v) => reprendreChamp(serveur.type, v, avant?.type));
      setTypeModifiable(et.type_modifiable);
      setVille((v) => reprendreChamp(serveur.ville, v, avant?.ville));
      setAdresse((v) => reprendreChamp(serveur.adresse, v, avant?.adresse));
      setAmbiance((v) => reprendreChamp(serveur.ambiance, v, avant?.ambiance));
      setDescription((v) => reprendreChamp(serveur.description, v, avant?.description));
      setHoraires((v) => reprendreChamp(serveur.horaires, v, avant?.horaires));
      const versOptions = (l?: OptionFiltre[]) => (l ?? []).map((o) => ({ valeur: o.code, libelle: o.libelle }));
      setCatalogues({ bar: versOptions(rep.themes_bar), resto: versOptions(rep.types_resto) });
      setPosition((v) => reprendreChamp(serveur.position, v, avant?.position, memePosition));
      // Les onglets (Terrains pour un club) suivent le type enregistré.
      annoncerTypeEtablissement(serveur.type);
    } catch (e) {
      setErreur(e instanceof ErreurApi ? e.message : 'Chargement impossible.');
    }
  }, [jeton]);

  useFocusEffect(useCallback(() => { void charger(); }, [charger]));

  const optionsAmbiance = type === 'bar' ? catalogues.bar : type === 'resto' ? catalogues.resto : [];

  function placerEpingle(e: MapPressEvent) {
    setPosition(e.nativeEvent.coordinate);
  }

  async function enregistrer() {
    setEnregistrement(true);
    setErreurEnregistrement(null);
    setSucces(null);
    // Un bar devenu resto ne garde pas son thème de bar.
    const ambianceEnvoyee = optionsAmbiance.some((o) => o.valeur === ambiance) ? ambiance : '';
    const envoyee: Fiche = { nom, type, ville, adresse, ambiance: ambianceEnvoyee, description, horaires, position };
    try {
      const rep = await api.partenaireEnregistrerProfil(jeton, {
        nom, type, ville, adresse, ambiance: ambianceEnvoyee, description, horaires,
        ...(position ? { latitude: position.latitude, longitude: position.longitude } : {}),
      });
      // Enregistrée : c'est désormais la fiche du serveur, le prochain
      // rechargement peut reprendre ses valeurs.
      reference.current = envoyee;
      annoncerTypeEtablissement(type);
      setSucces(rep.message ?? 'Établissement mis à jour.');
      toast(rep.message ?? 'Établissement mis à jour.', 'success');
    } catch (e) {
      setErreurEnregistrement(e instanceof ErreurApi ? e.message : 'Erreur réseau');
    } finally {
      setEnregistrement(false);
    }
  }

  if (!compte) {
    return (
      <Ecran>
        {erreur ? <Erreur message={erreur} onReessayer={charger} /> : <Chargement />}
      </Ecran>
    );
  }

  return (
    <Ecran>
      <EnTete style={{ paddingBottom: 4 }}>
        <Apparition index={0}>
          <EnTeteApp />
        </Apparition>
      </EnTete>
      <Contenu style={{ paddingTop: 0 }}>
        <Apparition index={1}>
          <View style={[{ backgroundColor: bleu.accent, borderRadius: rayon.carte, padding: 14, gap: 10, marginBottom: 16 }, halo(bleu.accent)]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Avatar prenom={nom || compte.prenom} taille={52} fond={fixe.blanc} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text accessibilityRole="header" numberOfLines={2} style={{ fontFamily: sans(700), fontSize: 19, lineHeight: 19 * 1.15, letterSpacing: -0.035 * 19, color: fixe.blanc }}>{nom || 'Mon établissement'}</Text>
                <T taille={fs[4]} couleur={bleu.surAccent2} style={{ marginTop: 2 }}>{compte.prenom} {compte.nom}</T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Pastille libelle={TYPES.find((t) => t.valeur === type)?.libelle ?? type} fond="rgba(255,255,255,0.18)" encre={fixe.blanc} />
              {ville ? <Pastille libelle={ville} fond="rgba(255,255,255,0.18)" encre={fixe.blanc} /> : null}
              <Pastille libelle={compte.email} fond="rgba(255,255,255,0.18)" encre={fixe.blanc} style={{ flexShrink: 1 }} />
            </View>
          </View>
        </Apparition>

        {succes ? <Encart genre="ok">{succes}</Encart> : null}
        {erreurEnregistrement ? <Encart genre="erreur">{erreurEnregistrement}</Encart> : null}

        <Apparition index={2}>
        <View style={{ backgroundColor: c.blanc, borderRadius: rayon.carte, padding: 14, marginBottom: 16 }}>
          <TitreSection style={{ marginBottom: 14 }}>Mon établissement</TitreSection>
          <Champ etiquette="Nom" value={nom} onChangeText={setNom} />
          {typeModifiable ? (
            <Selecteur etiquette="Type" valeur={type} onChange={setType} options={TYPES} />
          ) : (
            <View style={{ marginBottom: 16, gap: 4 }}>
              <T taille={fs[4]} poids={700}>Type de compte</T>
              <T taille={fs[4]}>{TYPES.find((t) => t.valeur === type)?.libelle ?? type}</T>
              <T taille={fs[4]} couleur={c.gris}>
                Lié à ta formule, il ne peut plus changer. Écris-nous si ton activité a changé.
              </T>
            </View>
          )}
          {optionsAmbiance.length > 0 ? (
            <Selecteur
              etiquette={type === 'bar' ? 'Thème du bar' : 'Type de cuisine'}
              valeur={optionsAmbiance.some((o) => o.valeur === ambiance) ? ambiance : ''}
              onChange={setAmbiance}
              options={[{ valeur: '', libelle: 'Non précisé' }, ...optionsAmbiance]}
            />
          ) : null}
          <Champ etiquette="Ville" value={ville} onChangeText={setVille} />
          <Champ etiquette="Adresse" value={adresse} onChangeText={setAdresse} placeholder="Numéro et rue" />
          <Champ etiquette="Horaires" value={horaires} onChangeText={setHoraires} maxLength={200}
            placeholder="Du mardi au samedi, 18 h - 2 h" aide="Affichés sur ta fiche, que les étudiants ouvrent depuis Réseau ou tes événements." />
          <Champ etiquette="Présentation" value={description} onChangeText={setDescription} multiligne maxLength={600} numberOfLines={4}
            placeholder="Ce qui fait ton lieu : l’ambiance, la spécialité, la terrasse..." />

          <T taille={fs[4]} poids={500} couleur={c.gris} style={{ marginBottom: 4 }}>Position sur la carte</T>
          <T taille={fs[4]} couleur={c.gris} style={{ marginBottom: 10 }}>
            Touche la carte pour placer l&apos;épingle — c&apos;est elle qui te situe sur la carte interactive des soirées.
          </T>
          <View style={{ height: 220, borderRadius: rayon.bouton, overflow: 'hidden', marginBottom: 16, borderWidth: 1, borderColor: c.line2, backgroundColor: c.surface2 }}>
            <MapView
              provider={PROVIDER_DEFAULT}
              style={{ flex: 1 }}
              initialRegion={position ? { ...position, latitudeDelta: 0.02, longitudeDelta: 0.02 } : REGION_DEFAUT}
              onPress={placerEpingle}
            >
              {position ? (
                <Marker
                  coordinate={position}
                  draggable
                  onDragEnd={(e) => setPosition(e.nativeEvent.coordinate)}
                  pinColor={c.rouge}
                />
              ) : null}
            </MapView>
          </View>

          <Bouton libelle="Enregistrer" plein chargement={enregistrement} onPress={enregistrer} />
        </View>
        </Apparition>

        <Apparition index={3}>
          <Raccourci icone="image" libelle="Photos de l'établissement" detail="La galerie de ta page" onPress={() => router.push('/photos')} />
          <Raccourci icone="carte" libelle="Ma formule" detail="Ta formule et l'usage du mois" onPress={() => router.push('/abonnement')} />
        </Apparition>

        <Apparition index={4}>
          {PAGES_LEGALES.map(({ slug, libelle }) => (
            <Raccourci key={slug} icone="info" libelle={libelle} detail="Les règles d'Outsee" onPress={() => router.push(`/legal/${slug}` as never)} />
          ))}
        </Apparition>

        <Apparition index={5}>
          <Raccourci icone="cadenas" libelle="Mon compte" detail="Changer d'e-mail ou de mot de passe" onPress={() => router.push('/compte' as never)} />
          <Raccourci icone="info" libelle="Aide et contact" detail="Écrire à l'équipe Outsee" onPress={() => ecrireALEquipe(compte.email)} />
        </Apparition>

        <Bouton testID="deconnexion" libelle="Se déconnecter" icone="deconnexion" variante="contour" plein onPress={deconnexion} style={{ marginTop: 10 }} />
        <Bouton libelle="Supprimer mon compte" variante="texte" plein onPress={() => router.push('/supprimer-compte' as never)} style={{ marginTop: 12 }} />
      </Contenu>
    </Ecran>
  );
}
