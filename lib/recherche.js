// Reconnaissance gratuite des livres, par titre/auteur ou par ISBN :
//  - Google Books : la meilleure base pour les éditions françaises. Sans clé, le quota
//    est partagé par tout Internet et souvent épuisé : GOOGLE_BOOKS_KEY (gratuite) conseillée.
//  - Open Library : sans clé ; fournit l'année de première parution.
//  - Catalogue général de la BnF : sans clé, presque tout ce qui paraît en France, mais sans couverture.
// Tourne sur le serveur (route /recherche) ou dans le navigateur (version partagée).
// Les trois sont interrogées en même temps, puis les doublons sont fusionnés.

async function lire(nom, url) {
  const r = await fetch(url, {
    headers: typeof window === "undefined" ? { "User-Agent": "mes-livres/1.0 (application personnelle)" } : {},
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  }).catch(() => { throw new Error(`${nom} est injoignable`); });
  if (r.status === 429) throw new Error(`${nom} : quota épuisé`);
  if (!r.ok) throw new Error(`${nom} ne répond pas (${r.status})`);
  return r;
}
const json = async (nom, url) => (await lire(nom, url)).json();

const annee = (d) => String(d ?? "").match(/\d{4}/)?.[0] || "";

async function google(q) {
  const p = new URLSearchParams({ q, maxResults: "15", printType: "books", country: "FR" });
  if (!q.startsWith("isbn:")) p.set("langRestrict", "fr");
  const cle = process.env.GOOGLE_BOOKS_KEY || process.env.NEXT_PUBLIC_GOOGLE_BOOKS_KEY;
  if (cle) p.set("key", cle);
  const r = await json("Google Books", `https://www.googleapis.com/books/v1/volumes?${p}`);
  return (r.items || []).filter((x) => x.volumeInfo?.title).map(({ volumeInfo: v }) => ({
    titre: v.title,
    auteurs: (v.authors || []).join(", "),
    annee: annee(v.publishedDate),
    editeur: v.publisher || "",
    isbn: (v.industryIdentifiers || []).find((i) => i.type === "ISBN_13")?.identifier || "",
    couverture: (v.imageLinks?.thumbnail || "").replace(/^http:/, "https:").replace("&edge=curl", ""),
  }));
}

async function openLibrary(q) {
  const p = new URLSearchParams({
    q, limit: "15", lang: "fr",
    fields: "key,title,author_name,first_publish_year,cover_i,editions,editions.title,editions.cover_i,editions.isbn,editions.publisher",
  });
  const r = await json("Open Library", `https://openlibrary.org/search.json?${p}`);
  return (r.docs || []).filter((d) => d.title).map((d) => {
    const e = d.editions?.docs?.[0] || {}; // l'édition qui correspond le mieux (titre français…)
    const image = [e.cover_i, d.cover_i].find((n) => n > 0);
    return {
      titre: e.title || d.title,
      auteurs: (d.author_name || []).slice(0, 3).join(", "),
      annee: annee(d.first_publish_year),
      editeur: e.publisher?.[0] || "",
      isbn: (e.isbn || []).find((i) => i.length === 13) || "",
      couverture: image ? `https://covers.openlibrary.org/b/id/${image}-L.jpg` : "",
      origine: true, // l'année est celle de la première parution
    };
  });
}

// Les notices de la BnF sont en XML UNIMARC : des champs numérotés (200 = titre, 700 = auteur…)
// découpés en sous-champs à une lettre.
const ENTITES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const propre = (t) => t
  .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, hex, dec, nom) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : ENTITES[nom] ?? m))
  .replace(/[\u0080-\u009f]/g, "") // marques de classement autour des articles (« Le », « La »)
  .replace(/\s+/g, " ").trim();

function notice(xml) {
  const champs = [...xml.matchAll(/<(?:\w+:)?datafield\b[^>]*\btag="(\d{3})"[^>]*>([\s\S]*?)<\/(?:\w+:)?datafield>/g)].map(([, tag, corps]) => ({
    tag, sous: [...corps.matchAll(/<(?:\w+:)?subfield\b[^>]*\bcode="(\w)"[^>]*>([^<]*)</g)].map(([, code, v]) => [code, propre(v)]),
  }));
  const val = (c, code) => c?.sous.find(([k]) => k === code)?.[1] || "";
  const un = (tags, code) => champs.filter((c) => tags.includes(c.tag)).map((c) => val(c, code)).find(Boolean) || "";
  const personnes = champs.filter((c) => ["700", "701", "702"].includes(c.tag));
  const ecrivains = personnes.filter((c) => c.tag !== "702" && (!val(c, "4") || val(c, "4") === "070")); // 070 = auteur du texte
  const tome = [un(["200"], "h"), un(["200"], "i")].filter(Boolean).join(", ");
  const isbn = [un(["073"], "a"), un(["010"], "a")].map((n) => n.replace(/\D/g, "")).find((n) => /^97[89]\d{10}$/.test(n));
  return {
    titre: [un(["200"], "a"), tome].filter(Boolean).join(" – "),
    auteurs: [...new Set((ecrivains.length ? ecrivains : personnes.slice(0, 1)).map((c) => `${val(c, "b")} ${val(c, "a")}`.trim()))].slice(0, 3).join(", "),
    annee: annee(un(["210", "214", "219"], "d")),
    editeur: un(["210", "214", "219"], "c"),
    isbn: isbn || "",
    couverture: "",
  };
}

