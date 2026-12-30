import { createHash, timingSafeEqual } from "node:crypto";
import { requete } from "@/lib/bd";
import { chiffrer } from "@/lib/chiffre.mjs";
import { ip, limiter } from "@/lib/comptes";

// Tous les comptes et toutes les bibliothèques, dans un fichier chiffré que outils/sauvegarde-drive.gs
// range chaque mois sur le Drive du propriétaire. Deux secrets distincts (réglages Vercel) :
//   SAUVEGARDE_CLE : permet de télécharger le fichier ; connue du script Google
//   SAUVEGARDE_MDP : permet de le lire ; jamais donné à Google
export const dynamic = "force-dynamic";

const LONGUEUR_MIN = 24;
const h = (s) => createHash("sha256").update(s).digest();
const non = (texte, status) => new Response(texte, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(request) {
  // Sans les espaces ou retours à la ligne collés par erreur dans les réglages Vercel
  const [cle, mdp] = [process.env.SAUVEGARDE_CLE, process.env.SAUVEGARDE_MDP].map((v) => (v || "").trim());
  if (cle.length < LONGUEUR_MIN || mdp.length < LONGUEUR_MIN || cle === mdp) return non("Sauvegarde non configurée.", 503);
  // Dans un en-tête et pas dans l'adresse, qui reste dans les journaux
  const recue = (request.headers.get("authorization") || "").replace(/^Bearer /, "").trim();
  try {
    if (!timingSafeEqual(h(recue), h(cle))) {
      await limiter(`sauvegarde:${await ip()}`, 10, 15);
      return non("Clé incorrecte.", 401);
    }
    // Une seule requête : comptes et bibliothèques sont pris au même instant. Sans les sessions.
    const { rows: [s] } = await requete(`SELECT now() AS faite,
      (SELECT coalesce(json_agg(c), '[]') FROM (SELECT id, email, mdp, cree FROM comptes) c) AS comptes,
      (SELECT coalesce(json_agg(b), '[]') FROM (SELECT id, compte, livres, etageres FROM bibliotheques WHERE compte IS NOT NULL) b) AS bibliotheques`);
    const fichier = chiffrer({ version: 1, ...s }, mdp);
    // Par morceaux : Vercel limite à 4,5 Mo une réponse envoyée d'un bloc
    let i = 0;
    const flux = new ReadableStream({
      pull(c) {
        if (i >= fichier.length) return c.close();
        c.enqueue(new Uint8Array(fichier.subarray(i, i += 65536)));
      },
    });
    return new Response(flux, {
      headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store", "X-Taille": String(fichier.length), "X-Comptes": String(s.comptes.length) },
    });
  } catch (e) {
    return non(e.message, 503);
  }
}
