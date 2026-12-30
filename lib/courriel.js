import "server-only";

// Envoi d'e-mails par Resend (gratuit jusqu'à 100 par jour) : variable RESEND_API_KEY.
// L'expéditeur doit être sur un domaine validé chez Resend.
export const courrielConfigure = () => Boolean(process.env.RESEND_API_KEY);

// Adresse fixe du site : ne jamais la déduire de la requête, un lien piégé partirait par e-mail.
const SITE = process.env.SITE_URL || "https://mybooks.pauwels.ovh";

export async function envoyerOubli(email, jeton) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_EXPEDITEUR || "Mes livres <livres@pauwels.ovh>",
      to: [email],
      subject: "Mes livres : choisir un nouveau mot de passe",
      // Jeton après « # » : il n'est ni envoyé au serveur ni gardé dans ses journaux
      text: `Bonjour,\n\nPour choisir un nouveau mot de passe, ouvre ce lien (valable une heure) :\n${SITE}/mot-de-passe#${jeton}\n\nSi tu n'as rien demandé, ignore ce message : ton mot de passe ne change pas.\n`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`Resend a refusé l'envoi (${r.status}).`);
}
