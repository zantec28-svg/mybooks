import { createHash, timingSafeEqual } from "node:crypto";
import { lireBiblio } from "@/lib/biblio-bd";
import { requete } from "@/lib/bd";
import { ip, limiter } from "@/lib/comptes";
import { versCsv } from "@/lib/csv";

// Bibliothèque du propriétaire du site en CSV, copiée chaque mois sur son Drive par
// outils/export-drive.gs. Un seul compte (SAUVEGARDE_EMAIL), avec la clé SAUVEGARDE_CLE :
// les bibliothèques des autres ne sortent jamais par ici.
export const dynamic = "force-dynamic";

const CLE_MIN = 24;
const h = (s) => createHash("sha256").update(s).digest();
const non = (texte, status) => new Response(texte, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(request) {
  const cle = process.env.SAUVEGARDE_CLE || "";
  const email = (process.env.SAUVEGARDE_EMAIL || "").trim().toLowerCase();
  if (cle.length < CLE_MIN || !email) return non("Sauvegarde non configurée.", 503);
  // Dans un en-tête et pas dans l'adresse, qui reste dans les journaux
  const recue = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  try {
    if (!timingSafeEqual(h(recue), h(cle))) {
      await limiter(`export:${await ip()}`, 10, 15);
      return non("Clé incorrecte.", 401);
    }
    const { rows } = await requete("SELECT id FROM comptes WHERE email = $1", [email]);
    if (!rows[0]) return non("Aucun compte avec l'adresse SAUVEGARDE_EMAIL.", 404);
    return new Response(versCsv(await lireBiblio(rows[0].id)), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (e) {
    return non(e.message, 503);
  }
}
