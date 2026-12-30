# Mes livres

Suivi de ma bibliothèque (livres et ebooks), en **Next.js (App Router, JavaScript)**, hébergé
sur Vercel. Même modèle que le dépôt `vinyles`. Répondre à l'utilisateur en français.

- Développement : `npm install` puis `npm run dev` ; vérifier avec `npm run build`.
- Ne jamais mettre de secret dans le dépôt ni dans `public/`.
- Variables d'environnement : voir `README.md`.

## Organisation

- Deux pages, une seule interface : `/` (`app/Perso.jsx`, ma bibliothèque publique, protégée par le code,
  enregistrée dans le dépôt) et `/partage` (`app/partage/`, voir plus bas).
- `app/Livres.jsx` : interface (étagères, filtres, fiche, formulaire). Elle enregistre par l'objet `depot` reçu. `app/photo.js` : photo et
  lecture du code-barres dans le navigateur.
- `app/Decor.jsx` : dessins SVG du décor (bougies, fenêtre, table ronde et liseuse, bibelots).
- `app/livres.css` : les planches sont dessinées par le fond de `.rangees`, une tous les `--rang` ;
  chaque livre occupe exactement cette hauteur. Au-dessus de 960 px : deux meubles et l'alcôve au
  centre ; en dessous, une seule colonne (l'ordre des étagères vient de `order`).
- Les livres papier sont sur les étagères ; les ebooks dans la liseuse posée sur la table (un titre
  possédé dans les deux formats est aux deux endroits). La pile à lire est sur la seconde table, la
  wishlist sur le parchemin près de la fenêtre (en 3D : une affiche au mur).
- Bouton 2D / 3D (choix gardé dans le navigateur) : la 3D remplace seulement le décor, les fenêtres et les
  données sont les mêmes. `app/trois/Salle3D.jsx` fait le lien avec React, `app/trois/salle.js` contient la scène
  three.js (chargée seulement en 3D). Toute nouveauté du décor est à faire dans les deux vues.
- `app/couverture/route.js` : relaie les couvertures pour la 3D, limité à Open Library et Google Books.
- `lib/bibliotheque.js` : contrôle d'une saisie et ordre de la pile, utilisables côté serveur et navigateur.
- `app/actions.js` (enregistrer, retirer, gérer les étagères) et `app/recherche/route.js` (recherche pendant la frappe) :
  **chacun commence par vérifier le code** (`refus(code)`, `lib/code.js`).
- `lib/recherche.js` : Google Books + Open Library + catalogue de la BnF (sans couvertures), résultats fusionnés. Ne pas ajouter de service payant.
- `lib/livres.js` + `lib/github.js` : lecture de `data/livres.json`, écriture par commit via l'API
  GitHub (chaque commit redéploie, ~1 min).

- `lib/etageres.js` : étagères nommées, dans l'ordre, dans `data/etageres.json` (`[{ id, nom }]`).

## Version partagée (`/partage`)

En sommeil (page introuvable) tant que `GOOGLE_CLIENT_ID` n'est pas défini sur Vercel.

Chaque lectrice a sa bibliothèque dans un fichier JSON de **son** Google Drive ; le serveur ne reçoit ni ne
garde rien (la recherche de livres part aussi du navigateur). Sans compte : essai dans `localStorage`.

- `fichier.js` : format du fichier, contrôle, fusion. Un fichier illisible doit lever une erreur, jamais
  être pris pour une bibliothèque vide (il serait écrasé).
- `drive.js` : connexion (Google Identity Services, autorisation `drive.file` seulement) et lecture/écriture.
  Toujours relire le fichier avant d'écrire, pour ne pas perdre un ajout fait sur un autre appareil.
- `Partage.jsx` : accueil, sauvegarde, export et reprise d'une liste.

## Un livre dans data/livres.json

`id`, `titre`, `auteurs` (séparés par des virgules), `annee` (première parution si connue), `editeur`,
`isbn`, `couverture` (URL Google Books / Open Library, vignette `data:image/jpeg`, ou vide),
`formats` (`["livre"]`, `["ebook"]` ou les deux), `etagere` (id d'une étagère ; vide ou inconnu = « À ranger »),
`lu` (booléen), `souhait` (booléen : dans la wishlist, pas possédé, donc `formats` vide),
`pal` (nombre : place dans la pile à lire, le plus petit au sommet ; 0 ou absent = pas dedans),
`place` (nombre : rang sur son étagère dans le tri « Mon ordre » ; absent = après les autres), `notes`, `ajoute` (date ISO).
