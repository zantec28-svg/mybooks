"use server";

import { randomUUID } from "node:crypto";
import { refus } from "@/lib/code";
import { changerEtagere } from "@/lib/etageres";
import { ajouterLivre, ecritureConfiguree, modifierLivre, supprimerLivre } from "@/lib/livres";

const texte = (v, max = 200) => String(v ?? "").trim().slice(0, max);
const NON_CONFIGURE = { erreur: "Écriture non configurée sur le serveur (variable GITHUB_TOKEN)." };

// Bouton « Modifier » : le code est-il le bon ?
export async function verifierCode(code) {
  const r = await refus(code);
  return r ? { erreur: r.code ? "Code incorrect." : r.erreur } : { ok: true };
}

// Ajout (sans id) ou modification (avec id) d'un livre.
export async function enregistrerLivre(saisie, code) {
  const r = await refus(code);
  if (r) return r;
  if (!ecritureConfiguree()) return NON_CONFIGURE;

  const couverture = texte(saisie?.couverture, 60_000);
  const livre = {
    titre: texte(saisie?.titre),
    auteurs: texte(saisie?.auteurs),
    annee: texte(saisie?.annee, 4).replace(/\D/g, ""),
    editeur: texte(saisie?.editeur, 120),
    isbn: texte(saisie?.isbn, 13).replace(/[^\dX]/gi, ""),
    // Google Books, Open Library, ou petite vignette d'une photo
    couverture: /^(https:\/\/books\.google\.[a-z.]+\/|https:\/\/covers\.openlibrary\.org\/|data:image\/jpeg;base64,)/.test(couverture) ? couverture : "",
    formats: ["livre", "ebook"].filter((f) => Array.isArray(saisie?.formats) && saisie.formats.includes(f)),
    etagere: texte(saisie?.etagere, 40),
    lu: saisie?.lu === true,
    notes: texte(saisie?.notes, 500),
  };
  if (!livre.titre) return { erreur: "Le titre est obligatoire." };
  if (!livre.formats.length) return { erreur: "Coche au moins un format : livre ou ebook." };

  try {
    const id = texte(saisie.id, 40);
    const nouvelId = id || randomUUID();
    const data = id
      ? await modifierLivre(id, livre)
      : await ajouterLivre({ id: nouvelId, ...livre, ajoute: new Date().toISOString() });
    return { ok: true, id: nouvelId, data };
  } catch (e) {
    return { erreur: e.message || "Enregistrement impossible." };
  }
}

export async function retirerLivre(id, code) {
  const r = await refus(code);
  if (r) return r;
  if (!ecritureConfiguree()) return NON_CONFIGURE;
  try {
    return { ok: true, data: await supprimerLivre(texte(id, 40)) };
  } catch (e) {
    return { erreur: e.message || "Suppression impossible." };
  }
}

export async function gererEtagere(op, id, nom, code) {
  const r = await refus(code);
  if (r) return r;
  if (!ecritureConfiguree()) return NON_CONFIGURE;
  if (!["creer", "renommer", "supprimer", "monter", "descendre"].includes(op)) return { erreur: "Action inconnue." };
  const propre = texte(nom, 60);
  if (!propre && (op === "creer" || op === "renommer")) return { erreur: "Donne un nom à l’étagère." };
  try {
    return { ok: true, ...(await changerEtagere(op, texte(id, 40), propre)) };
  } catch (e) {
    return { erreur: e.message || "Modification impossible." };
  }
}
