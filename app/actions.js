"use server";

import { randomUUID } from "node:crypto";
import { nettoyerLivre } from "@/lib/bibliotheque";
import { refus } from "@/lib/code";
import { changerEtagere } from "@/lib/etageres";
import { ajouterLivre, ecritureConfiguree, modifierLivre, ordonnerLivres, supprimerLivre } from "@/lib/livres";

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

  try {
    const livre = nettoyerLivre(saisie);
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

// Ordre des livres d'une étagère : voir rangerLivres (lib/bibliotheque.js).
export async function ranger(ids, deplace, code) {
  const r = await refus(code);
  if (r) return r;
  if (!ecritureConfiguree()) return NON_CONFIGURE;
  try {
    return { ok: true, data: await ordonnerLivres(ids, deplace) };
  } catch (e) {
    return { erreur: e.message || "Rangement impossible." };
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