async function noticesBnf(query) {
  const p = new URLSearchParams({ version: "1.2", operation: "searchRetrieve", recordSchema: "unimarcXchange", maximumRecords: "30", query });
  const appel = () => lire("La BnF", `https://catalogue.bnf.fr/api/SRU?${p}`);
  const debut = Date.now();
  // Elle refuse parfois une demande quand elle est chargée : un second essai si le refus est rapide
  const r = await appel().catch((e) => { if (Date.now() - debut > 3000) throw e; return appel(); });
  const xml = await r.text();
  return [...xml.matchAll(/<(?:\w+:)?recordData>([\s\S]*?)<\/(?:\w+:)?recordData>/g)].map(([, x]) => notice(x)).filter((l) => l.titre && !l.titre.startsWith("["));
}

async function bnf(q) {
  const numero = q.match(/^isbn:(.+)/)?.[1];
  if (numero) return noticesBnf(`bib.fuzzyISBN adj "${numero}"`);
  const mots = q.replace(/["\\]/g, " ").trim().split(/\s+/);
  const livre = 'bib.doctype any "a"';
  // « titre auteur » ou « auteur titre » : le nom est au bout ou au début. Sinon, les mots n'importe où.
  const paire = (titre, auteur) => `(bib.title all "${titre.join(" ")}" and bib.author all "${auteur}")`;
  const precise = mots.length > 1 ? `(${paire(mots.slice(0, -1), mots.at(-1))} or ${paire(mots.slice(1), mots[0])})` : `bib.title all "${mots[0]}"`;
  const r = await Promise.allSettled([noticesBnf(`${precise} and ${livre}`), noticesBnf(`bib.anywhere all "${mots.join(" ")}" and ${livre}`)]);
  if (r.every((x) => x.status === "rejected")) throw r[0].reason;
  return r.flatMap((x) => x.value || []);
}

const simple = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const cle = (l) => `${simple(l.titre)}|${simple(l.auteurs.split(",")[0]).split(" ").pop()}`;

// Regroupe les éditions d'un même livre : on garde la première trouvée, complétée par
// les suivantes, avec l'année de première parution quand elle est connue.
function fusionner(listes) {
  const livres = new Map();
  for (const l of listes.flat()) {
    const k = cle(l);
    const deja = livres.get(k);
    if (!deja) { livres.set(k, { ...l }); continue; }
    for (const c of ["editeur", "isbn", "couverture"]) deja[c] ||= l[c];
    if (l.annee && (!deja.annee || (l.origine && !deja.origine))) {
      deja.annee = l.annee;
      deja.origine = l.origine;
    }
  }
  return [...livres.values()].map(({ origine, ...l }) => l);
}

// Éloignement entre un livre et la recherche : les mots cherchés absents du titre et des auteurs,
// puis un titre qui en dit plus que la recherche (une étude sur le livre, un coffret…),
// puis un auteur qui n'est pas dans la recherche (« L'Étranger, Camus » écrit par un autre).
function ecart(l, mots) {
  const t = simple(l.titre).split(" ");
  const noms = simple(l.auteurs).split(" ");
  const tout = [...t, ...noms];
  const absents = mots.filter((m) => !tout.some((x) => x.startsWith(m))).length;
  return absents * 2 + (t.every((x) => mots.includes(x)) ? 0 : 1) + (noms.some((x) => mots.includes(x)) ? 0 : 0.5);
}

async function interroger(q) {
  const r = await Promise.allSettled([google(q), openLibrary(q), bnf(q)]);
  const pannes = r.filter((x) => x.status === "rejected").map((x) => x.reason.message);
  const livres = fusionner(r.filter((x) => x.status === "fulfilled").map((x) => x.value));
  // Les plus proches de la recherche, puis ceux qui ont une couverture (tri stable)
  const mots = q.startsWith("isbn:") ? [] : simple(q).split(" ").filter(Boolean);
  livres.sort((a, b) => ecart(a, mots) - ecart(b, mots) || Boolean(b.couverture) - Boolean(a.couverture));
  return { livres: livres.slice(0, 12), pannes };
}

// `q` : titre et/ou auteur ; ou `isbn`. Renvoie { livres } ou { erreur }.
export async function rechercher({ q, isbn }) {
  const numero = String(isbn ?? "").replace(/[^\dX]/gi, "");
  if (isbn && !/^(97[89]\d{10}|\d{9}[\dX])$/i.test(numero)) {
    return { erreur: "Ce code-barres n’est pas celui d’un livre (il doit commencer par 978 ou 979)." };
  }
  const texte = String(q ?? "").trim().slice(0, 150);
  if (!numero && texte.length < 2) return { erreur: "Tape le titre du livre." };

  const { livres, pannes } = await interroger(numero ? `isbn:${numero}` : texte);
  if (!livres.length) {
    return { erreur: `Aucun livre trouvé${pannes.length ? ` (${pannes.join(" ; ")})` : ""}. Précise l’auteur, ou remplis les champs à la main.` };
  }
  if (!numero) return { livres };
  // Même code-barres, donc même livre : on complète le premier avec les autres
  const livre = { ...livres[0], isbn: numero };
  for (const l of livres) for (const c of ["auteurs", "annee", "editeur", "couverture"]) livre[c] ||= l[c];
  return { livres: [livre] };
}
