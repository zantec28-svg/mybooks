import "./livres.css";
import { lireLivres } from "@/lib/livres";
import Livres from "./Livres";

// Bibliothèque visible par tous ; les modifications demandent le code (APP_PIN).
export const dynamic = "force-dynamic";

export default async function Page() {
  return <Livres data={await lireLivres()} />;
}
