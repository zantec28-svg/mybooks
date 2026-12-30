import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

// Base Postgres (Neon), propre à cette application : variable DATABASE_URL, ajoutée par
// l'intégration Neon de Vercel. Les aperçus (Preview) n'y touchent jamais.
export const bdUtilisable = () => Boolean(process.env.DATABASE_URL) && process.env.VERCEL_ENV !== "preview";

export async function lireFichiers() {
  const lire = async (f) => JSON.parse(await readFile(path.join(process.cwd(), "data", f), "utf8"));
  const [livres, etageres] = await Promise.all([lire("livres.json"), lire("etageres.json")]);
  return { livres, etageres };
}

// Un problème de base ne doit rien révéler au visiteur : détail dans les journaux seulement.
async function sql(client, texte, valeurs) {
  try {
    return await client.query(texte, valeurs);
  } catch (e) {
    console.error("Base :", e.message);
    throw new Error("La base de données ne répond pas, réessaie dans un instant.");
  }
}

let pool;
let preparation;
function connexions() {
  if (!pool) {
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10_000 });
    // Neon coupe les connexions au repos : sans cet écouteur, le serveur s'arrêterait.
    pool.on("error", (e) => console.error("Connexion Neon perdue :", e.message));
  }
  return pool;
}

async function dansTransaction(fn) {
  const client = await connexions().connect().catch((e) => {
    console.error("Base :", e.message);
    throw new Error("La base de données ne répond pas, réessaie dans un instant.");
  });
  const q = (texte, valeurs) => sql(client, texte, valeurs);
  try {
    await q("BEGIN");
    const r = await fn(q);
    await q("COMMIT");
    return r;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// Premier accès : crée les tables et reprend data/*.json comme bibliothèque « vitrine »,
// celle que voient les visiteurs. Elle n'a pas de compte tant qu'on ne l'a pas réclamée.
const preparer = () => dansTransaction(async (q) => {
  await q("SELECT pg_advisory_xact_lock(hashtext('livres-preparation'))");
  if ((await q("SELECT to_regclass('bibliotheques') IS NOT NULL AS existe")).rows[0].existe) return;
  await q(`CREATE TABLE comptes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text NOT NULL UNIQUE,
    mdp text NOT NULL,
    cree timestamptz NOT NULL DEFAULT now()
  )`);
  // Une ligne par bibliothèque : même contenu que le fichier de lib/fichier.js
  await q(`CREATE TABLE bibliotheques (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    compte uuid UNIQUE REFERENCES comptes ON DELETE CASCADE,
    vitrine boolean NOT NULL DEFAULT false,
    livres jsonb NOT NULL DEFAULT '[]',
    etageres jsonb NOT NULL DEFAULT '[]'
  )`);
  await q("CREATE UNIQUE INDEX une_vitrine ON bibliotheques (vitrine) WHERE vitrine");
  // Seule l'empreinte des jetons est gardée : lire la base ne permet pas de se connecter.
  await q(`CREATE TABLE jetons (
    empreinte text PRIMARY KEY,
    usage text NOT NULL,
    compte uuid NOT NULL REFERENCES comptes ON DELETE CASCADE,
    expire timestamptz NOT NULL
  )`);
  await q("CREATE INDEX jetons_compte ON jetons (compte)");
  await q("CREATE TABLE essais (cle text NOT NULL, quand timestamptz NOT NULL DEFAULT now())");
  await q("CREATE INDEX essais_cle ON essais (cle, quand)");
  await q("CREATE INDEX essais_quand ON essais (quand)");
  const { livres, etageres } = await lireFichiers();
  await q("INSERT INTO bibliotheques (vitrine, livres, etageres) VALUES (true, $1, $2)", [JSON.stringify(livres), JSON.stringify(etageres)]);
});

async function pret() {
  if (!bdUtilisable()) throw new Error("Les comptes ne sont pas disponibles sur cette version du site.");
  preparation ??= preparer().catch((e) => {
    preparation = undefined; // on réessaiera à la prochaine demande
    throw e;
  });
  await preparation;
}

export async function requete(texte, valeurs) {
  await pret();
  return sql(connexions(), texte, valeurs);
}

// `fn(q)` : toutes les requêtes passent, ou aucune.
export async function transaction(fn) {
  await pret();
  return dansTransaction(fn);
}
