# Mes livres

Suivi de ma bibliothèque : on tape le titre d'un livre (ou on scanne son ISBN) et la
couverture, les auteurs et l'année de parution se remplissent tout seuls, gratuitement,
grâce à Google Books, Open Library et au catalogue de la BnF. Chaque titre indique le format possédé (livre et/ou
ebook) et s'il a été lu. Les livres se rangent sur des étagères à nommer soi-même, les ebooks
sont dans la liseuse posée sur la table. Une seconde table porte la pile à lire, et un parchemin la wishlist. Chacun peut créer un compte
(e-mail et mot de passe) et a sa propre bibliothèque ; les visiteurs voient celle du propriétaire du site. Next.js, hébergé sur Vercel.

```bash
npm install
npm run dev
```

Variables d’environnement (Vercel → Settings → Environment Variables) :

- `DATABASE_URL` : base Neon des comptes et des bibliothèques (ajoutée par l'intégration Neon : Vercel → Storage).
- `RESEND_API_KEY` : envoi des e-mails « mot de passe oublié » (resend.com, domaine `pauwels.ovh` à valider).
- `APP_PIN` : ancien code d'accès, nécessaire une seule fois pour rattacher la bibliothèque d'origine à un compte.
- Facultatif : `CONTACT_EMAIL` (affiché sur la page Confidentialité), `EMAIL_EXPEDITEUR`, `SITE_URL`.
- `GOOGLE_BOOKS_KEY` : clé Google Books gratuite (console.cloud.google.com → activer « Books API » →
  Identifiants → Clé API). Fortement conseillée : sans elle, Google ne répond presque jamais et il manque des couvertures.

## Version partagée (`/partage`)

Chacun y a sa propre bibliothèque, enregistrée dans son Google Drive. Pour activer la connexion :

1. Sur console.cloud.google.com : créer un projet et activer « Google Drive API ».
2. « Google Auth Platform » : remplir le nom de l'application, public « Externe », ajouter
   l'autorisation `.../auth/drive.file` et les adresses des testeuses.
3. « Clients » → « Application Web », avec l'adresse du site dans « Origines JavaScript autorisées ».
4. Copier l'identifiant client dans la variable Vercel `GOOGLE_CLIENT_ID`, puis redéployer. Ce n'est pas un
   secret ; le « code secret du client », lui, ne sert pas et ne doit être mis nulle part.

Facultatif : `NEXT_PUBLIC_GOOGLE_BOOKS_KEY`, une clé Google Books **limitée à l'adresse du site** (elle est
visible dans le navigateur). Sans elle, la recherche repose surtout sur Open Library et la BnF.
