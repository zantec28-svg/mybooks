# Mes livres

Suivi de ma bibliothèque (livres et ebooks), en **Next.js (App Router, JavaScript)**, hébergé
sur Vercel. Même modèle que le dépôt `vinyles`. Répondre à l'utilisateur en français.

- Développement : `npm install` puis `npm run dev` ; vérifier avec `npm run build`.
- Ne jamais mettre de secret dans le dépôt ni dans `public/`.
- Variables d'environnement : voir `README.md`.

## Organisation

- `/` (`app/page.jsx`, `app/Perso.jsx`) : connecté, sa propre bibliothèque ; visiteur, un exemple fixe
  (`data/exemple.json`) en lecture seule. Ne jamais montrer la bibliothèque d'un compte aux visiteurs. `/partage` : ancienne version Google Drive, en sommeil (`app/partage/`, voir plus bas).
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
- `app/Compte.jsx` : fenêtres « Connexion » et « Mon compte ». `app/mot-de-passe` : lien reçu par e-mail.
  `app/confidentialite` : à tenir à jour si on enregistre autre chose ou change d'hébergeur.
- `app/actions.js` et `app/recherche/route.js` : **chacun part du compte connecté** (`exigerCompte()`,
  `lib/comptes.js`). Ne jamais accepter un identifiant de compte envoyé par le navigateur.
- `lib/comptes.js` : mots de passe (scrypt), sessions (cookie httpOnly 60 jours, jetons gardés hachés), limites
  d'essais, mot de passe oublié. `lib/courriel.js` : envoi par Resend.
- `lib/recherche.js` : Google Books + Open Library + catalogue de la BnF (sans couvertures), résultats fusionnés. Ne pas ajouter de service payant.
- `lib/bd.js` + `lib/biblio-bd.js` : base Postgres **Neon** propre à cette application (pas celle des vinyles). Une
  ligne de `bibliotheques` par compte, `livres` et `etageres` en JSON. Les tables sont créées au premier accès.
  Sans `DATABASE_URL` et sur les aperçus Vercel : l'exemple seulement, pas de comptes.
- `lib/csv.js` : export et import CSV (« Mon compte »), lus dans le navigateur ; `importerDans` (`lib/fichier.js`) contrôle
  et ajoute sur le serveur, sans doublon ni remplacement.
- Sauvegarde de toute l'app : `app/sauvegarde/route.js` (fichier chiffré par `lib/chiffre.mjs`, protégé par
  `SAUVEGARDE_CLE`), copié chaque mois sur le Drive du propriétaire par `outils/sauvegarde-drive.gs` (3 copies gardées).
  Lire ou restaurer : `outils/restaurer.mjs`, avec `SAUVEGARDE_MDP`. Une nouvelle table ou colonne est à y ajouter.
- `lib/fichier.js` : opérations sur une bibliothèque `{ livres, etageres }` (base et version Drive).

## Version partagée (`/partage`)

En sommeil (page introuvable) tant que `GOOGLE_CLIENT_ID` n'est pas défini sur Vercel.

Chaque lectrice a sa bibliothèque dans un fichier JSON de **son** Google Drive ; le serveur ne reçoit ni ne
garde rien (la recherche de livres part aussi du navigateur). Sans compte : essai dans `localStorage`.

- `lib/fichier.js` : format du fichier, contrôle, fusion. Un fichier illisible doit lever une erreur, jamais
  être pris pour une bibliothèque vide (il serait écrasé).
- `drive.js` : connexion (Google Identity Services, autorisation `drive.file` seulement) et lecture/écriture.
  Toujours relire le fichier avant d'écrire, pour ne pas perdre un ajout fait sur un autre appareil.
- `Partage.jsx` : accueil, sauvegarde, export et reprise d'une liste.

## Un livre

`id`, `titre`, `auteurs` (séparés par des virgules), `annee` (première parution si connue), `editeur`,
`isbn`, `couverture` (URL Google Books / Open Library, vignette `data:image/jpeg`, ou vide),
`formats` (`["livre"]`, `["ebook"]` ou les deux), `etagere` (id d'une étagère ; vide ou inconnu = « À ranger »),
`lu` (booléen), `souhait` (booléen : dans la wishlist, pas possédé, donc `formats` vide),
`pal` (nombre : place dans la pile à lire, le plus petit au sommet ; 0 ou absent = pas dedans),
`place` (nombre : rang sur son étagère dans le tri « Mon ordre » ; absent = après les autres), `notes`, `ajoute` (date ISO).
