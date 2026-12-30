import "./livres.css";
import { lireEtageres } from "@/lib/etageres";
import { lireLivres } from "@/lib/livres";
import Perso from "./Perso";

// Bibliothèque visible par tous ; les modifications demandent le code (APP_PIN).
export const dynamic = "force-dynamic";

export default async function Page() {
  const [livres, etageres] = await Promise.all([lireLivres(), lireEtageres()]);
  return <Perso livres={livres} etageres={etageres} />;
}
