import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

// Ancien code d'accès (APP_PIN) : ne sert plus qu'une fois, à rattacher la bibliothèque
// d'origine au compte de son propriétaire. Peut ensuite être supprimé des réglages Vercel.
export const codeConfigure = () => Boolean(process.env.APP_PIN);

export function codeValide(saisi) {
  if (!codeConfigure()) return false;
  const h = (s) => createHash("sha256").update(String(s ?? "")).digest();
  return timingSafeEqual(h(saisi), h(process.env.APP_PIN));
}
