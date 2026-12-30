import "./livres.css";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { lireBiblio } from "@/lib/biblio-bd";
import { compteConnecte } from "@/lib/comptes";
import Perso from "./Perso";

// Connecté : sa bibliothèque. Sinon : un exemple fixe (data/exemple.json), en lecture seule.
// La bibliothèque d'un compte, même celle du propriétaire du site, n'est jamais montrée aux visiteurs.
export const dynamic = "force-dynamic";

const lireExemple = async () => JSON.parse(await readFile(path.join(process.cwd(), "data/exemple.json"), "utf8"));

export default async function Page() {
  const compte = await compteConnecte();
  const { livres, etageres } = compte ? await lireBiblio(compte.id) : await lireExemple();
  return <Perso key={compte?.id || "visite"} {...{ livres, etageres }} email={compte?.email} />;
}
