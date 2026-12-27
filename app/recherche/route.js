import { refus } from "@/lib/code";
import { rechercher } from "@/lib/recherche";

// Recherche pendant la frappe. Une route plutôt qu'une action serveur : les actions
// passent l'une après l'autre, alors qu'ici une nouvelle frappe annule la précédente.
export async function POST(request) {
  const { code, q, isbn } = await request.json().catch(() => ({}));
  const r = await refus(code);
  if (r) return Response.json(r);

  const numero = String(isbn ?? "").replace(/[^\dX]/gi, "");
  if (isbn && !/^(97[89]\d{10}|\d{9}[\dX])$/i.test(numero)) {
    return Response.json({ erreur: "Ce code-barres n’est pas celui d’un livre (il doit commencer par 978 ou 979)." });
  }
  const texte = String(q ?? "").trim().slice(0, 150);
  if (!numero && texte.length < 2) return Response.json({ erreur: "Tape le titre du livre." });

  const { livres, pannes } = await rechercher(numero ? `isbn:${numero}` : texte);
  if (!livres.length) {
    return Response.json({ erreur: `Aucun livre trouvé${pannes.length ? ` (${pannes.join(" ; ")})` : ""}. Précise l’auteur, ou remplis les champs à la main.` });
  }
  return Response.json({ livres: numero ? [{ ...livres[0], isbn: numero }] : livres });
}
