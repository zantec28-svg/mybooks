import { appliquerEtagere, mettreAJour, nettoyerLivre, rangerLivres, sousLaPile } from "./bibliotheque";

// Une bibliothèque tient dans un fichier JSON : { application, version, livres, etageres }.
// Le même format sert dans Google Drive, dans le navigateur (essai) et au téléchargement.
export const vide = () => ({ application: "mes-livres", version: 1, livres: [], etageres: [] });
export const versTexte = (b) => JSON.stringify({ ...vide(), livres: b.livres, etageres: b.etageres }, null, 1);

// Refuse un fichier illisible plutôt que de le prendre pour une bibliothèque vide,
// qui serait ensuite enregistrée par-dessus.
export function depuisTexte(texte) {
  let b;
  try { b = JSON.parse(texte); } catch {}
  const bon = b?.application === "mes-livres" && Array.isArray(b.livres) && Array.isArray(b.etageres)
    && b.livres.every((l) => l && typeof l.id === "string" && typeof l.titre === "string")
    && b.etageres.every((e) => e && typeof e.id === "string" && typeof e.nom === "string");
  if (!bon) throw new Error("Ce fichier n’est pas une bibliothèque lisible.");
  if (b.version > 1) throw new Error("Cette bibliothèque vient d’une version plus récente : recharge la page.");
  const texteVide = { auteurs: "", annee: "", editeur: "", isbn: "", couverture: "", etagere: "", notes: "", ajoute: "" };
  return { livres: b.livres.map((l) => ({ ...texteVide, formats: [], lu: false, souhait: false, pal: 0, ...l })), etageres: b.etageres };
}

export function enregistrerDans(b, saisie) {
  const livre = nettoyerLivre(saisie);
  if (!saisie.id) {
    const id = crypto.randomUUID();
    b.livres.push({ id, ...livre, ajoute: new Date().toISOString() });
    return { id };
  }
  const i = b.livres.findIndex((l) => l.id === saisie.id);
  if (i < 0) throw new Error("Ce livre n’existe plus : il a été retiré sur un autre appareil.");
  b.livres[i] = mettreAJour(b.livres[i], livre);
  return { id: saisie.id };
}

export function retirerDe(b, id) {
  b.livres = b.livres.filter((l) => l.id !== id);
}

export function rangerDans(b, ids, deplace) {
  b.livres = rangerLivres(b.livres, ids, deplace);
}

export function etagereDans(b, op, id, nom) {
  const r = appliquerEtagere(b.etageres, op, id, nom);
  b.etageres = r.etageres;
  return { id: r.id };
}

// Ajoute à `b` ce qu'il lui manque de `autre`, sans doublon. Renvoie le nombre de livres ajoutés.
export function fusionnerDans(b, autre) {
  const etagere = new Map([["", ""]]);
  for (const e of autre.etageres) {
    const meme = b.etageres.find((x) => x.id === e.id || x.nom.toLowerCase() === e.nom.toLowerCase());
    if (!meme) b.etageres.push(e);
    etagere.set(e.id, (meme || e).id);
  }
  const cle = (l) => `${l.titre}|${l.auteurs}`.toLowerCase();
  const connus = new Set(b.livres.flatMap((l) => [l.id, cle(l)]));
  let n = 0;
  for (const l of autre.livres) {
    if (connus.has(l.id) || connus.has(cle(l))) continue;
    b.livres.push({ id: l.id, ...nettoyerLivre(l), etagere: etagere.get(l.etagere) || "", ajoute: l.ajoute, ...(l.place > 0 ? { place: l.place } : {}) });
    n++;
  }
  return n;
}

// Ajoute les livres d'un CSV (lib/csv.js) : jamais de remplacement, et rien en double.
// La saisie vient du navigateur : chaque livre repasse par nettoyerLivre.
export function importerDans(b, saisies) {
  if (!Array.isArray(saisies)) throw new Error("Liste illisible.");
  const cle = (l) => `${l.titre}|${l.auteurs}`.toLowerCase();
  const connus = new Set(b.livres.flatMap((l) => [cle(l), ...(l.isbn ? [l.isbn] : [])]));
  const etageres = new Map(b.etageres.map((e) => [e.nom.toLowerCase(), e.id]));
  const bouts = new Map(); // dernière place prise sur chaque étagère
  for (const l of b.livres) bouts.set(l.etagere || "", Math.max(bouts.get(l.etagere || "") || 0, l.place || 0));
  const pile = sousLaPile(b.livres);

  const nouveaux = [];
  for (const s of saisies) {
    const nom = String(s?.nomEtagere ?? "").trim().slice(0, 60);
    const livre = nettoyerLivre({ ...s, etagere: "", pal: 0 });
    if (connus.has(cle(livre)) || (livre.isbn && connus.has(livre.isbn))) continue;
    connus.add(cle(livre));
    if (livre.isbn) connus.add(livre.isbn);
    if (nom && !livre.souhait && livre.formats.includes("livre")) {
      if (!etageres.has(nom.toLowerCase())) {
        const r = appliquerEtagere(b.etageres, "creer", "", nom);
        b.etageres = r.etageres;
        etageres.set(nom.toLowerCase(), r.id);
      }
      livre.etagere = etageres.get(nom.toLowerCase());
    }
    const jour = /^\d{4}-\d\d-\d\d$/.test(s.ajoute) && !Number.isNaN(Date.parse(s.ajoute)) ? s.ajoute : new Date().toISOString();
    nouveaux.push({ livre: { id: crypto.randomUUID(), ...livre, ajoute: jour }, place: Number(s.place) || 0, pal: Number(s.pal) || 0 });
  }
  // Même ordre que dans le fichier, à la suite de ce qui est déjà rangé
  for (const n of nouveaux.filter((x) => x.place > 0).sort((x, y) => x.place - y.place)) {
    const e = n.livre.etagere;
    bouts.set(e, (bouts.get(e) || 0) + 1);
    n.livre.place = bouts.get(e);
  }
  nouveaux.filter((x) => x.pal > 0 && !x.livre.lu && !x.livre.souhait).sort((x, y) => x.pal - y.pal).forEach((n, i) => { n.livre.pal = pile + i; });
  b.livres.push(...nouveaux.map((n) => n.livre));
  return { ajoutes: nouveaux.length, doublons: saisies.length - nouveaux.length };
}
