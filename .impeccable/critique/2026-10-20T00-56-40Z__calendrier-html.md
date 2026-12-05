---
target: calendrier
total_score: 24
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 3
target_identity: "file:C:\\Users\\Admin\\Documents\\GitHub\\LNHQ-Draft-list\\calendrier.html"
target_fingerprint: "sha256:970ccc44d630e6fdf4afc6bb310bde3d4d6d1a6abebb9031531e69c02642e328"
target_path: "C:\\Users\\Admin\\Documents\\GitHub\\LNHQ-Draft-list\\calendrier.html"
timestamp: 2026-10-20T00-56-40Z
slug: calendrier-html
---
# Critique — Calendrier (calendrier.html), 24/40 (Acceptable)

Méthode : dual-agent (A : revue de design · B : détecteur + navigateur). Critique conjointe avec index.html.

| # | Heuristique | Note | Problème |
|---|---|---|---|
| 1 | Visibilité de l'état | 3 | « actualisation en cours… » reste affiché si l'actualisation échoue (613, 920) |
| 2 | Monde réel | 2 | « 7:00 PM » tel quel (798), noms d'équipe en anglais, « 84.7% », fr-FR (610) |
| 3 | Contrôle | 2 | Filtre d'équipe absent de l'URL ; window.scrollTo sans effet (748) |
| 4 | Cohérence | 2 | Deux boutons rouges « Soumettre un résultat » (334) ; fenêtre d'équipe différente des menus |
| 5 | Prévention des erreurs | 3 | — |
| 6 | Reconnaissance | 2 | Lignes cliquables sans indice visuel ; logos des gardiens sans nom |
| 7 | Flexibilité | 3 | Bonne navigation par semaine ; pas de recherche ni de « mon équipe » |
| 8 | Minimalisme | 2 | Premier match à y = 990 px sur un écran de 375×812 ; « 2e G » coupe les codes d'équipe |
| 9 | Récupération | 3 | — |
| 10 | Aide | 2 | Règle du 2e gardien non expliquée, sans lien vers le règlement |

## Est-ce que le design appartient à la LNHQ ?
Oui : panneau du 2e gardien, pastilles « 2e G », fiche de match avec photo.
Détecteur : source 3 (faible contraste ×2, image sans src = faux positif) ; navigateur 17 (« Cette semaine » 2,2:1, plage de dates 3,6:1, « Illégales » 3,6:1, .match-2eg ×14 à 2,9:1 et 10 px).

## Problèmes prioritaires
- [P0] Sur téléphone, le calendrier est sous la ligne de flottaison : .cal-gauche (bouton + #gardiens 659 px) passe avant #groupsWrap sous 1100 px. Réduire le gardien à une ligne sur téléphone ; retirer .cal-resultat en double. → layout
- [P1] Fenêtre de sélection d'équipe : le focus s'échappe, pas de retour du focus, style imbriqué (90), pas de recherche ni de « mon équipe ». Passer en <dialog> showModal. → harden
- [P1] Pas en français du Québec : heures, noms d'équipe, nombres. → clarify
- [P1] La pastille « 2e G » coupe les codes d'équipe sur téléphone (186). → adapt
- [P2] Contraste et sémantique : .sem-aujourdhui 2,2:1 ; .jour-tete ≈ 4,1:1 ; .match-2eg 10 px à 2,9:1 ; role=button avec liens imbriqués ; logos des gardiens alt="". → audit

## Signaux d'alarme par profil
- DG après un match : vue « Toutes les équipes » par défaut, sous le panneau gardien ; aucun signe que son résultat a été reçu.
- Casey : ≈ 1000 px de défilement avant le premier match.
- Sam : le focus s'échappe de la fenêtre ; grilles des gardiens muettes ; changement de semaine non annoncé.
- Alex : pas de lien direct ?equipe= ; pas de recherche.

## Mineur
≈ 110 lignes de CSS mort (13-124) ; « aujourd'hui » marqué par un anneau de 1 px ; transform au survol de .cal-resultat sans reduced-motion ; « Prol. » en 10,5 px.

## Questions
Le 2e gardien sur sa propre page ? « Mon équipe » retenue par défaut ?
