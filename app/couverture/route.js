// Relaie une couverture pour la vue 3D : un navigateur refuse d'utiliser dans une scène 3D
// l'image d'un site qui ne l'y autorise pas. Limité aux deux sources de couvertures.
const SOURCE = /^https:\/\/(covers\.openlibrary\.org\/b\/|books\.google\.(com|fr)\/books\/)/;
const POIDS_MAX = 3_000_000;
const non = (status) => new Response(null, { status, headers: { "Cache-Control": "public, max-age=3600" } });

export async function GET(request) {
  const u = new URL(request.url).searchParams.get("u") || "";
  if (!SOURCE.test(u)) return non(400);
  const r = await fetch(u, { headers: { "User-Agent": "mes-livres/1.0 (application personnelle)" }, signal: AbortSignal.timeout(9000) }).catch(() => null);
  const type = r?.headers.get("content-type") || "";
  if (!r?.ok || !/^image\/(jpeg|png|webp|gif)/.test(type)) return non(404);
  const image = await r.arrayBuffer();
  if (image.byteLength > POIDS_MAX) return non(404);
  return new Response(image, { headers: { "Content-Type": type, "Cache-Control": "public, max-age=2592000, s-maxage=31536000, immutable" } });
}
