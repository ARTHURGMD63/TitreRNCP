/**
 * Moi — profil.php.
 *
 * Refonte 2026-11 : une vitrine. Une carte bleue porte l'avatar, le nom,
 * « école, promo » et les compteurs d'abonnés et d'abonnements ; dessous,
 * les hashtags (les centres d'intérêt), « Modifier », et les trois tuiles
 * Sorties, Niveau et Économies. Puis, comme avant : XP et badges, Apparence,
 * liens légaux, compte et déconnexion.
 *
 * Le formulaire « Mon Profil » est parti dans son propre écran, Modifier le
 * profil (profil/modifier.tsx), ouvert par « Modifier ».
 *
 * Retour du 4 décembre 2026 : la photo de profil, en grand à côté du nom,
 * s'ajoute ou se change d'un appui ; les tuiles sont de vrais boutons,
 * sans pictogramme : « Sorties » et « Économies » ouvrent l'historique (la
 * seconde sur le total économisé), « Niveau » remplace « Squads », qui
 * n'existe plus, et ouvre le classement.
 */

import React, { useCallback, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';

import { useChargementAuRetour } from '../../fraicheur';
import { api, type Badge, type ReponseMoi } from '../../api';
import { PAGES_LEGALES } from '../../legal';
import { Apparition, Compteur, PressableAnime } from '../../composants/Animations';
import { Bouton } from '../../composants/Bouton';
import { EnTeteApp, useRubrique } from '../../composants/Design';
import { Chargement, Contenu, EnTete, Ecran, Erreur } from '../../composants/Ecran';
import { Avatar, Jauge } from '../../composants/Elements';
import { estIcone, Icone, type NomIcone } from '../../composants/Icone';
import { Display, Mono, T } from '../../composants/Texte';
import { useToast } from '../../composants/Toast';
import { nombre } from '../../format';
import { formatEuros } from '../../regles';
import { ecrireALEquipe } from '../../contact';
import { useJeton, useSession } from '../../session';
import { couleurCss, encreSur, fixe, fs, halo, hauteurBouton, lh, mono, police, rayon, sans } from '../../theme';
import { useTheme } from '../../useTheme';

function CarteProfil({ children, style }: { children: React.ReactNode; style?: object }) {
  const { c } = useTheme();
  return (
    <View style={[{ backgroundColor: c.blanc, borderRadius: rayon.carte, padding: 14, marginBottom: 16 }, style]}>
      {children}
    </View>
  );
}

function TitreSection({ icone, children }: { icone: NomIcone; children: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 }}>
      <View style={{ marginRight: 4 }}><Icone nom={icone} taille={20} couleur={c.noir} /></View>
      <T taille={17} poids={700} accessibilityRole="header" style={{ letterSpacing: -0.02 * 17 }}>{children}</T>
    </View>
  );
}

function PastilleBadge({ b, verrouille, largeur }: { b: Badge; verrouille?: boolean; largeur: number }) {
  const { c } = useTheme();
  return (
    <View style={{ width: largeur, alignItems: 'center', gap: 8 }} accessible accessibilityLabel={b.nom + (verrouille ? ', à débloquer' : '')}>
      {verrouille ? (
        <View style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderStyle: 'dashed', borderColor: c.line2, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: police.display, fontSize: fs[4], color: c.gris }}>?</Text>
        </View>
      ) : (
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: couleurCss(b.couleur, c, c.lime), alignItems: 'center', justifyContent: 'center' }}>
          {estIcone(b.icon) ? <Icone nom={b.icon} taille={22} couleur={encreSur(couleurCss(b.couleur, c, c.lime))} /> : null}
        </View>
      )}
      <T taille={fs[2]} interligne={lh.snug} couleur={verrouille ? c.gris : c.grisFonce} style={{ textAlign: 'center' }}>{b.nom}</T>
    </View>
  );
}

