import "server-only";
import { requete, transaction } from "./bd";
import { fusionnerDans } from "./fichier";

// Bibliothèques enregistrées dans la base. Chaque fonction reçoit l'identifiant du compte
// CONNECTÉ (lib/comptes.js), jamais un identifiant envoyé par le navigateur.
const LIVRES_MAX = 5000;
const POIDS_MAX = 3_000_000;

export async function lireVitrine() {
  const { rows } = await requete("SELECT livres, etageres, compte IS NULL AS libre FROM bibliotheques WHERE vitrine");
  return rows[0] || { livres: [], etageres: [], libre: false };
}

export async function lireBiblio(compte) {
  const { rows } = await requete("SELECT livres, etageres, vitrine FROM bibliotheques WHERE compte = $1", [compte]);
  if (!rows[0]) throw new Error("Bibliothèque introuvable.");
  return rows[0];
}

// Applique `fn(biblio)` à la version de la base, verrouillée pendant ce temps : deux
// appareils qui enregistrent en même temps ne s'écrasent pas.
export function modifierBiblio(compte, fn) {
  return transaction(async (q) => {
    const { rows: [b] } = await q("SELECT id, livres, etageres FROM bibliotheques WHERE compte = $1 FOR UPDATE", [compte]);
    if (!b) throw new Error("Bibliothèque introuvable.");
    const r = fn(b);
    const livres = JSON.stringify(b.livres);
    const etageres = JSON.stringify(b.etageres);
    if (b.livres.length > LIVRES_MAX || b.etageres.length > 200 || livres.length + etageres.length > POIDS_MAX) {
      throw new Error("Ta bibliothèque est pleine : retire des livres ou des photos de couverture.");
    }
    await q("UPDATE bibliotheques SET livres = $2, etageres = $3 WHERE id = $1", [b.id, livres, etageres]);
    return { ...r, data: b.livres, etageres: b.etageres };
  });
}

// La vitrine d'origine (sans compte) devient la bibliothèque de ce compte, qui garde ses livres.
export function reclamerVitrine(compte) {
  return transaction(async (q) => {
    const { rows: [v] } = await q("SELECT id, livres, etageres FROM bibliotheques WHERE vitrine AND compte IS NULL FOR UPDATE");
    if (!v) throw new Error("Cette bibliothèque a déjà été reprise.");
    const { rows: [mienne] } = await q("DELETE FROM bibliotheques WHERE compte = $1 RETURNING livres, etageres", [compte]);
    if (mienne) fusionnerDans(v, mienne);
    await q("UPDATE bibliotheques SET compte = $2, livres = $3, etageres = $4 WHERE id = $1",
      [v.id, compte, JSON.stringify(v.livres), JSON.stringify(v.etageres)]);
  });
}
