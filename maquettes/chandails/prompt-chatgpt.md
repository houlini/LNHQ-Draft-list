# Chandails retirés : prompts pour ChatGPT

Les chandails générés par ChatGPT remplacent le chandail peint dans le cadre du bureau DG. ChatGPT doit toujours repartir de la même image de base (le bureau avec le chandail gris pâle vu de dos) pour que le cadrage reste identique : c'est ce qui permet de découper le cadre et de le coller dans la scène.

## Marche à suivre

1. Ouvre une conversation ChatGPT et joins l'**image de base** : le bureau avec le chandail gris vu de dos, 1672 × 941.
2. Colle le **message de départ** (une seule fois par conversation).
3. Pour chaque joueur, colle **une ligne de demande**, une à la fois. Si tu as une vraie photo du dos du chandail (boutique, photo d'archive), joins-la : ça aide beaucoup.
4. Vérifie l'image avec la **liste de contrôle**. Au besoin, demande une correction.
5. Envoie-moi les images réussies en me disant le joueur (ex. « Orr »). Je les découpe et je les intègre.

Après une dizaine d'images, ouvre une nouvelle conversation et recommence à l'étape 1 : ChatGPT respecte moins bien les règles dans une longue conversation.

## Message de départ (à coller une fois)

```
Je vais te demander une série d'images, une à la fois. Voici les règles, valables pour TOUTES les demandes de cette conversation.

IMAGE DE BASE
L'image jointe (1672 × 941) montre un bureau de directeur général de hockey. À gauche, dans un cadre vitré, un chandail de hockey gris pâle uni, vu de dos, suspendu à un cintre. Pour chaque demande, repars TOUJOURS de cette image de base, jamais de l'image précédente.

CE QUE TU FAIS À CHAQUE DEMANDE
Tu repeins UNIQUEMENT ce chandail gris pour qu'il devienne le vrai chandail du joueur demandé, vu de dos, version foncée (colorée), exactement comme il était porté cette saison-là. Base-toi sur ce que tu sais du vrai chandail de cette équipe à cette époque, et sur la photo de référence si je t'en joins une.

FIDÈLE AU VRAI CHANDAIL
- Couleurs exactes du tissu : corps, empiècement des épaules, liserés, bandes, bas des manches, col.
- Géométrie exacte des zones de couleur : forme et hauteur de l'empiècement sur le haut du dos et sur les épaules ; son liseré et la façon dont il descend le long des manches ; position, épaisseur et ordre des bandes des manches et du bas ; couleur du bas des manches ; forme et couleur du col arrière.
- Lettrage : nom au dos (ou aucun nom si je l'indique) dans la police, la couleur, le contour et la position du vrai chandail ; grand numéro au centre du dos avec les vraies couleurs de remplissage et de contour, à sa taille réelle (environ le tiers de la hauteur du dos) ; numéros des manches s'il y en avait. Orthographe exacte, aucune lettre ni chiffre en trop.

IDENTIQUE À L'IMAGE DE BASE
- La silhouette du chandail : même position, même taille, même contour, mêmes manches.
- Les plis, les ombres, l'éclairage chaud du cadre et la texture du tissu, naturels sur les nouvelles couleurs.
- Seul le crochet du cintre dépasse au-dessus du col.
- Tout le reste de l'image, sans aucun changement : cadre, casier, trophée, rondelle, bureau, écrans, calendrier, objets. Même cadrage.

INTERDIT
Aucune étiquette ou marque de fabricant (Fanatics, Adidas, CCM, Nike, etc.), aucun logo inventé, aucun texte ailleurs dans l'image ; ne pas déplacer, agrandir ou redresser le chandail.

FORMAT
PNG, 1672 × 941.

AVANT DE ME DONNER CHAQUE IMAGE, VÉRIFIE
1. Le nom et le numéro sont exacts.
2. L'empiècement et les bandes ont la forme et la place du vrai chandail de cette saison.
3. Rien d'autre n'a changé dans l'image.
Corrige-la avant de me la donner si un point n'est pas respecté.

Réponds seulement « Prêt » ; j'envoie la première demande ensuite.
```

## Ligne de demande (une par joueur)

```
Chandail : [JOUEUR], [ÉQUIPE], saison [SAISON]. Nom au dos : [NOM AU DOS]. Numéro : [NUMÉRO].
```

Exemple :

```
Chandail : Bobby Orr, Bruins de Boston, saison 1971-1972. Nom au dos : AUCUN NOM (avant 1977-1978). Numéro : 4.
```

Tu peux ajouter une phrase de description quand tu connais un détail important, par exemple « bas des manches orange » ou « épaules noires ».

## Liste de contrôle (à chaque image)

- [ ] **Nom** : bien écrit, ou absent si « AUCUN NOM ».
- [ ] **Numéro** : le bon, au dos et sur les manches.
- [ ] **Épaules** : la forme et la hauteur de l'empiècement sont celles du vrai chandail (compare avec une photo si tu as un doute).
- [ ] **Bandes** : bon ordre et bonnes couleurs aux manches et au bas ; bas des manches de la bonne couleur.
- [ ] **Silhouette** : le chandail est à la même place et de la même taille que le gris ; le cadre et le trophée n'ont pas bougé.
- [ ] **Aucune marque** ni étiquette ajoutée.

## Phrases de correction

- Lettrage : `Garde tout identique, corrige seulement le nom : il doit être écrit « ... ». Le numéro est ... .`
- Épaules : `Garde tout identique, corrige seulement l'empiècement des épaules : sur le vrai chandail de cette saison, il ... .`
- Cadrage : `Le chandail a bougé. Repars de l'image de base et garde la silhouette exacte du chandail gris.`
- Image refaite à partir de la mauvaise base : `Repars de l'image de base du début de la conversation (chandail gris), pas de l'image précédente.`

## Les joueurs (170 chandails retirés)

Saison = le milieu de sa carrière avec l'équipe. Les noms au dos ne sont devenus obligatoires dans la LNH qu'en 1977-1978 : avant, numéro seul. Le fichier est le nom sous lequel je range l'image. Gretzky est déjà fait.

| # | Joueur | Équipe | Saison | Nom au dos | Nº | Fichier |
|---|---|---|---|---|---|---|
| 1 | Paul Kariya | Mighty Ducks d’Anaheim | 1998-1999 | KARIYA | 9 | `ANA-kariya.webp` |
| 2 | Teemu Selänne | Mighty Ducks d’Anaheim | 2005-2006 | SELÄNNE | 8 | `ANA-selanne.webp` |
| 3 | Scott Niedermayer | Ducks d’Anaheim | 2007-2008 | NIEDERMAYER | 27 | `ANA-niedermayer.webp` |
| 4 | Ryan Getzlaf | Ducks d’Anaheim | 2013-2014 | GETZLAF | 15 | `ANA-getzlaf.webp` |
| 5 | Bobby Orr | Bruins de Boston | 1971-1972 | AUCUN NOM (avant 1977-1978) | 4 | `BOS-orr.webp` |
| 6 | Ray Bourque | Bruins de Boston | 1989-1990 | BOURQUE | 77 | `BOS-bourque.webp` |
| 7 | Phil Esposito | Bruins de Boston | 1971-1972 | AUCUN NOM (avant 1977-1978) | 7 | `BOS-esposito.webp` |
| 8 | Cam Neely | Bruins de Boston | 1991-1992 | NEELY | 8 | `BOS-neely.webp` |
| 9 | Johnny Bucyk | Bruins de Boston | 1967-1968 | AUCUN NOM (avant 1977-1978) | 9 | `BOS-bucyk.webp` |
| 10 | Eddie Shore | Bruins de Boston | 1933-1934 | AUCUN NOM (avant 1977-1978) | 2 | `BOS-shore.webp` |
| 11 | Dit Clapper | Bruins de Boston | 1937-1938 | AUCUN NOM (avant 1977-1978) | 5 | `BOS-clapper.webp` |
| 12 | Milt Schmidt | Bruins de Boston | 1945-1946 | AUCUN NOM (avant 1977-1978) | 15 | `BOS-schmidt.webp` |
| 13 | Rick Middleton | Bruins de Boston | 1982-1983 | MIDDLETON | 16 | `BOS-middleton.webp` |
| 14 | Willie O’Ree | Bruins de Boston | 1959-1960 | AUCUN NOM (avant 1977-1978) | 22 | `BOS-oree.webp` |
| 15 | Terry O’Reilly | Bruins de Boston | 1978-1979 | O’REILLY | 24 | `BOS-oreilly.webp` |
| 16 | Zdeno Chara | Bruins de Boston | 2013-2014 | CHARA | 33 | `BOS-chara.webp` |
| 17 | Gilbert Perreault | Sabres de Buffalo | 1978-1979 | PERREAULT | 11 | `BUF-perreault.webp` |
| 18 | Dominik Hašek | Sabres de Buffalo | 1996-1997 | HAŠEK | 39 | `BUF-hasek.webp` |
| 19 | Rick Martin | Sabres de Buffalo | 1976-1977 | AUCUN NOM (avant 1977-1978) | 7 | `BUF-martin.webp` |
| 20 | René Robert | Sabres de Buffalo | 1975-1976 | AUCUN NOM (avant 1977-1978) | 14 | `BUF-robert.webp` |
| 21 | Pat LaFontaine | Sabres de Buffalo | 1994-1995 | LAFONTAINE | 16 | `BUF-lafontaine.webp` |
| 22 | Danny Gare | Sabres de Buffalo | 1977-1978 | GARE | 18 | `BUF-gare.webp` |
| 23 | Tim Horton | Sabres de Buffalo | 1973-1974 | AUCUN NOM (avant 1977-1978) | 2 | `BUF-horton.webp` |
| 24 | Ryan Miller | Sabres de Buffalo | 2008-2009 | MILLER | 30 | `BUF-miller.webp` |
| 25 | Ron Francis | Whalers de Hartford | 1992-1993 | FRANCIS | 10 | `CAR-francis.webp` |
| 26 | Rod Brind’Amour | Hurricanes de la Caroline | 2005-2006 | BRIND’AMOUR | 17 | `CAR-brindamour.webp` |
| 27 | Glen Wesley | Hurricanes de la Caroline | 2001-2002 | WESLEY | 2 | `CAR-wesley.webp` |
| 28 | Rick Nash | Blue Jackets de Columbus | 2007-2008 | NASH | 61 | `CBJ-nash.webp` |
| 29 | Jarome Iginla | Flames de Calgary | 2004-2005 | IGINLA | 12 | `CGY-iginla.webp` |
| 30 | Lanny McDonald | Flames de Calgary | 1985-1986 | MCDONALD | 9 | `CGY-mcdonald.webp` |
| 31 | Mike Vernon | Flames de Calgary | 1988-1989 | VERNON | 30 | `CGY-vernon.webp` |
| 32 | Miikka Kiprusoff | Flames de Calgary | 2008-2009 | KIPRUSOFF | 34 | `CGY-kiprusoff.webp` |
| 33 | Stan Mikita | Blackhawks de Chicago | 1969-1970 | AUCUN NOM (avant 1977-1978) | 21 | `CHI-mikita.webp` |
| 34 | Bobby Hull | Blackhawks de Chicago | 1964-1965 | AUCUN NOM (avant 1977-1978) | 9 | `CHI-hull.webp` |
| 35 | Tony Esposito | Blackhawks de Chicago | 1976-1977 | AUCUN NOM (avant 1977-1978) | 35 | `CHI-esposito.webp` |
| 36 | Denis Savard | Blackhawks de Chicago | 1988-1989 | SAVARD | 18 | `CHI-savard.webp` |
| 37 | Glenn Hall | Blackhawks de Chicago | 1962-1963 | AUCUN NOM (avant 1977-1978) | 1 | `CHI-hall.webp` |
| 38 | Pierre Pilote | Blackhawks de Chicago | 1961-1962 | AUCUN NOM (avant 1977-1978) | 3 | `CHI-pilote.webp` |
| 39 | Keith Magnuson | Blackhawks de Chicago | 1974-1975 | AUCUN NOM (avant 1977-1978) | 3 | `CHI-magnuson.webp` |
| 40 | Marián Hossa | Blackhawks de Chicago | 2013-2014 | HOSSA | 81 | `CHI-hossa.webp` |
| 41 | Joe Sakic | Avalanche du Colorado | 2002-2003 | SAKIC | 19 | `COL-sakic.webp` |
| 42 | Patrick Roy | Avalanche du Colorado | 1999-2000 | ROY | 33 | `COL-roy.webp` |
| 43 | Peter Forsberg | Avalanche du Colorado | 2001-2002 | FORSBERG | 21 | `COL-forsberg.webp` |
| 44 | Ray Bourque | Avalanche du Colorado | 2000-2001 | BOURQUE | 77 | `COL-bourque.webp` |
| 45 | Adam Foote | Avalanche du Colorado | 2003-2004 | FOOTE | 52 | `COL-foote.webp` |
| 46 | Milan Hejduk | Avalanche du Colorado | 2005-2006 | HEJDUK | 23 | `COL-hejduk.webp` |
| 47 | Mike Modano | Stars de Dallas | 1999-2000 | MODANO | 9 | `DAL-modano.webp` |
| 48 | Neal Broten | North Stars du Minnesota | 1988-1989 | BROTEN | 7 | `DAL-broten.webp` |
| 49 | Bill Goldsworthy | North Stars du Minnesota | 1972-1973 | AUCUN NOM (avant 1977-1978) | 8 | `DAL-goldsworthy.webp` |
| 50 | Jere Lehtinen | Stars de Dallas | 2002-2003 | LEHTINEN | 26 | `DAL-lehtinen.webp` |
| 51 | Sergei Zubov | Stars de Dallas | 2002-2003 | ZUBOV | 56 | `DAL-zubov.webp` |
| 52 | Gordie Howe | Red Wings de Détroit | 1958-1959 | AUCUN NOM (avant 1977-1978) | 9 | `DET-howe.webp` |
| 53 | Steve Yzerman | Red Wings de Détroit | 1994-1995 | YZERMAN | 19 | `DET-yzerman.webp` |
| 54 | Ted Lindsay | Red Wings de Détroit | 1950-1951 | AUCUN NOM (avant 1977-1978) | 7 | `DET-lindsay.webp` |
| 55 | Alex Delvecchio | Red Wings de Détroit | 1961-1962 | AUCUN NOM (avant 1977-1978) | 10 | `DET-delvecchio.webp` |
| 56 | Sid Abel | Red Wings de Détroit | 1945-1946 | AUCUN NOM (avant 1977-1978) | 12 | `DET-abel.webp` |
| 57 | Terry Sawchuk | Red Wings de Détroit | 1956-1957 | AUCUN NOM (avant 1977-1978) | 1 | `DET-sawchuk.webp` |
| 58 | Nicklas Lidström | Red Wings de Détroit | 2001-2002 | LIDSTRÖM | 5 | `DET-lidstrom.webp` |
| 59 | Red Kelly | Red Wings de Détroit | 1953-1954 | AUCUN NOM (avant 1977-1978) | 4 | `DET-kelly.webp` |
| 60 | Wayne Gretzky | Oilers d’Edmonton | 1983-1984 | GRETZKY | 99 | `EDM-gretzky.webp` |
| 61 | Mark Messier | Oilers d’Edmonton | 1985-1986 | MESSIER | 11 | `EDM-messier.webp` |
| 62 | Jari Kurri | Oilers d’Edmonton | 1985-1986 | KURRI | 17 | `EDM-kurri.webp` |
| 63 | Paul Coffey | Oilers d’Edmonton | 1983-1984 | COFFEY | 7 | `EDM-coffey.webp` |
| 64 | Grant Fuhr | Oilers d’Edmonton | 1986-1987 | FUHR | 31 | `EDM-fuhr.webp` |
| 65 | Kevin Lowe | Oilers d’Edmonton | 1985-1986 | LOWE | 4 | `EDM-lowe.webp` |
| 66 | Al Hamilton | Oilers d’Edmonton | 1979-1980 | HAMILTON | 3 | `EDM-hamilton.webp` |
| 67 | Roberto Luongo | Panthers de la Floride | 2009-2010 | LUONGO | 1 | `FLA-luongo.webp` |
| 68 | Marcel Dionne | Kings de Los Angeles | 1981-1982 | DIONNE | 16 | `LAK-dionne.webp` |
| 69 | Luc Robitaille | Kings de Los Angeles | 1996-1997 | ROBITAILLE | 20 | `LAK-robitaille.webp` |
| 70 | Dave Taylor | Kings de Los Angeles | 1985-1986 | TAYLOR | 18 | `LAK-taylor.webp` |
| 71 | Rogie Vachon | Kings de Los Angeles | 1974-1975 | AUCUN NOM (avant 1977-1978) | 30 | `LAK-vachon.webp` |
| 72 | Rob Blake | Kings de Los Angeles | 1997-1998 | BLAKE | 4 | `LAK-blake.webp` |
| 73 | Dustin Brown | Kings de Los Angeles | 2012-2013 | BROWN | 23 | `LAK-brown.webp` |
| 74 | Mikko Koivu | Wild du Minnesota | 2012-2013 | KOIVU | 9 | `MIN-koivu.webp` |
| 75 | Maurice Richard | Canadiens de Montréal | 1951-1952 | AUCUN NOM (avant 1977-1978) | 9 | `MTL-richard-maurice.webp` |
| 76 | Jean Béliveau | Canadiens de Montréal | 1960-1961 | AUCUN NOM (avant 1977-1978) | 4 | `MTL-beliveau.webp` |
| 77 | Guy Lafleur | Canadiens de Montréal | 1978-1979 | LAFLEUR | 10 | `MTL-lafleur.webp` |
| 78 | Jacques Plante | Canadiens de Montréal | 1957-1958 | AUCUN NOM (avant 1977-1978) | 1 | `MTL-plante.webp` |
| 79 | Doug Harvey | Canadiens de Montréal | 1954-1955 | AUCUN NOM (avant 1977-1978) | 2 | `MTL-harvey.webp` |
| 80 | Émile Bouchard | Canadiens de Montréal | 1948-1949 | AUCUN NOM (avant 1977-1978) | 3 | `MTL-bouchard.webp` |
| 81 | Bernard Geoffrion | Canadiens de Montréal | 1957-1958 | AUCUN NOM (avant 1977-1978) | 5 | `MTL-geoffrion.webp` |
| 82 | Guy Lapointe | Canadiens de Montréal | 1975-1976 | AUCUN NOM (avant 1977-1978) | 5 | `MTL-lapointe.webp` |
| 83 | Howie Morenz | Canadiens de Montréal | 1930-1931 | AUCUN NOM (avant 1977-1978) | 7 | `MTL-morenz.webp` |
| 84 | Yvan Cournoyer | Canadiens de Montréal | 1971-1972 | AUCUN NOM (avant 1977-1978) | 12 | `MTL-cournoyer.webp` |
| 85 | Dickie Moore | Canadiens de Montréal | 1957-1958 | AUCUN NOM (avant 1977-1978) | 12 | `MTL-moore.webp` |
| 86 | Henri Richard | Canadiens de Montréal | 1965-1966 | AUCUN NOM (avant 1977-1978) | 16 | `MTL-richard-henri.webp` |
| 87 | Elmer Lach | Canadiens de Montréal | 1947-1948 | AUCUN NOM (avant 1977-1978) | 16 | `MTL-lach.webp` |
| 88 | Serge Savard | Canadiens de Montréal | 1973-1974 | AUCUN NOM (avant 1977-1978) | 18 | `MTL-savard.webp` |
| 89 | Larry Robinson | Canadiens de Montréal | 1980-1981 | ROBINSON | 19 | `MTL-robinson.webp` |
| 90 | Bob Gainey | Canadiens de Montréal | 1981-1982 | GAINEY | 23 | `MTL-gainey.webp` |
| 91 | Ken Dryden | Canadiens de Montréal | 1974-1975 | AUCUN NOM (avant 1977-1978) | 29 | `MTL-dryden.webp` |
| 92 | Patrick Roy | Canadiens de Montréal | 1989-1990 | ROY | 33 | `MTL-roy.webp` |
| 93 | Martin Brodeur | Devils du New Jersey | 2002-2003 | BRODEUR | 30 | `NJD-brodeur.webp` |
| 94 | Scott Stevens | Devils du New Jersey | 1997-1998 | STEVENS | 4 | `NJD-stevens.webp` |
| 95 | Scott Niedermayer | Devils du New Jersey | 1997-1998 | NIEDERMAYER | 27 | `NJD-niedermayer.webp` |
| 96 | Ken Daneyko | Devils du New Jersey | 1993-1994 | DANEYKO | 3 | `NJD-daneyko.webp` |
| 97 | Patrik Eliáš | Devils du New Jersey | 2005-2006 | ELIÁŠ | 26 | `NJD-elias.webp` |
| 98 | Pekka Rinne | Predators de Nashville | 2013-2014 | RINNE | 35 | `NSH-rinne.webp` |
| 99 | Mike Bossy | Islanders de New York | 1982-1983 | BOSSY | 22 | `NYI-bossy.webp` |
| 100 | Bryan Trottier | Islanders de New York | 1982-1983 | TROTTIER | 19 | `NYI-trottier.webp` |
| 101 | Denis Potvin | Islanders de New York | 1980-1981 | POTVIN | 5 | `NYI-potvin.webp` |
| 102 | Billy Smith | Islanders de New York | 1980-1981 | SMITH | 31 | `NYI-smith.webp` |
| 103 | Clark Gillies | Islanders de New York | 1980-1981 | GILLIES | 9 | `NYI-gillies.webp` |
| 104 | Bob Nystrom | Islanders de New York | 1979-1980 | NYSTROM | 23 | `NYI-nystrom.webp` |
| 105 | John Tonelli | Islanders de New York | 1982-1983 | TONELLI | 27 | `NYI-tonelli.webp` |
| 106 | Butch Goring | Islanders de New York | 1982-1983 | GORING | 91 | `NYI-goring.webp` |
| 107 | Mark Messier | Rangers de New York | 1997-1998 | MESSIER | 11 | `NYR-messier.webp` |
| 108 | Rod Gilbert | Rangers de New York | 1969-1970 | AUCUN NOM (avant 1977-1978) | 7 | `NYR-gilbert.webp` |
| 109 | Eddie Giacomin | Rangers de New York | 1970-1971 | AUCUN NOM (avant 1977-1978) | 1 | `NYR-giacomin.webp` |
| 110 | Brian Leetch | Rangers de New York | 1995-1996 | LEETCH | 2 | `NYR-leetch.webp` |
| 111 | Mike Richter | Rangers de New York | 1996-1997 | RICHTER | 35 | `NYR-richter.webp` |
| 112 | Adam Graves | Rangers de New York | 1996-1997 | GRAVES | 9 | `NYR-graves.webp` |
| 113 | Andy Bathgate | Rangers de New York | 1958-1959 | AUCUN NOM (avant 1977-1978) | 9 | `NYR-bathgate.webp` |
| 114 | Harry Howell | Rangers de New York | 1960-1961 | AUCUN NOM (avant 1977-1978) | 3 | `NYR-howell.webp` |
| 115 | Jean Ratelle | Rangers de New York | 1967-1968 | AUCUN NOM (avant 1977-1978) | 19 | `NYR-ratelle.webp` |
| 116 | Vic Hadfield | Rangers de New York | 1967-1968 | AUCUN NOM (avant 1977-1978) | 11 | `NYR-hadfield.webp` |
| 117 | Henrik Lundqvist | Rangers de New York | 2012-2013 | LUNDQVIST | 30 | `NYR-lundqvist.webp` |
| 118 | Daniel Alfredsson | Sénateurs d’Ottawa | 2004-2005 | ALFREDSSON | 11 | `OTT-alfredsson.webp` |
| 119 | Chris Phillips | Sénateurs d’Ottawa | 2006-2007 | PHILLIPS | 4 | `OTT-phillips.webp` |
| 120 | Frank Finnigan | Sénateurs d’Ottawa (les Sénateurs d’origine) | 1929-1930 | AUCUN NOM (avant 1977-1978) | 8 | `OTT-finnigan.webp` |
| 121 | Bobby Clarke | Flyers de Philadelphie | 1976-1977 | AUCUN NOM (avant 1977-1978) | 16 | `PHI-clarke.webp` |
| 122 | Bernie Parent | Flyers de Philadelphie | 1973-1974 | AUCUN NOM (avant 1977-1978) | 1 | `PHI-parent.webp` |
| 123 | Bill Barber | Flyers de Philadelphie | 1978-1979 | BARBER | 7 | `PHI-barber.webp` |
| 124 | Mark Howe | Flyers de Philadelphie | 1987-1988 | HOWE | 2 | `PHI-howe.webp` |
| 125 | Barry Ashbee | Flyers de Philadelphie | 1972-1973 | AUCUN NOM (avant 1977-1978) | 4 | `PHI-ashbee.webp` |
| 126 | Eric Lindros | Flyers de Philadelphie | 1996-1997 | LINDROS | 88 | `PHI-lindros.webp` |
| 127 | Mario Lemieux | Penguins de Pittsburgh | 1995-1996 | LEMIEUX | 66 | `PIT-lemieux.webp` |
| 128 | Jaromír Jágr | Penguins de Pittsburgh | 1995-1996 | JÁGR | 68 | `PIT-jagr.webp` |
| 129 | Michel Brière | Penguins de Pittsburgh | 1969-1970 | AUCUN NOM (avant 1977-1978) | 21 | `PIT-briere.webp` |
| 130 | Patrick Marleau | Sharks de San Jose | 2009-2010 | MARLEAU | 12 | `SJS-marleau.webp` |
| 131 | Joe Thornton | Sharks de San Jose | 2012-2013 | THORNTON | 19 | `SJS-thornton.webp` |
| 132 | Owen Nolan | Sharks de San Jose | 1999-2000 | NOLAN | 11 | `SJS-nolan.webp` |
| 133 | Brett Hull | Blues de St. Louis | 1992-1993 | HULL | 16 | `STL-hull.webp` |
| 134 | Bernie Federko | Blues de St. Louis | 1982-1983 | FEDERKO | 24 | `STL-federko.webp` |
| 135 | Brian Sutter | Blues de St. Louis | 1982-1983 | SUTTER | 11 | `STL-sutter.webp` |
| 136 | Al MacInnis | Blues de St. Louis | 1999-2000 | MACINNIS | 2 | `STL-macinnis.webp` |
| 137 | Chris Pronger | Blues de St. Louis | 1999-2000 | PRONGER | 44 | `STL-pronger.webp` |
| 138 | Bob Plager | Blues de St. Louis | 1972-1973 | AUCUN NOM (avant 1977-1978) | 5 | `STL-plager-bob.webp` |
| 139 | Barclay Plager | Blues de St. Louis | 1972-1973 | AUCUN NOM (avant 1977-1978) | 8 | `STL-plager-barclay.webp` |
| 140 | Bob Gassoff | Blues de St. Louis | 1975-1976 | AUCUN NOM (avant 1977-1978) | 3 | `STL-gassoff.webp` |
| 141 | Martin St-Louis | Lightning de Tampa Bay | 2007-2008 | ST-LOUIS | 26 | `TBL-st-louis.webp` |
| 142 | Vincent Lecavalier | Lightning de Tampa Bay | 2005-2006 | LECAVALIER | 4 | `TBL-lecavalier.webp` |
| 143 | Mats Sundin | Maple Leafs de Toronto | 2001-2002 | SUNDIN | 13 | `TOR-sundin.webp` |
| 144 | Dave Keon | Maple Leafs de Toronto | 1967-1968 | AUCUN NOM (avant 1977-1978) | 14 | `TOR-keon.webp` |
| 145 | Darryl Sittler | Maple Leafs de Toronto | 1976-1977 | AUCUN NOM (avant 1977-1978) | 27 | `TOR-sittler.webp` |
| 146 | Doug Gilmour | Maple Leafs de Toronto | 1994-1995 | GILMOUR | 93 | `TOR-gilmour.webp` |
| 147 | Börje Salming | Maple Leafs de Toronto | 1981-1982 | SALMING | 21 | `TOR-salming.webp` |
| 148 | Wendel Clark | Maple Leafs de Toronto | 1991-1992 | CLARK | 17 | `TOR-clark.webp` |
| 149 | Syl Apps | Maple Leafs de Toronto | 1942-1943 | AUCUN NOM (avant 1977-1978) | 10 | `TOR-apps.webp` |
| 150 | Ted Kennedy | Maple Leafs de Toronto | 1950-1951 | AUCUN NOM (avant 1977-1978) | 9 | `TOR-kennedy.webp` |
| 151 | Tim Horton | Maple Leafs de Toronto | 1959-1960 | AUCUN NOM (avant 1977-1978) | 7 | `TOR-horton.webp` |
| 152 | Johnny Bower | Maple Leafs de Toronto | 1964-1965 | AUCUN NOM (avant 1977-1978) | 1 | `TOR-bower.webp` |
| 153 | Bill Barilko | Maple Leafs de Toronto | 1948-1949 | AUCUN NOM (avant 1977-1978) | 5 | `TOR-barilko.webp` |
| 154 | Frank Mahovlich | Maple Leafs de Toronto | 1962-1963 | AUCUN NOM (avant 1977-1978) | 27 | `TOR-mahovlich.webp` |
| 155 | George Armstrong | Maple Leafs de Toronto | 1960-1961 | AUCUN NOM (avant 1977-1978) | 10 | `TOR-armstrong.webp` |
| 156 | Henrik Sedin | Canucks de Vancouver | 2009-2010 | H. SEDIN | 33 | `VAN-sedin-henrik.webp` |
| 157 | Daniel Sedin | Canucks de Vancouver | 2009-2010 | D. SEDIN | 22 | `VAN-sedin-daniel.webp` |
| 158 | Markus Näslund | Canucks de Vancouver | 2002-2003 | NÄSLUND | 19 | `VAN-naslund.webp` |
| 159 | Trevor Linden | Canucks de Vancouver | 1998-1999 | LINDEN | 16 | `VAN-linden.webp` |
| 160 | Stan Smyl | Canucks de Vancouver | 1984-1985 | SMYL | 12 | `VAN-smyl.webp` |
| 161 | Pavel Bure | Canucks de Vancouver | 1995-1996 | BURE | 10 | `VAN-bure.webp` |
| 162 | Roberto Luongo | Canucks de Vancouver | 2010-2011 | LUONGO | 1 | `VAN-luongo.webp` |
| 163 | Dale Hawerchuk | Jets de Winnipeg (les Jets d’origine) | 1985-1986 | HAWERCHUK | 10 | `WPG-hawerchuk.webp` |
| 164 | Bobby Hull | Jets de Winnipeg (AMH) | 1976-1977 | AUCUN NOM (avant 1977-1978) | 9 | `WPG-hull.webp` |
| 165 | Teemu Selänne | Jets de Winnipeg (les Jets d’origine) | 1994-1995 | SELÄNNE | 13 | `WPG-selanne.webp` |
| 166 | Thomas Steen | Jets de Winnipeg (les Jets d’origine) | 1988-1989 | STEEN | 25 | `WPG-steen.webp` |
| 167 | Rod Langway | Capitals de Washington | 1987-1988 | LANGWAY | 5 | `WSH-langway.webp` |
| 168 | Mike Gartner | Capitals de Washington | 1984-1985 | GARTNER | 11 | `WSH-gartner.webp` |
| 169 | Dale Hunter | Capitals de Washington | 1993-1994 | HUNTER | 32 | `WSH-hunter.webp` |
| 170 | Yvon Labre | Capitals de Washington | 1977-1978 | LABRE | 7 | `WSH-labre.webp` |

