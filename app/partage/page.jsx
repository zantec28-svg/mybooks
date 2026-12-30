import "../livres.css";
import { notFound } from "next/navigation";
import Partage from "./Partage";

// Version partagée : chaque lectrice a sa bibliothèque, enregistrée dans son Google Drive.
// Le serveur ne reçoit et ne garde rien. L'identifiant client OAuth n'est pas un secret.
export const metadata = { title: "Ma bibliothèque", robots: { index: false } };

export default function Page() {
  if (!process.env.GOOGLE_CLIENT_ID) notFound(); // en sommeil tant que Google n'est pas configuré
  return <Partage clientId={process.env.GOOGLE_CLIENT_ID} />;
}
