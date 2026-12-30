import { pileALire } from "./bibliotheque";

// Bibliothèque <-> CSV (Excel, Google Sheets). Tourne dans le navigateur ; ce qui est lu ici
// est contrôlé de nouveau sur le serveur (importerDans, lib/fichier.js).

const COLONNES = ["Titre", "Auteurs", "Année", "Éditeur", "ISBN", "Format", "Étagère", "Lu", "Wishlist", "Pile à lire", "Notes", "Place", "Ajouté le", "Couverture"];
// Une cellule qui commence par = + - @ serait prise pour une formule : on la précède d'une apostrophe
const cellule = (v) => `"${String(v ?? "").replace(/^(?=[=+\-@])/, "'").replace(/"/g, '""')}"`;

export function versCsv({ livres, etageres }) {
  const noms = new Map(etageres.map((e) => [e.id, e.nom]));
  const pile = pileALire(livres).map((l) => l.id);
  const rang = (l) => pile.indexOf(l.id) + 1 || "";
  const lignes = livres.map((l) => [
    l.titre, l.auteurs, l.annee, l.editeur, l.isbn, l.formats.join(" + "), noms.get(l.etagere), l.lu ? "oui" : "non", l.souhait ? "oui" : "non",
    rang(l), l.notes, l.place, (l.ajoute || "").slice(0, 10), l.couverture,
  ]);
  // Marque UTF-8 au début : sans elle, Excel abîme les accents
  return "\uFEFF" + [COLONNES, ...lignes].map((l) => l.map(cellule).join(";")).join("\r\n") + "\r\n";
}

// Texte d'un fichier : UTF-8, ou l'ancien encodage d'Excel si ce n'en est pas.
export function decoder(octets) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(octets); } catch { return new TextDecoder("windows-1252").decode(octets); }
}

function lireLignes(texte) {
  texte = texte.replace(/^\uFEFF/, "");
  const entete = texte.slice(0, texte.search(/[\r\n]|$/));
  const sep = [";", ",", "\t"].sort((a, b) => entete.split(b).length - entete.split(a).length)[0];
  const lignes = [];
  let ligne = [], c = "", cite = false;
  for (let i = 0; i < texte.length; i++) {
    const x = texte[i];
    if (cite) {
      if (x !== '"') c += x;
      else if (texte[i + 1] === '"') { c += '"'; i++; }
      else cite = false;
    } else if (x === '"' && !c) cite = true;
    else if (x === sep) { ligne.push(c); c = ""; }
    else if (x === "\n" || x === "\r") {
      if (x === "\r" && texte[i + 1] === "\n") i++;
      ligne.push(c); lignes.push(ligne); ligne = []; c = "";
    } else c += x;
  }
  if (c || ligne.length) lignes.push([...ligne, c]);
  return lignes.filter((l) => l.some((v) => v.trim()));
}

const simple = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
// Noms de colonnes reconnus, par ordre de préférence (les nôtres, puis ceux d'autres sites)
const NOMS = {
  titre: ["titre", "title", "titredulivre", "livre", "nom"],
  auteurs: ["auteurs", "auteur", "author", "authors", "auteures"],
  annee: ["annee", "originalpublicationyear", "yearpublished", "year", "anneedeparution", "anneedepublication", "datedeparution", "datedepublication", "parution"],
  editeur: ["editeur", "publisher", "maisondedition", "edition"],
  isbn: ["isbn13", "isbn", "ean", "ean13", "isbn10"],
  format: ["format", "formats", "binding", "support", "type"],
  etagere: ["etagere", "etageres", "rayon", "shelf", "collection"],
  lu: ["lu", "read", "statut", "exclusiveshelf", "status", "etat", "readstatus"],
  souhait: ["wishlist", "souhait", "envie", "exclusiveshelf", "statut", "status", "readstatus"],
  pal: ["pilealire", "pal"],
  notes: ["notes", "commentaire", "commentaires", "remarques", "myreview", "privatenotes"],
  place: ["place"],
  ajoute: ["ajoutele", "ajoute", "dateadded", "datedajout"],
  couverture: ["couverture"],
};
const OUI = ["oui", "x", "1", "true", "vrai", "yes", "lu", "read", "termine", "ok"];
const ENVIE = ["oui", "x", "1", "true", "vrai", "yes", "toread", "wanttoread", "wishlist", "souhait", "envie"];

function date(v) {
  const iso = v.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  const fr = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  const [a, m, j] = iso ? iso.slice(1) : fr ? fr.slice(1).reverse() : [];
  return a ? `${a}-${m.padStart(2, "0")}-${j.padStart(2, "0")}` : "";
}

// Renvoie { livres, sansTitre }. Chaque livre porte le nom de son étagère dans `nomEtagere`.
export function depuisCsv(texte) {
  const [entete = [], ...lignes] = lireLignes(texte);
  const cles = entete.map(simple);
  const colonnes = Object.fromEntries(Object.entries(NOMS).map(([champ, noms]) => [champ, noms.map((n) => cles.indexOf(n)).filter((i) => i >= 0)]));
  if (!colonnes.titre.length) throw new Error("Je ne trouve pas de colonne « Titre » : la première ligne du fichier doit contenir le nom des colonnes.");

  const livres = [];
  for (const l of lignes) {
    // Première colonne remplie ; on ôte l'apostrophe ou la formule ="…" qui protège une valeur
    const val = (champ) => colonnes[champ].map((i) => (l[i] || "").trim().replace(/^="?(.*?)"?$/s, "$1").replace(/^'(?=[=+\-@])/, "")).find(Boolean) || "";
    const titre = val("titre");
    if (!titre) continue;
    const format = simple(val("format"));
    const ebook = /ebook|kindle|epub|numerique|liseuse|electroni/.test(format);
    const souhait = ENVIE.includes(simple(val("souhait")));
    livres.push({
      titre, souhait,
      auteurs: val("auteurs"),
      annee: val("annee").match(/\d{4}/)?.[0] || "",
      editeur: val("editeur"),
      isbn: val("isbn").replace(/[^\dX]/gi, ""),
      formats: [...(!ebook || /livre|papier|broche|poche|relie/.test(format) ? ["livre"] : []), ...(ebook ? ["ebook"] : [])],
      nomEtagere: val("etagere"),
      lu: OUI.includes(simple(val("lu"))),
      pal: Number(val("pal")) || 0,
      notes: val("notes"),
      place: Number(val("place")) || 0,
      ajoute: date(val("ajoute")),
      couverture: val("couverture"),
    });
  }
  return { livres, sansTitre: lignes.length - livres.length };
}
