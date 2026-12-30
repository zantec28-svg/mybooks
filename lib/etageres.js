import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { appliquerEtagere } from "./bibliotheque";
import { modifierFichierGitHub } from "./github";

// Étagères nommées, dans l'ordre d'affichage : data/etageres.json, [{ id, nom }].
// Un livre indique la sienne dans son champ `etagere`. S'il n'en a pas, ou si elle a
// été supprimée, il apparaît sur l'étagère « À ranger » : rien à corriger dans les livres.
const FICHIER = "data/etageres.json";

export async function lireEtageres() {
  return JSON.parse(await readFile(path.join(process.cwd(), FICHIER), "utf8"));
}

// Voir appliquerEtagere (lib/bibliotheque.js). Renvoie { id, etageres }.
export async function changerEtagere(op, id, nom) {
  let r;
  await modifierFichierGitHub(FICHIER, (contenu) => {
    r = appliquerEtagere(JSON.parse(contenu || "[]"), op, id, nom);
    return JSON.stringify(r.etageres, null, 2) + "\n";
  }, `Étagères : ${op}${nom ? ` ${nom}` : ""} (depuis le site)`);
  return r;
}
