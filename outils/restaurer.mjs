// Lit ou restaure une sauvegarde de l'app (fichier .sauvegarde du Drive).
//   SAUVEGARDE_MDP='…' node outils/restaurer.mjs verifier fichier
//   SAUVEGARDE_MDP='…' DATABASE_URL='…' node outils/restaurer.mjs restaurer fichier
// Restaurer : dans une base neuve où le site a déjà été ouvert une fois (tables créées), sans aucun compte.
import { readFileSync } from "node:fs";
import pg from "pg";
import { dechiffrer } from "../lib/chiffre.mjs";

const [action, fichier] = process.argv.slice(2);
if (!["verifier", "restaurer"].includes(action) || !fichier || !process.env.SAUVEGARDE_MDP) {
  console.error("Usage : SAUVEGARDE_MDP='…' node outils/restaurer.mjs verifier|restaurer fichier");
  process.exit(1);
}
try {
  const s = dechiffrer(readFileSync(fichier), process.env.SAUVEGARDE_MDP);
  const livres = s.bibliotheques.reduce((n, b) => n + b.livres.length, 0);
  console.log(`Sauvegarde du ${s.faite} : ${s.comptes.length} comptes, ${livres} livres.`);
  if (action === "restaurer") {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL manque.");
    const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await c.connect();
    try {
      await c.query("BEGIN");
      await c.query("LOCK TABLE comptes, bibliotheques");
      if ((await c.query("SELECT 1 FROM comptes LIMIT 1")).rowCount) throw new Error("Cette base contient déjà des comptes : rien n'a été changé.");
      for (const x of s.comptes) await c.query("INSERT INTO comptes (id, email, mdp, cree) VALUES ($1, $2, $3, $4)", [x.id, x.email, x.mdp, x.cree]);
      for (const b of s.bibliotheques) await c.query("INSERT INTO bibliotheques (id, compte, livres, etageres) VALUES ($1, $2, $3, $4)", [b.id, b.compte, JSON.stringify(b.livres), JSON.stringify(b.etageres)]);
      await c.query("COMMIT");
      console.log("Restauration terminée.");
    } finally {
      await c.end();
    }
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
