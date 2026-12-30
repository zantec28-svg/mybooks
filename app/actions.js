"use server";

import { after } from "next/server";
import { modifierBiblio } from "@/lib/biblio-bd";
import * as comptes from "@/lib/comptes";
import { courrielConfigure, envoyerNotif, envoyerOubli, notifConfiguree } from "@/lib/courriel";
import { enregistrerDans, etagereDans, importerDans, rangerDans, retirerDe } from "@/lib/fichier";

const texte = (v, max = 200) => String(v ?? "").trim().slice(0, max);

// Renvoie { ok: true, … } ou { erreur } : le navigateur affiche l'erreur telle quelle.
async function repondre(fn) {
  try {
    return { ok: true, ...(await fn()) };
  } catch (e) {
    if (e instanceof TypeError) return { erreur: "Demande illisible." };
    return { erreur: e.message || "Enregistrement impossible." };
  }
}

// ---- Bibliothèque : toujours celle du compte connecté
const modifier = (fn) => repondre(async () => modifierBiblio((await comptes.exigerCompte()).id, fn));

// Ajout (sans id) ou modification (avec id) d'un livre.
export async function enregistrerLivre(livre) {
  return modifier((b) => enregistrerDans(b, livre));
}
export async function retirerLivre(id) {
  return modifier((b) => retirerDe(b, texte(id, 40)));
}
// Ordre des livres d'une étagère : voir rangerLivres (lib/bibliotheque.js).
export async function ranger(ids, deplace) {
  return modifier((b) => rangerDans(b, ids, deplace));
}
export async function gererEtagere(op, id, nom) {
  if (!["creer", "renommer", "supprimer", "monter", "descendre"].includes(op)) return { erreur: "Action inconnue." };
  return modifier((b) => etagereDans(b, op, texte(id, 40), nom));
}
// Livres lus dans un fichier CSV (lib/csv.js).
export async function importer(livres) {
  return modifier((b) => importerDans(b, livres));
}

// ---- Compte
export async function creerCompte(email, mdp) {
  return repondre(async () => {
    await comptes.creerCompte(email, mdp);
    if (notifConfiguree()) after(() => notifier().catch((e) => console.error("Notification :", e.message)));
  });
}
// 20 par jour au plus : le quota gratuit d'e-mails doit rester aux mots de passe oubliés.
async function notifier() {
  await comptes.limiter("notification", 20, 1440);
  await envoyerNotif(await comptes.compterComptes());
}
export async function connecter(email, mdp) {
  return repondre(() => comptes.connecter(email, mdp));
}
export async function deconnecter() {
  return repondre(() => comptes.fermerSession());
}
export async function changerMdp(actuel, nouveau) {
  return repondre(async () => comptes.changerMdp((await comptes.exigerCompte()).id, actuel, nouveau));
}
export async function supprimerCompte(mdp) {
  return repondre(async () => comptes.supprimerCompte((await comptes.exigerCompte()).id, mdp));
}
export async function oublier(saisie) {
  return repondre(async () => {
    if (!courrielConfigure()) throw new Error("L’envoi d’e-mails n’est pas encore configuré sur ce site.");
    const email = comptes.lireEmail(saisie);
    const jeton = await comptes.demanderOubli(email);
    // Envoi après la réponse : elle est la même, et aussi rapide, que l'adresse existe ou non
    if (jeton) after(() => envoyerOubli(email, jeton).catch((e) => console.error(e.message)));
  });
}
export async function reinitialiser(jeton, mdp) {
  return repondre(() => comptes.reinitialiser(jeton, mdp));
}
