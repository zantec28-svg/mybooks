import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { bdUtilisable, requete, transaction } from "./bd";

// Comptes : e-mail + mot de passe (scrypt), session par cookie httpOnly.
const COOKIE = "livres_session";
const JOURS = 60;
const sha = (s) => createHash("sha256").update(s).digest("hex");

// ---- Mots de passe : « N$sel$empreinte »
const N = 2 ** 16;
const deriver = (mdp, sel, n) => promisify(scrypt)(mdp.normalize("NFKC"), sel, 32, { N: n, r: 8, p: 1, maxmem: 256 * n * 8 });
export async function hacher(mdp) {
  const sel = randomBytes(16);
  return `${N}$${sel.toString("base64url")}$${(await deriver(mdp, sel, N)).toString("base64url")}`;
}
// Sans compte, on calcule quand même : le temps de réponse ne dit pas si l'adresse existe.
const FACTICE = `${N}$${Buffer.alloc(16).toString("base64url")}$${Buffer.alloc(32).toString("base64url")}`;
async function verifier(mdp, garde) {
  const [n, sel, attendu] = (garde || FACTICE).split("$");
  const calcule = await deriver(mdp, Buffer.from(sel, "base64url"), Number(n));
  return timingSafeEqual(calcule, Buffer.from(attendu, "base64url")) && Boolean(garde);
}

export function lireEmail(v) {
  const email = String(v ?? "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@<>"',;:\\]+@[^\s@<>"',;:\\]+\.[^\s@<>"',;:\\]{2,}$/.test(email)) throw new Error("Cette adresse e-mail n’est pas valide.");
  return email;
}
export function lireNouveauMdp(v) {
  const mdp = typeof v === "string" ? v : "";
  if (mdp.length < 10) throw new Error("Choisis un mot de passe d’au moins 10 caractères.");
  if (mdp.length > 200) throw new Error("Ce mot de passe est trop long.");
  return mdp;
}
const lireMdp = (v) => (typeof v === "string" ? v.slice(0, 200) : "");

// ---- Limites : au plus `max` essais par `minutes` pour une même clé (gardée hachée, un jour)
export async function limiter(cle, max, minutes) {
  const k = sha(cle);
  await requete("DELETE FROM essais WHERE quand < now() - interval '1 day'");
  await requete("INSERT INTO essais (cle) VALUES ($1)", [k]);
  const { rows } = await requete("SELECT count(*)::int AS n FROM essais WHERE cle = $1 AND quand > now() - make_interval(mins => $2)", [k, minutes]);
  if (rows[0].n > max) throw new Error("Trop d’essais : patiente un peu avant de recommencer.");
}
export async function ip() {
  const h = await headers();
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0].trim() || "?";
}

// ---- Sessions
async function creerJeton(q, compte, usage, duree) {
  const jeton = randomBytes(32).toString("base64url");
  await q("DELETE FROM jetons WHERE expire < now()");
  await q("INSERT INTO jetons (empreinte, usage, compte, expire) VALUES ($1, $2, $3, now() + $4::interval)", [sha(jeton), usage, compte, duree]);
  return jeton;
}

async function ouvrirSession(compte) {
  const jeton = await creerJeton(requete, compte, "session", `${JOURS} days`);
  (await cookies()).set(COOKIE, jeton, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: JOURS * 86400,
  });
}

// { id, email } du compte connecté, ou null.
export async function compteConnecte() {
  const jeton = (await cookies()).get(COOKIE)?.value;
  if (!jeton || !bdUtilisable()) return null;
  const { rows } = await requete(
    "SELECT c.id, c.email FROM jetons j JOIN comptes c ON c.id = j.compte WHERE j.empreinte = $1 AND j.usage = 'session' AND j.expire > now()",
    [sha(jeton)]
  );
  return rows[0] || null;
}
export async function exigerCompte() {
  const c = await compteConnecte();
  if (!c) throw new Error("Ta session est terminée : recharge la page et reconnecte-toi.");
  return c;
}

