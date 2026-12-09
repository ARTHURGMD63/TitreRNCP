#!/usr/bin/env bash
# ============================================================
#  Notes de version d'une build mobile, tirées des commits.
#
#  Usage :  notes_de_version.sh <étiquette> <fichier de sortie>
#           notes_de_version.sh mobile-v65 notes.md
#
#  Écrit la version humaine (champ « version » de mobile/app.json) et le
#  numéro de build (le N de l'étiquette), puis les titres des commits
#  arrivés depuis la build précédente, rangés par type (Conventional
#  Commits) : feat → Nouveautés, fix → Corrections, le reste à part. Les
#  commits de pure maintenance (ci, chore, docs, test, style) ne sont pas
#  listés : ils n'intéressent pas la personne qui installe la build.
#
#  La build précédente est l'étiquette mobile-vM de plus grand M inférieur
#  à N. Sans elle, ou si elle n'est pas dans l'historique récupéré, les
#  notes le disent au lieu d'inventer une liste. Le checkout doit avoir
#  tout l'historique et les étiquettes (actions/checkout, fetch-depth: 0).
#
#  Rejouable en local :  bash .github/scripts/notes_de_version.sh mobile-v64 -
# ============================================================
set -euo pipefail

ETIQUETTE="${1:?étiquette mobile-vN attendue}"
SORTIE="${2:--}"

racine="$(git rev-parse --show-toplevel)"
version="$(sed -n 's/^[[:space:]]*"version":[[:space:]]*"\([^"]*\)".*/\1/p' "$racine/mobile/app.json" | head -n 1)"
build="${ETIQUETTE#mobile-v}"

precedente=""
if [[ "$build" =~ ^[0-9]+$ ]]; then
    while IFS= read -r t; do
        n="${t#mobile-v}"
        if [[ "$n" =~ ^[0-9]+$ ]] && (( n < build )); then
            precedente="$t"
            break
        fi
    done < <(git tag -l 'mobile-v*' --sort=-v:refname)
fi

[ "$SORTIE" = "-" ] || exec > "$SORTIE"

# Titre d'un commit sans son préfixe de type : « feat(mobile): x (#65) » → « x (#65) ».
nettoyer() { sed -E 's/^[a-z]+(\([^)]*\))?!?:[[:space:]]*//'; }

{
    echo "**Outsee ${version:-?} (build ${build})** : build de test."
    echo
    echo "Fichiers : \`Outsee.apk\` (Android, à installer directement) et \`Outsee.ipa\` (iOS, non signé, à installer par Sideloadly)."
    echo

    if [ -z "$precedente" ] || ! git rev-parse -q --verify "$precedente^{commit}" > /dev/null; then
        echo "Pas de build précédente retrouvée : liste des changements indisponible."
    else
        titres="$(git log --no-merges --format=%s "$precedente..$ETIQUETTE")"
        nouveautes="$(grep -E '^feat(\(|!|:)' <<< "$titres" | nettoyer || true)"
        corrections="$(grep -E '^fix(\(|!|:)' <<< "$titres" | nettoyer || true)"
        autres="$(grep -E '^(perf|refactor|revert)(\(|!|:)' <<< "$titres" | nettoyer || true)"

        echo "Changements depuis \`$precedente\` :"
        echo
        if [ -z "$nouveautes$corrections$autres" ]; then
            echo "Aucun changement visible (maintenance seulement)."
        fi
        if [ -n "$nouveautes" ]; then
            echo "### Nouveautés"
            sed 's/^/- /' <<< "$nouveautes"
            echo
        fi
        if [ -n "$corrections" ]; then
            echo "### Corrections"
            sed 's/^/- /' <<< "$corrections"
            echo
        fi
        if [ -n "$autres" ]; then
            echo "### Performance et code"
            sed 's/^/- /' <<< "$autres"
            echo
        fi
    fi
}
