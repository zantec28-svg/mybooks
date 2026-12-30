import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";

// Fichier de sauvegarde : compressé puis chiffré (AES-256-GCM, clé tirée du mot de passe par scrypt).
// Marque (10) | sel (16) | iv (12) | sceau (16) | données. Le sceau refuse un fichier abîmé ou coupé.
const MARQUE = Buffer.from("MESLIVRES1");
const deriver = (mdp, sel) => scryptSync(mdp.normalize("NFKC"), sel, 32, { N: 2 ** 16, r: 8, p: 1, maxmem: 2 ** 27 });

export function chiffrer(objet, mdp) {
  const sel = randomBytes(16), iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", deriver(mdp, sel), iv);
  const donnees = Buffer.concat([c.update(gzipSync(JSON.stringify(objet))), c.final()]);
  return Buffer.concat([MARQUE, sel, iv, c.getAuthTag(), donnees]);
}

export function dechiffrer(fichier, mdp) {
  if (!fichier.subarray(0, 10).equals(MARQUE)) throw new Error("Ce fichier n'est pas une sauvegarde de Mes livres.");
  const d = createDecipheriv("aes-256-gcm", deriver(mdp, fichier.subarray(10, 26)), fichier.subarray(26, 38), { authTagLength: 16 });
  d.setAuthTag(fichier.subarray(38, 54));
  try {
    return JSON.parse(gunzipSync(Buffer.concat([d.update(fichier.subarray(54)), d.final()])));
  } catch {
    throw new Error("Mot de passe incorrect, ou fichier abîmé.");
  }
}
