import "./livres.css";
import { lireEtageres } from "@/lib/etageres";
import { lireLivres } from "@/lib/livres";
import Livres from "./Livres";

// Bibliothèque visible par tous ; les modifications demandent le code (APP_PIN).
export const dynamic = "force-dynamic";

export default async function Page() {
  const [livres, etageres] = await Promise.all([lireLivres(), lireEtageres()]);
  return <Livres data={livres} etageres={etageres} />;
}
