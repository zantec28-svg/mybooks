import "server-only";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { modifierFichierGitHub } from "./github";

// Étagères nommées, dans l'ordre d'affichage : data/etageres.json, [{ id, nom }].
// Un livre indique la sienne dans son champ `etagere`. S'il n'en a pas, ou si elle a
// été supprimée, il apparaît sur l'étagère « À ranger » : rien à corriger dans les livres.
const FICHIER = "data/etageres.json";

export async function lireEtageres() {
  return JSON.parse(await readFile(path.join(process.cwd(), FICHIER), "utf8"));
}

// `op` : creer, renommer, supprimer, monter ou descendre. Renvoie { id, etageres }.
export async function changerEtagere(op, id, nom) {
  let etageres;
  if (op === "creer") id = randomUUID();
  await modifierFichierGitHub(FICHIER, (contenu) => {
    etageres = JSON.parse(contenu || "[]");
    const meme = etageres.find((e) => e.id !== id && e.nom.toLowerCase() === nom.toLowerCase());
    if ((op === "creer" || op === "renommer") && meme) throw new Error(`L’étagère « ${meme.nom} » existe déjà.`);
    if (op === "creer") etageres.push({ id, nom });
    else {
      const i = etageres.findIndex((e) => e.id === id);
      if (i < 0) throw new Error("Cette étagère n’existe plus : recharge la page.");
      if (op === "renommer") etageres[i] = { id, nom };
      else {
        const [e] = etageres.splice(i, 1);
        if (op === "monter") etageres.splice(Math.max(0, i - 1), 0, e);
        if (op === "descendre") etageres.splice(i + 1, 0, e);
      }
    }
    return JSON.stringify(etageres, null, 2) + "\n";
  }, `Étagères : ${op}${nom ? ` ${nom}` : ""} (depuis le site)`);
  return { id, etageres };
}
