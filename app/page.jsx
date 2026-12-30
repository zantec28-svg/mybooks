import "./livres.css";
import { lireBiblio, lireVitrine } from "@/lib/biblio-bd";
import { bdUtilisable, lireFichiers } from "@/lib/bd";
import { codeConfigure } from "@/lib/code";
import { compteConnecte } from "@/lib/comptes";
import Perso from "./Perso";

// Connecté : sa bibliothèque. Sinon : la vitrine (celle du propriétaire du site), en lecture seule.
export const dynamic = "force-dynamic";

export default async function Page() {
  if (!bdUtilisable()) return <Perso {...(await lireFichiers())} />;
  const compte = await compteConnecte();
  const vitrine = compte ? null : await lireVitrine();
  const { livres, etageres } = vitrine || (await lireBiblio(compte.id));
  const aReprendre = Boolean(compte) && codeConfigure() && (await lireVitrine()).libre;
  return <Perso key={compte?.id || "visite"} {...{ livres, etageres, aReprendre }} email={compte?.email} />;
}