export async function fermerSession() {
  const store = await cookies();
  const jeton = store.get(COOKIE)?.value;
  store.delete(COOKIE);
  if (jeton) await requete("DELETE FROM jetons WHERE empreinte = $1", [sha(jeton)]);
}

// ---- Comptes
export async function creerCompte(saisieEmail, saisieMdp) {
  const email = lireEmail(saisieEmail);
  const mdp = lireNouveauMdp(saisieMdp);
  await limiter(`creation:${await ip()}`, 10, 60);
  const garde = await hacher(mdp);
  const id = await transaction(async (q) => {
    const { rows } = await q("INSERT INTO comptes (email, mdp) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id", [email, garde]);
    if (!rows[0]) throw new Error("Un compte existe déjà avec cette adresse : connecte-toi.");
    await q("INSERT INTO bibliotheques (compte) VALUES ($1)", [rows[0].id]);
    return rows[0].id;
  });
  await ouvrirSession(id);
}

export async function compterComptes() {
  return (await requete("SELECT count(*)::int AS n FROM comptes")).rows[0].n;
}

export async function connecter(saisieEmail, saisieMdp) {
  const email = lireEmail(saisieEmail);
  const adresse = await ip();
  await limiter(`connexion:${adresse}`, 40, 15);
  await limiter(`connexion:${adresse}:${email}`, 10, 15);
  await limiter(`connexion:${email}`, 100, 60);
  const { rows } = await requete("SELECT id, mdp FROM comptes WHERE email = $1", [email]);
  if (!(await verifier(lireMdp(saisieMdp), rows[0]?.mdp))) throw new Error("Adresse e-mail ou mot de passe incorrect.");
  await ouvrirSession(rows[0].id);
}

async function confirmer(compte, mdp) {
  await limiter(`confirmer:${compte}`, 10, 15);
  const { rows } = await requete("SELECT mdp FROM comptes WHERE id = $1", [compte]);
  if (!(await verifier(lireMdp(mdp), rows[0]?.mdp))) throw new Error("Mot de passe actuel incorrect.");
}

// Tout changement de mot de passe déconnecte tous les appareils et annule les liens envoyés.
async function poserMdp(compte, garde) {
  await transaction(async (q) => {
    await q("UPDATE comptes SET mdp = $2 WHERE id = $1", [compte, garde]);
    await q("DELETE FROM jetons WHERE compte = $1", [compte]);
  });
  await ouvrirSession(compte);
}

export async function changerMdp(compte, actuel, nouveau) {
  const mdp = lireNouveauMdp(nouveau);
  await confirmer(compte, actuel);
  await poserMdp(compte, await hacher(mdp));
}

export async function supprimerCompte(compte, mdp) {
  await confirmer(compte, mdp);
  await requete("DELETE FROM comptes WHERE id = $1", [compte]); // livres et sessions suivent
  (await cookies()).delete(COOKIE);
}

// ---- Mot de passe oublié. Renvoie le jeton à envoyer, ou null si l'adresse est inconnue.
export async function demanderOubli(email) {
  await limiter(`oubli:${await ip()}`, 10, 60);
  await limiter(`oubli:${email}`, 3, 60);
  const { rows } = await requete("SELECT id FROM comptes WHERE email = $1", [email]);
  return rows[0] ? creerJeton(requete, rows[0].id, "oubli", "1 hour") : null;
}

export async function reinitialiser(jeton, nouveau) {
  const mdp = lireNouveauMdp(nouveau);
  await limiter(`reinit:${await ip()}`, 20, 60);
  const garde = await hacher(mdp);
  // Le lien ne sert qu'une fois
  const { rows } = await requete("DELETE FROM jetons WHERE empreinte = $1 AND usage = 'oubli' AND expire > now() RETURNING compte", [sha(String(jeton ?? ""))]);
  if (!rows[0]) throw new Error("Ce lien n’est plus valable : demande-en un nouveau.");
  await poserMdp(rows[0].compte, garde);
}
