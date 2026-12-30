import "../livres.css";

export const metadata = { title: "Confidentialité · Mes livres" };
export const dynamic = "force-dynamic"; // CONTACT_EMAIL peut changer sans nouveau build

export default function Page() {
  const contact = process.env.CONTACT_EMAIL;
  return (
    <div className="piece">
      <header><h1>Mes livres</h1></header>
      <main className="accueil texte">
        <h2>Confidentialité</h2>
        <p>Ce site personnel et gratuit est tenu par Marc Pauwels. Il ne contient ni publicité ni mesure d’audience.</p>
        <h3>Ce qui est enregistré</h3>
        <p>Ton adresse e-mail, une empreinte de ton mot de passe (jamais le mot de passe lui-même) et ta bibliothèque : livres, étagères, notes et photos de couverture. Ils servent uniquement à faire fonctionner ton compte.</p>
        <p>Contre les abus, une empreinte de ton adresse IP est gardée environ un jour.</p>
        <h3>Qui y a accès</h3>
        <p>Les autres utilisateurs ne voient pas ta bibliothèque. Marc Pauwels gère la base de données et peut techniquement y accéder. Les données sont hébergées par Vercel (site) et Neon (base) ; Resend envoie les e-mails de mot de passe oublié.</p>
        <p>Pour ne rien perdre en cas de panne, une copie chiffrée de la base est faite chaque mois sur le Google Drive de Marc Pauwels. Seules les trois dernières sont gardées.</p>
        <p>Quand tu cherches un livre, les mots tapés sont transmis à Google Books, à Open Library et à la BnF, sans ton nom ni ton adresse. Les couvertures s’affichent depuis Google Books et Open Library.</p>
        <h3>Cookie</h3>
        <p>Un seul cookie, indispensable, te garde connecté pendant 60 jours.</p>
        <h3>Tes droits</h3>
        <p>Dans « Mon compte », tu peux télécharger ta liste ou supprimer ton compte : tout est alors effacé de la base. Les copies de secours disparaissent ensuite d’elles-mêmes, au bout de quatre mois environ.{contact ? <> Pour toute autre demande : <a className="lien" href={`mailto:${contact}`}>{contact}</a>.</> : null} Tu peux aussi saisir la CNIL.</p>
        <p><a className="lien" href="/">Retour à l’accueil</a></p>
      </main>
    </div>
  );
}
