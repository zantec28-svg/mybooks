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

// Applique une saisie à un livre existant. S'il change d'étagère, il perd la place qu'il avait
// sur l'ancienne et se met au bout de la nouvelle.
export function mettreAJour(ancien, livre) {
  const { place, ...reste } = ancien;
  return { ...reste, ...(place && (ancien.etagere || "") === livre.etagere ? { place } : {}), ...livre };
}

// Range les livres d'une étagère dans l'ordre de `ids`. `deplace` ({ id, etagere }, facultatif) :
// celui qui arrive d'une autre étagère. Renvoie une nouvelle liste.
export function rangerLivres(livres, ids, deplace) {
  if (!Array.isArray(ids)) throw new Error("Ordre illisible.");
  const places = new Map(ids.map((id, i) => [id, i + 1]));
  return livres.map((l) => {
    if (!places.has(l.id)) return l;
    return { ...l, place: places.get(l.id), ...(deplace?.id === l.id ? { etagere: texte(deplace.etagere, 40) } : {}) };
  });
}

// Pile à lire : le plus petit `pal` est au sommet, 0 (ou absent) = pas dans la pile.
export const pileALire = (livres) => livres.filter((l) => l.pal).sort((a, b) => a.pal - b.pal);
export const sousLaPile = (livres) => Math.max(0, ...livres.map((l) => l.pal || 0)) + 1;
export const surLaPile = (livres) => {
  const n = (pileALire(livres)[0]?.pal ?? 1) - 1;
  return n === 0 ? -1 : n; // 0 voudrait dire « hors de la pile »
};

// Étagères nommées, dans l'ordre. `op` : creer, renommer, supprimer, monter ou descendre.
// Renvoie { id, etageres } sans toucher à la liste reçue.
export function appliquerEtagere(liste, op, id, nom) {
  const etageres = [...liste];
  nom = texte(nom, 60);
  if (op === "creer" || op === "renommer") {
    if (!nom) throw new Error("Donne un nom à l’étagère.");
    const meme = etageres.find((e) => e.id !== id && e.nom.toLowerCase() === nom.toLowerCase());
    if (meme) throw new Error(`L’étagère « ${meme.nom} » existe déjà.`);
  }
  if (op === "creer") {
    id = crypto.randomUUID();
    etageres.push({ id, nom });
    return { id, etageres };
  }
  const i = etageres.findIndex((e) => e.id === id);
  if (i < 0) throw new Error("Cette étagère n’existe plus : recharge la page.");
  if (op === "renommer") etageres[i] = { id, nom };
  else {
    const [e] = etageres.splice(i, 1);
    if (op === "monter") etageres.splice(Math.max(0, i - 1), 0, e);
    if (op === "descendre") etageres.splice(i + 1, 0, e);
  }
  return { id, etageres };
}
