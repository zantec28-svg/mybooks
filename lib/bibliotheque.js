// Règles de la bibliothèque, sans rien de propre au serveur ni au navigateur.
const texte = (v, max = 200) => String(v ?? "").trim().slice(0, max);

// Contrôle une saisie avant de l'enregistrer. Lève une erreur lisible si elle est incomplète.
export function nettoyerLivre(saisie) {
  const couverture = texte(saisie?.couverture, 60_000);
  const souhait = saisie?.souhait === true;
  const lu = !souhait && saisie?.lu === true;
  const livre = {
    titre: texte(saisie?.titre),
    auteurs: texte(saisie?.auteurs),
    annee: texte(saisie?.annee, 4).replace(/\D/g, ""),
    editeur: texte(saisie?.editeur, 120),
    isbn: texte(saisie?.isbn, 13).replace(/[^\dX]/gi, ""),
    // Google Books, Open Library, ou petite vignette d'une photo
    couverture: /^(https:\/\/books\.google\.[a-z.]+\/|https:\/\/covers\.openlibrary\.org\/|data:image\/jpeg;base64,)/.test(couverture) ? couverture : "",
    // Un souhait n'est pas possédé : ni format, ni étagère, ni place dans la pile
    formats: souhait ? [] : ["livre", "ebook"].filter((f) => Array.isArray(saisie?.formats) && saisie.formats.includes(f)),
    etagere: souhait ? "" : texte(saisie?.etagere, 40),
    lu,
    souhait,
    pal: !souhait && !lu && Number.isFinite(saisie?.pal) ? saisie.pal : 0,
    notes: texte(saisie?.notes, 500),
  };
  if (!livre.titre) throw new Error("Le titre est obligatoire.");
  if (!souhait && !livre.formats.length) throw new Error("Coche au moins un format : livre ou ebook.");
  return livre;
}

// Pile à lire : le plus petit `pal` est au sommet, 0 (ou absent) = pas dans la pile.
export const pileALire = (livres) => livres.filter((l) => l.pal).sort((a, b) => a.pal - b.pal);
export const sousLaPile = (livres) => Math.max(0, ...livres.map((l) => l.pal || 0)) + 1;
export const surLaPile = (livres) => {
  const n = (pileALire(livres)[0]?.pal ?? 1) - 1;
  return n === 0 ? -1 : n; // 0 voudrait dire « hors de la pile »
};
