import { compteConnecte, limiter } from "@/lib/comptes";
import { rechercher } from "@/lib/recherche";

// Recherche pendant la frappe, pour les comptes connectés. Une route plutôt qu'une action
// serveur : les actions passent l'une après l'autre, alors qu'ici une nouvelle frappe
// annule la précédente.
export async function POST(request) {
  const { q, isbn } = await request.json().catch(() => ({}));
  try {
    const compte = await compteConnecte();
    if (!compte) return Response.json({ erreur: "Ta session est terminée : recharge la page et reconnecte-toi." });
    await limiter(`recherche:${compte.id}`, 60, 1); // protège les quotas gratuits
  } catch (e) {
    return Response.json({ erreur: e.message });
  }
  return Response.json(await rechercher({ q: q && String(q).slice(0, 200), isbn: isbn && String(isbn).slice(0, 20) }));
}
