import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { mettreAJour, rangerLivres } from "./bibliotheque";
import { modifierFichierGitHub } from "./github";

export { ecritureConfiguree } from "./github";

// Bibliothèque : data/livres.json (liste en clair, visible par tous).
// Écriture via l'API GitHub (lib/github.js).
const FICHIER = "data/livres.json";

export async function lireLivres() {
  return JSON.parse(await readFile(path.join(process.cwd(), FICHIER), "utf8"));
}

// Applique `modifier(liste)` à la version sur GitHub et commit. Renvoie la liste à jour.
async function modifierListe(modifier, message) {
  let liste;
  await modifierFichierGitHub(FICHIER, (contenu) => {
    liste = JSON.parse(contenu || "[]");
    liste = modifier(liste) || liste;
    return JSON.stringify(liste, null, 2) + "\n";
  }, message);
  return liste;
}

function position(liste, id) {
  const i = liste.findIndex((l) => l.id === id);
  if (i < 0) throw new Error("Ce livre n’existe plus : recharge la page.");
  return i;
}

export function ajouterLivre(livre) {
  return modifierListe((l) => { l.push(livre); }, `Livres : ajout de ${livre.titre} (depuis le site)`);
}

export function modifierLivre(id, livre) {
  return modifierListe((l) => {
    const i = position(l, id);
    l[i] = mettreAJour(l[i], livre);
  }, `Livres : modification de ${livre.titre} (depuis le site)`);
}

export function supprimerLivre(id) {
  return modifierListe((l) => { l.splice(position(l, id), 1); }, "Livres : suppression (depuis le site)");
}

export function ordonnerLivres(ids, deplace) {
  return modifierListe((l) => rangerLivres(l, ids, deplace), "Livres : ordre sur une étagère (depuis le site)");
}
