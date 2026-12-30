import { refus } from "@/lib/code";
import { rechercher } from "@/lib/recherche";

// Recherche pendant la frappe. Une route plutôt qu'une action serveur : les actions
// passent l'une après l'autre, alors qu'ici une nouvelle frappe annule la précédente.
export async function POST(request) {
  const { code, q, isbn } = await request.json().catch(() => ({}));
  const r = await refus(code);
  if (r) return Response.json(r);

  return Response.json(await rechercher({ q, isbn }));
}
