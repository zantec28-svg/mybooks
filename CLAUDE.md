# Mes livres

Suivi de ma bibliothèque (livres et ebooks), en **Next.js (App Router, JavaScript)**, hébergé
sur Vercel. Même modèle que le dépôt `vinyles`. Répondre à l'utilisateur en français.

- Développement : `npm install` puis `npm run dev` ; vérifier avec `npm run build`.
- Ne jamais mettre de secret dans le dépôt ni dans `public/`.
- Variables d'environnement : voir `README.md`.

## Organisation

- `app/Livres.jsx` : interface (étagères, filtres, fiche, formulaire). `app/photo.js` : photo et
  lecture du code-barres dans le navigateur.
- `app/livres.css` : les planches sont dessinées par le fond de `.etageres`, une tous les `--rang` ;
  chaque livre occupe exactement cette hauteur.
- `app/actions.js` (enregistrer, retirer) et `app/recherche/route.js` (recherche pendant la frappe) :
  **chacun commence par vérifier le code** (`refus(code)`, `lib/code.js`).
- `lib/recherche.js` : Google Books + Open Library, résultats fusionnés. Ne pas ajouter de service payant.
- `lib/livres.js` + `lib/github.js` : lecture de `data/livres.json`, écriture par commit via l'API
  GitHub (chaque commit redéploie, ~1 min).

## Un livre dans data/livres.json

`id`, `titre`, `auteurs` (séparés par des virgules), `annee` (première parution si connue), `editeur`,
`isbn`, `couverture` (URL Google Books / Open Library, vignette `data:image/jpeg`, ou vide),
`formats` (`["livre"]`, `["ebook"]` ou les deux), `lu` (booléen), `notes`, `ajoute` (date ISO).
