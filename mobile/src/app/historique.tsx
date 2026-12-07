/**
 * Historique de mes sorties — ouvert depuis l'onglet Pass et depuis Moi.
 *
 * Il vivait en bas de l'onglet Pass et l'allongeait à chaque sortie. Il est
 * rangé ici par mois, le plus récent ouvert, les autres repliés. Les données
 * sont celles de wallet.php (historique paginé : « Voir plus » charge la
 * page suivante, cumulée).
 *
 * Retour du 4 décembre 2026 : ouvert depuis la tuile « Économies » de Moi
 * (?vue=economies), il s'ouvre sur le total économisé et chaque mois dit
 * ce qu'il a fait gagner.
 */

import React, { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { api, ErreurApi, type Pass } from '../api';
import { Bouton } from '../composants/Bouton';
import { Chargement, Contenu, Ecran, EnTete, Erreur } from '../composants/Ecran';
import { useChargementAuRetour } from '../fraicheur';
import { BoutonRetour } from '../composants/Elements';
import { Icone } from '../composants/Icone';
import { LigneHistorique } from '../composants/LignesPass';
import { Display, T } from '../composants/Texte';
import { formatEuros } from '../regles';
import { parMois } from '../regroupement';
import { useJeton } from '../session';
import { fs, lh, rayon } from '../theme';
import { useTheme } from '../useTheme';

export default function Historique() {
  const { c } = useTheme();
  const jeton = useJeton();
  const params = useLocalSearchParams<{ vue?: string; total?: string }>();
  const vueEconomies = params.vue === 'economies';
  const totalEconomies = Number(params.total ?? 0) || 0;

  const [page, setPage] = useState(1);
  const [historique, setHistorique] = useState<Pass[] | null>(null);
  const [aSuivre, setASuivre] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [suite, setSuite] = useState(false);
  const [ouverts, setOuverts] = useState<Record<string, boolean>>({});

  const charger = useCallback(async (p: number) => {
    try {
      setErreur(null);
      const rep = await api.wallet(jeton, p);
      setHistorique(rep.historique);
      setASuivre(rep.pagination.a_suivre);
    } catch (e) {
      setErreur(e instanceof ErreurApi ? e.message : 'Chargement impossible.');
    } finally {
      setSuite(false);
    }
  }, [jeton]);

  // Au retour (après un avis laissé, par exemple) : rechargé seulement après
  // une écriture ou passé une minute, pas à chaque passage.
  const chargerPages = useCallback(() => charger(page), [charger, page]);
  useChargementAuRetour(chargerPages);

  const mois = parMois(historique ?? []);

  return (
    <Ecran avecBarre={false}>
      <EnTete>
        <BoutonRetour style={{ marginBottom: 18 }} />
        <Display taille={fs[8]}>{vueEconomies ? 'Mes\néconomies.' : 'Mes\nsorties.'}</Display>
        {vueEconomies ? (
          <View style={{ marginTop: 14, backgroundColor: c.succesClair, borderRadius: rayon.tuile, padding: 16 }}>
            <T taille={fs[3]} couleur={c.succes} poids={600}>Économisé depuis ton inscription</T>
            <Display taille={fs[8]} couleur={c.succes} style={{ marginTop: 4 }}>{formatEuros(totalEconomies)}</Display>
          </View>
        ) : null}
        <T taille={fs[4]} couleur={c.gris} interligne={lh.snug} style={{ marginTop: 10 }}>
          {vueEconomies
            ? 'Chaque sortie, mois par mois, avec ce que la réduction t\'a fait gagner.'
            : 'Tes pass passés, mois par mois. Après un check-in, tu peux laisser un avis.'}
        </T>
      </EnTete>

      <Contenu>
        {erreur ? (
          <Erreur message={erreur} onReessayer={() => charger(page)} />
        ) : historique === null ? (
          <Chargement />
        ) : mois.length === 0 ? (
          <View style={{ backgroundColor: c.blanc, borderRadius: rayon.carte, padding: 18 }}>
            <T taille={fs[4]} poids={600}>Pas encore de sortie passée.</T>
            <T taille={fs[3]} couleur={c.gris} interligne={lh.snug} style={{ marginTop: 6 }}>
              Tes pass apparaîtront ici une fois l&apos;événement passé.
            </T>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {mois.map((g, i) => {
              const ouvert = ouverts[g.cle] ?? i === 0;
              const checkins = g.elements.filter((p) => p.statut === 'checkin').length;
              const gagne = g.elements.reduce((t, p) => t + (p.economie ?? 0), 0);
              return (
                <View key={g.cle} style={{ backgroundColor: c.blanc, borderRadius: rayon.tuile, overflow: 'hidden' }}>
                  <Pressable
                    onPress={() => setOuverts((o) => ({ ...o, [g.cle]: !ouvert }))}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: ouvert }}
                    accessibilityLabel={`${g.libelle}, ${g.elements.length} sortie${g.elements.length > 1 ? 's' : ''}`}
                    style={{ minHeight: 48, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                  >
                    <T taille={fs[4]} poids={700} style={{ flex: 1 }}>{g.libelle}</T>
                    <T taille={fs[3]} couleur={c.gris}>
                      {vueEconomies
                        ? (gagne > 0 ? `${formatEuros(gagne)} économisés` : `${g.elements.length} sortie${g.elements.length > 1 ? 's' : ''}`)
                        : `${g.elements.length} sortie${g.elements.length > 1 ? 's' : ''}${checkins ? `, ${checkins} check-in` : ''}`}
                    </T>
                    <View style={{ transform: [{ rotate: ouvert ? '180deg' : '0deg' }] }}>
                      <Icone nom="chevron-b" taille={18} couleur={c.gris} />
                    </View>
                  </Pressable>
                  {ouvert ? (
                    <View style={{ paddingHorizontal: 14 }}>
                      {/* Chaque ligne, la première comprise, est séparée de ce qui la précède (l'en-tête du mois). */}
                      {g.elements.map((p) => (
                        <LigneHistorique key={`${p.genre ?? 'soiree'}-${p.id}`} p={p} separateur />
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
            {aSuivre ? (
              <Bouton libelle="Voir des sorties plus anciennes" variante="contour" plein chargement={suite}
                onPress={() => { setSuite(true); setPage((p) => p + 1); }} style={{ marginTop: 6 }} />
            ) : null}
          </View>
        )}
      </Contenu>
    </Ecran>
  );
}