export default function Moi() {
  const { c, choisir, preference } = useTheme();
  const bleu = useRubrique('bleu');
  const jeton = useJeton();
  const { deconnexion } = useSession();
  const [largeurGrille, setLargeurGrille] = useState(0);

  const [donnees, setDonnees] = useState<ReponseMoi | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [rafraichit, setRafraichit] = useState(false);

  const toast = useToast();
  const dejaCharge = useRef(false);

  const charger = useCallback(async () => {
    try {
      setErreur(null);
      setDonnees(await api.pageMoi(jeton));
      dejaCharge.current = true;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Chargement impossible.';
      // Déjà affiché : la page reste, l'échec est dit par un toast.
      if (dejaCharge.current) toast(message, 'error');
      else setErreur(message);
    } finally {
      setRafraichit(false);
    }
  }, [jeton, toast]);

  useChargementAuRetour(charger);

  const modifier = () => router.push('/profil/modifier' as never);

  if (!donnees) {
    return (
      <Ecran>
        {erreur ? <Erreur message={erreur} onReessayer={charger} /> : <Chargement />}
      </Ecran>
    );
  }

  const { moi, xp } = donnees;

  return (
    <Ecran rafraichit={rafraichit} onRafraichir={() => { setRafraichit(true); void charger(); }}>
      <EnTete style={{ paddingBottom: 4 }}>
        <Apparition index={0}>
          <EnTeteApp onNotifications={() => router.navigate('/notifications')} />
        </Apparition>
      </EnTete>

      <Contenu style={{ paddingTop: 0 }}>
        {/* La carte de profil : aplat bleu, texte blanc. */}
        <Apparition index={1}>
          <View style={[{ backgroundColor: bleu.accent, borderRadius: rayon.carte, padding: 14, gap: 12, marginBottom: 16 }, halo(bleu.accent)]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <PressableAnime onPress={modifier} accessibilityRole="button"
                accessibilityLabel={moi.photo_url ? 'Changer ma photo de profil' : 'Ajouter une photo de profil'}>
                <Avatar photo={moi.photo_url} prenom={moi.prenom} taille={76} fond={fixe.blanc} />
                <View style={{ position: 'absolute', right: -2, bottom: -2, width: 28, height: 28, borderRadius: 14, backgroundColor: c.noir, borderWidth: 2, borderColor: bleu.accent, alignItems: 'center', justifyContent: 'center' }}>
                  <Icone nom={moi.photo_url ? 'crayon' : 'plus'} taille={14} couleur={c.surEncre} />
                </View>
              </PressableAnime>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text accessibilityRole="header" numberOfLines={2} style={{ fontFamily: sans(700), fontSize: 20, lineHeight: 20 * 1.15, letterSpacing: -0.035 * 20, color: fixe.blanc }}>
                  {moi.prenom} {moi.nom}
                </Text>
                <T taille={fs[4]} couleur={bleu.surAccent2} style={{ marginTop: 4 }}>{moi.ecole ?? '—'}, {moi.promo ?? '—'}</T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[
                { n: moi.nb_abonnes, l: moi.nb_abonnes > 1 ? 'abonnés' : 'abonné', type: 'abonnes' },
                { n: moi.nb_abonnements, l: moi.nb_abonnements > 1 ? 'abonnements' : 'abonnement', type: 'abonnements' },
              ].map((x, i) => (
                <PressableAnime
                  key={x.type}
                  onPress={() => router.navigate({ pathname: '/abonnements', params: { type: x.type, n: String(Date.now()) } })}
                  accessibilityRole="link"
                  accessibilityLabel={`${x.n} ${x.l}`}
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8, minHeight: 46, paddingVertical: 12, paddingHorizontal: 16, borderRadius: rayon.bouton, backgroundColor: 'rgba(255,255,255,0.16)' }}
                >
                  <Compteur valeur={x.n} delai={i * 120} style={{ fontFamily: sans(700), fontSize: 19, color: fixe.blanc, fontVariant: ['tabular-nums'] }} />
                  <T taille={fs[4]} couleur={bleu.surAccent2}>{x.l}</T>
                </PressableAnime>
              ))}
            </View>
          </View>
        </Apparition>

        {/* Les hashtags (centres d'intérêt) et « Modifier ». */}
        <Apparition index={2}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
            {moi.interets.map((i) => (
              <PressableAnime key={i} onPress={() => router.navigate({ pathname: '/personnes', params: { interest: i, n: String(Date.now()) } })} accessibilityRole="link"
                accessibilityLabel={`Voir les étudiants qui aiment ${i}`}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, backgroundColor: c.blanc, borderRadius: rayon.bouton }}>
                <T taille={fs[4]} poids={500}>#{i}</T>
              </PressableAnime>
            ))}
            <PressableAnime onPress={modifier} accessibilityRole="button" accessibilityLabel={moi.interets.length ? 'Modifier mon profil' : 'Ajouter mes centres d\'intérêt'}
              style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, backgroundColor: c.noir, borderRadius: rayon.bouton }}>
              <Icone nom="crayon" taille={17} couleur={c.surEncre} />
              <T taille={fs[4]} poids={700} couleur={c.surEncre}>{moi.interets.length ? 'Modifier' : 'Ajoute tes centres d\'intérêt'}</T>
            </PressableAnime>
          </View>
        </Apparition>

        {/* Économies, en grand : un appui ouvre l'historique sur ce qui a
            été économisé, sortie par sortie. */}
        <Apparition index={3}>
          <PressableAnime
            onPress={() => router.push({ pathname: '/historique', params: { vue: 'economies', total: String(moi.economies) } } as never)}
            accessibilityRole="button"
            accessibilityLabel={`Économies : ${formatEuros(moi.economies)}. Voir le détail`}
            testID="tuile-economies"
            style={{ backgroundColor: c.succesClair, borderRadius: rayon.carte, paddingVertical: 18, paddingHorizontal: 18, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}
          >
            <View style={{ flex: 1 }}>
              <T taille={fs[4]} poids={600} couleur={c.succes}>Économies</T>
              <Compteur valeur={moi.economies} format={(n: number) => formatEuros(n === moi.economies ? moi.economies : Math.round(n))} delai={240}
                style={{ fontFamily: sans(700), fontSize: 34, letterSpacing: -0.03 * 34, color: c.succes, fontVariant: ['tabular-nums'], marginTop: 2 }} />
              <T taille={fs[3]} couleur={c.succes} style={{ marginTop: 2 }}>Voir le détail de mes sorties</T>
            </View>
            <View style={{ transform: [{ rotate: '-90deg' }] }}>
              <Icone nom="chevron-d" taille={22} couleur={c.succes} />
            </View>
          </PressableAnime>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 24 }}>
            {[
              { l: moi.nb_sorties > 1 ? 'Sorties' : 'Sortie', v: moi.nb_sorties, aller: () => router.push('/historique' as never), libelle: 'Voir l\'historique de mes sorties', test: 'tuile-sorties' },
              { l: 'Niveau', v: xp.niveau, aller: () => router.navigate('/classement'), libelle: 'Voir le classement', test: 'tuile-niveau' },
            ].map((t, i) => (
              <PressableAnime key={t.test} onPress={t.aller} accessibilityRole="button" accessibilityLabel={`${t.v} ${t.l}. ${t.libelle}`} testID={t.test}
                style={{ flex: 1, backgroundColor: c.blanc, borderRadius: rayon.tuile, padding: 14, gap: 4 }}>
                <Compteur valeur={t.v} format={(n: number) => String(Math.round(n))} delai={360 + i * 120}
                  style={{ fontFamily: sans(700), fontSize: 24, letterSpacing: -0.03 * 24, color: c.noir, fontVariant: ['tabular-nums'] }} />
                <T taille={fs[4]} couleur={c.gris}>{t.l}</T>
              </PressableAnime>
            ))}
          </View>
        </Apparition>

        {/* XP et badges */}
        <CarteProfil>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: bleu.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Display taille={fs[6]} couleur={fixe.blanc}>{xp.niveau}</Display>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
                <Mono couleur={c.grisFonce}>Niveau {xp.niveau}</Mono>
                <Text style={{ fontFamily: mono(500), fontSize: fs[4], color: bleu.texteDoux }}>{nombre(xp.total)} / {nombre(xp.suivant)} XP</Text>
              </View>
              <Jauge pourcentage={xp.progres} piste={c.surface2} remplissage={bleu.accent} hauteur={8} />
            </View>
          </View>

          <T taille={fs[4]} couleur={c.gris} style={{ marginTop: 16, marginBottom: 18 }}>
            {xp.stats.events} sorties, {xp.stats.squads} parties de sport, {xp.stats.follows} abonnements, {xp.stats.avis} avis
          </T>

          {/* grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)) ; gap: 16px 10px */}
          <View onLayout={(e) => setLargeurGrille(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16, columnGap: 10 }}>
            {largeurGrille > 0 ? (() => {
              const colonnes = Math.max(1, Math.floor((largeurGrille + 10) / (76 + 10)));
              // Arrondi vers le bas : un demi-pixel de trop renvoie la dernière colonne à la ligne.
              const largeur = Math.floor((largeurGrille - (colonnes - 1) * 10) / colonnes);
              return [
                ...xp.obtenus.map((b) => <PastilleBadge key={b.code} b={b} largeur={largeur} />),
                ...xp.a_debloquer.map((b) => <PastilleBadge key={b.code} b={b} verrouille largeur={largeur} />),
              ];
            })() : null}
          </View>

          <Bouton libelle="Voir le classement" icone="trophee" variante="contour" plein onPress={() => router.navigate('/classement')} style={{ marginTop: 18 }} />
        </CarteProfil>

        {/* Apparence */}
        <CarteProfil>
          <TitreSection icone="soleil">Apparence</TitreSection>
          {/* Le choix actif porte une coche : la seule couleur du contour ne
              suffisait pas à le distinguer (WCAG 1.4.1). */}
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={() => choisir('systeme')} accessibilityRole="radio" accessibilityState={{ checked: preference === 'systeme' }}
              style={{ flex: 1, minHeight: hauteurBouton.normal, paddingHorizontal: 6, borderRadius: rayon.bouton, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: c.surface2, borderWidth: 2, borderColor: preference === 'systeme' ? bleu.accent : c.surface2 }}>
              <Icone nom="engrenage" taille={15} couleur={c.noir} />
              <Text numberOfLines={1} style={{ fontFamily: sans(700), fontSize: fs[4], color: c.noir }}>Système</Text>
              {preference === 'systeme' ? <Icone nom="check" taille={14} couleur={c.noir} trait={2.5} /> : null}
            </Pressable>
            <Pressable onPress={() => choisir('clair')} accessibilityRole="radio" accessibilityState={{ checked: preference === 'clair' }}
              style={{ flex: 1, minHeight: hauteurBouton.normal, paddingHorizontal: 6, borderRadius: rayon.bouton, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: fixe.craie, borderWidth: 2, borderColor: preference === 'clair' ? bleu.accent : '#D4D4DC' }}>
              <Icone nom="soleil-petit" taille={15} couleur={fixe.basalte} />
              <Text numberOfLines={1} style={{ fontFamily: sans(700), fontSize: fs[4], color: fixe.basalte }}>Clair</Text>
              {preference === 'clair' ? <Icone nom="check" taille={14} couleur={fixe.basalte} trait={2.5} /> : null}
            </Pressable>
            <Pressable onPress={() => choisir('sombre')} accessibilityRole="radio" accessibilityState={{ checked: preference === 'sombre' }}
              style={{ flex: 1, minHeight: hauteurBouton.normal, paddingHorizontal: 6, borderRadius: rayon.bouton, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: '#0E0E12', borderWidth: 2, borderColor: preference === 'sombre' ? bleu.accent : '#3A3A44' }}>
              <Icone nom="lune" taille={15} couleur={fixe.craie} />
              <Text numberOfLines={1} style={{ fontFamily: sans(700), fontSize: fs[4], color: fixe.craie }}>Sombre</Text>
              {preference === 'sombre' ? <Icone nom="check" taille={14} couleur={fixe.craie} trait={2.5} /> : null}
            </Pressable>
          </View>
        </CarteProfil>

        {/* Légal */}
        <CarteProfil style={{ padding: 0, overflow: 'hidden' }}>
          {PAGES_LEGALES.map(({ slug, libelle: l }, i) => (
            <Pressable key={slug} onPress={() => router.push(`/legal/${slug}` as never)} accessibilityRole="link"
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 46, paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: i < 2 ? 1 : 0, borderBottomColor: c.grisClair }}>
              <T taille={fs[4]} poids={500}>{l}</T>
              <Icone nom="chevron-d" taille={18} couleur={c.gris} />
            </Pressable>
          ))}
        </CarteProfil>

        {/* Compte */}
        <CarteProfil style={{ padding: 0, overflow: 'hidden' }}>
          <View style={{ paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: c.grisClair, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Mono>Email</Mono>
            <T taille={fs[2]} poids={600}>{moi.email}</T>
          </View>
          <View style={{ paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: c.grisClair, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Mono>Depuis</Mono>
            <T taille={fs[2]} poids={600}>{moi.depuis}</T>
          </View>
          <Pressable onPress={() => router.push('/historique' as never)} accessibilityRole="button" testID="historique-sorties"
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 46, paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: c.grisClair }}>
            <T taille={fs[4]} poids={500}>Historique de mes sorties</T>
            <Icone nom="chevron-d" taille={18} couleur={c.gris} />
          </Pressable>
          <Pressable onPress={() => router.push('/compte' as never)} accessibilityRole="button" testID="mon-compte"
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 46, paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: c.grisClair }}>
            <T taille={fs[4]} poids={500}>Changer d&apos;e-mail ou de mot de passe</T>
            <Icone nom="chevron-d" taille={18} couleur={c.gris} />
          </Pressable>
          <Pressable onPress={() => ecrireALEquipe(moi.email)} accessibilityRole="button" testID="aide-contact"
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 46, paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: c.grisClair }}>
            <T taille={fs[4]} poids={500}>Aide et contact</T>
            <Icone nom="chevron-d" taille={18} couleur={c.gris} />
          </Pressable>
          <Pressable onPress={() => router.push('/bloques' as never)} accessibilityRole="button" testID="personnes-bloquees"
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 46, paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: c.grisClair }}>
            <T taille={fs[4]} poids={500}>Personnes bloquées</T>
            <Icone nom="chevron-d" taille={18} couleur={c.gris} />
          </Pressable>
          <Pressable onPress={deconnexion} accessibilityRole="button" testID="deconnexion" style={{ paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Icone nom="deconnexion" taille={16} couleur={c.surRougeClair} />
            <Text style={{ fontFamily: sans(700), fontSize: fs[4], color: c.surRougeClair }}>Se déconnecter</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/supprimer-compte' as never)} accessibilityRole="button" style={{ paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderTopWidth: 1, borderTopColor: c.grisClair }}>
            <Icone nom="interdit" taille={16} couleur={c.gris} />
            <Text style={{ fontFamily: sans(600), fontSize: fs[3], color: c.gris }}>Supprimer mon compte</Text>
          </Pressable>
        </CarteProfil>
      </Contenu>
    </Ecran>
  );
}
