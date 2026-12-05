# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Les DG (directeurs généraux)** : une trentaine de joueurs humains, un par équipe de la LNH (32 équipes, liste dans `site-nav.js`). Deux situations principales :
  - **En gestion** : ils consultent la masse salariale, les agents libres, les enchères, les transactions et l'ordre du draft pour bâtir leur équipe.
  - **Après un match** : souvent sur leur téléphone, ils soumettent le résultat (publier.lnhq.ca), puis regardent le classement, les résultats et les stats.
- **Les dirigeants de la ligue** : ils publient les annonces, approuvent les transactions et les inscriptions des DG, et tiennent le classeur Google Sheets à jour.

Le public extérieur à la ligue n'est pas un public visé.

## Product Purpose

La LNHQ est une ligue en ligne sur EA SPORTS NHL 27 : chaque DG gère une équipe de la LNH (contrats, masse salariale, enchères d'agents libres, transactions, draft) et joue les matchs de son équipe contre les autres DG. lnhq.ca est le centre de la ligue : il rassemble les nouvelles, la saison (calendrier, résultats, classement, stats), le marché, les données des équipes et les règlements. Le site réussit quand un DG trouve l'information exacte et à jour en quelques secondes, et quand soumettre un résultat ou miser se fait sans friction.

## Positioning

Ce n'est pas un site de statistiques de la LNH : tout ce qu'il montre vient de la ligue elle-même (contrats, enchères, transactions et résultats joués par les DG), tenu par les dirigeants dans leur propre classeur.

## Operating Context

- **Discord** est le lieu de vie de la ligue : les liens vers le site y circulent (d'où les redirections gardées dans `accueil.html` et `nouvelles-test.html`), et des webhooks y publient les annonces, les agents libres, les échanges approuvés, les rappels du 2e gardien et les débuts de diffusion.
- **Google Sheets** (classeur unique) alimente les pages publiques ; Apps Script (`apps-script/`, déployé avec clasp) gère la publication.
- **publier.lnhq.ca** (Cloudflare Worker derrière Cloudflare Access, `publier/`) : outils des DG — soumettre un résultat (lecture de la photo de fin de match par Gemini), proposer une transaction, miser aux enchères, alignement, gardien, import de stats, publication de nouvelles.
- **api.lnhq.ca / LNHQ TV** (`tv/`) : détecte les DG en direct sur Twitch avec #LNHQ, alimente `tv.html` et la pastille « En direct » de l'accueil.
- Le site public est statique (HTML/CSS/JS sans framework), servi sur lnhq.ca (`CNAME`).

## Capabilities and Constraints

- Le classeur Google Sheets reste la source de vérité ; le site public le lit et ne le remplace pas.
- Les données existantes ne s'écrasent jamais en silence : on complète le vide, et tout écart se règle avec un dirigeant.
- Terminologie de la ligue : DG, dirigeants, annonces / nouvelles / transactions (les trois fils de l'accueil), agents libres, enchères, masse salariale, draft, 2e gardien, Saison 2026-2027.
- Inscription des DG : une demande par équipe, approuvée par un dirigeant, puis connexion à publier.lnhq.ca par code envoyé au courriel. Le courriel n'est jamais affiché sur le site.
- Maquettes en cours, pas encore en production : `maquettes/bureau-dg.html`, `maquettes/centre-equipe.html`.

## Brand Commitments

- Nom : **LNHQ**. Logo : `logo-lnhq.png` ; bandeau de saison : `bandeau-centre.jpg`.
- Logos des 32 équipes dans `Logos/<CODE>.png`.
- Langue : français du Québec, on tutoie les DG.

## Evidence on Hand

- Contenu réel issu du classeur : annonces, nouvelles, transactions, calendrier, résultats, classement, stats, masse salariale, règlements.
- Aucun témoignage, chiffre d'audience ni presse : ne pas en inventer.

## Product Principles

1. **Le classeur fait foi.** Le site reflète les données de la ligue fidèlement et à jour ; il n'invente ni ne corrige rien de son côté.
2. **Le téléphone d'abord.** La plupart des visites viennent d'un lien Discord, sur mobile, souvent juste après un match.
3. **Le geste le plus fréquent est le plus proche.** Soumettre un résultat reste à un toucher, partout sur le site.
4. **En français, entre DG.** Un ton direct et familier, le vocabulaire de la ligue, pas de jargon technique.
