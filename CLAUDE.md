# Mes livres

Suivi de ma bibliothèque (livres et ebooks), en **Next.js (App Router, JavaScript)**, hébergé
sur Vercel. Même modèle que le dépôt `vinyles`. Répondre à l'utilisateur en français.

- Développement : `npm install` puis `npm run dev` ; vérifier avec `npm run build`.
- Ne jamais mettre de secret dans le dépôt ni dans `public/`.
- Variables d'environnement : voir `README.md`.

## Organisation

- `app/Livres.jsx` : interface (étagères, filtres, fiche, formulaire). `app/photo.js` : photo et
  lecture du code-barres dans le navigateur.
- `app/Decor.jsx` : dessins SVG du décor (bougies, fenêtre, table ronde et liseuse, bibelots).
- `app/livres.css` : les planches sont dessinées par le fond de `.rangees`, une tous les `--rang` ;
  chaque livre occupe exactement cette hauteur. Au-dessus de 960 px : deux meubles et l'alcôve au
  centre ; en dessous, une seule colonne (l'ordre des étagères vient de `order`).
- Les livres papier sont sur les étagères ; les ebooks dans la liseuse posée sur la table (un titre
  possédé dans les deux formats est aux deux endroits). La pile à lire est sur la seconde table, la
  wishlist sur le parchemin près de la fenêtre.
- `lib/bibliotheque.js` : contrôle d'une saisie et ordre de la pile, utilisables côté serveur et navigateur.
- `app/actions.js` (enregistrer, retirer, gérer les étagères) et `app/recherche/route.js` (recherche pendant la frappe) :
  **chacun commence par vérifier le code** (`refus(code)`, `lib/code.js`).
- `lib/recherche.js` : Google Books + Open Library, résultats fusionnés. Ne pas ajouter de service payant.
- `lib/livres.js` + `lib/github.js` : lecture de `data/livres.json`, écriture par commit via l'API
  GitHub (chaque commit redéploie, ~1 min).

- `lib/etageres.js` : étagères nommées, dans l'ordre, dans `data/etageres.json` (`[{ id, nom }]`).

## Un livre dans data/livres.json

`id`, `titre`, `auteurs` (séparés par des virgules), `annee` (première parution si connue), `editeur`,
`isbn`, `couverture` (URL Google Books / Open Library, vignette `data:image/jpeg`, ou vide),
`formats` (`["livre"]`, `["ebook"]` ou les deux), `etagere` (id d'une étagère ; vide ou inconnu = « À ranger »),
`lu` (booléen), `souhait` (booléen : dans la wishlist, pas possédé, donc `formats` vide),
`pal` (nombre : place dans la pile à lire, le plus petit au sommet ; 0 ou absent = pas dedans), `notes`, `ajoute` (date ISO).
