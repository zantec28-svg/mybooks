// Reconnaissance gratuite des livres, par titre/auteur ou par ISBN :
//  - Google Books : la meilleure base pour les éditions françaises. Sans clé, le quota
//    est partagé par tout Internet et souvent épuisé : GOOGLE_BOOKS_KEY (gratuite) conseillée.
//  - Open Library : sans clé ; fournit l'année de première parution.
// Tourne sur le serveur (route /recherche) ou dans le navigateur (version partagée).
// Les deux sont interrogées en même temps, puis les doublons sont fusionnés.

async function json(nom, url) {
  const r = await fetch(url, {
    headers: typeof window === "undefined" ? { "User-Agent": "mes-livres/1.0 (application personnelle)" } : {},
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  }).catch(() => { throw new Error(`${nom} est injoignable`); });
  if (r.status === 429) throw new Error(`${nom} : quota épuisé`);
  if (!r.ok) throw new Error(`${nom} ne répond pas (${r.status})`);
  return r.json();
}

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

async function interroger(q) {
  const r = await Promise.allSettled([google(q), openLibrary(q)]);
  const pannes = r.filter((x) => x.status === "rejected").map((x) => x.reason.message);
  const livres = fusionner(r.filter((x) => x.status === "fulfilled").map((x) => x.value));
  // Ceux qui ont une couverture d'abord (tri stable : la pertinence est conservée)
  livres.sort((a, b) => Boolean(b.couverture) - Boolean(a.couverture));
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
  return { livres: numero ? [{ ...livres[0], isbn: numero }] : livres };
}
