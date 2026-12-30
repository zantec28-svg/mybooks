# Mes livres

Suivi de ma bibliothèque : on tape le titre d'un livre (ou on scanne son ISBN) et la
couverture, les auteurs et l'année de parution se remplissent tout seuls, gratuitement,
grâce à Google Books et Open Library. Chaque titre indique le format possédé (livre et/ou
ebook) et s'il a été lu. Les livres se rangent sur des étagères à nommer soi-même, les ebooks
sont dans la liseuse posée sur la table. Une seconde table porte la pile à lire, et un parchemin la wishlist. La bibliothèque est visible par tous ; un code d'accès est demandé
pour la modifier. Next.js, hébergé sur Vercel.

```bash
npm install
npm run dev
```

Variables d’environnement (Vercel → Settings → Environment Variables) :

- `APP_PIN` : code d’accès pour modifier la bibliothèque.
- `GITHUB_TOKEN` : jeton fine-grained limité à ce dépôt (Contents: Read and write), pour enregistrer.
- `GOOGLE_BOOKS_KEY` : clé Google Books gratuite (console.cloud.google.com → activer « Books API » →
  Identifiants → Clé API). Fortement conseillée : sans elle, seul Open Library répond la plupart du temps.
