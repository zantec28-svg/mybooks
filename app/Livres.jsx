"use client";

import { useEffect, useRef, useState } from "react";
import { enregistrerLivre, gererEtagere, retirerLivre, verifierCode } from "./actions";
import { pileALire, sousLaPile, surLaPile } from "@/lib/bibliotheque";
import { Bibelots, BougiesFlottantes, Degrades, Fenetre as FenetreGothique, TableDeLecture, TableRonde } from "./Decor";
import { charger, lireCodeBarres } from "./photo";

// Code d'accès gardé dans ce navigateur (comme les vinyles). Le stockage peut
// être indisponible (navigation privée) : on fait alors sans.
const CLE = "livres-code";
const stockage = {
  lire: () => { try { return localStorage.getItem(CLE) || ""; } catch { return ""; } },
  ecrire: (v) => { try { localStorage.setItem(CLE, v); } catch {} },
  effacer: () => { try { localStorage.removeItem(CLE); } catch {} },
};

const VIDE = { titre: "", auteurs: "", annee: "", editeur: "", isbn: "", couverture: "", formats: ["livre"], etagere: "", lu: false, souhait: false, pal: 0, notes: "" };
const FORMATS = [["livre", "Livre"], ["ebook", "Ebook"]];
const nomFormats = (l) => FORMATS.filter(([f]) => l.formats.includes(f)).map(([, n]) => n).join(" + ");
const sansAccent = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const hasard = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

// Couverture trouvée en ligne ; sinon une reliure unie avec le titre et l'auteur.
function Couverture({ livre }) {
  const [erreur, setErreur] = useState(false);
  if (livre.couverture && !erreur) {
    return <img className="couv" src={livre.couverture} alt="" loading="lazy" draggable={false} onError={() => setErreur(true)} />;
  }
  return (
    <span className={`couv reliure r${hasard(livre.titre) % 5}`} aria-hidden="true">
      <b>{livre.titre || "Titre"}</b>
      <span>{livre.auteurs}</span>
    </span>
  );
}

const Coche = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);

// Fenêtre (fiche ou formulaire). Échap et clic à côté la ferment.
function Fenetre({ titre, className, onFermer, children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal(); // place le curseur sur le premier bouton (×)…
    ref.current.querySelector("[data-curseur]")?.focus(); // …alors qu'on veut taper tout de suite
  }, []);
  return (
    <dialog ref={ref} className={className} aria-label={titre} onClose={onFermer} onMouseDown={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="fenetre">
        <button type="button" className="fermer" aria-label="Fermer" onClick={() => ref.current.close()}>×</button>
        {children}
      </div>
    </dialog>
  );
}

// `bas` : place à donner au livre s'il entre dans la pile à lire (tout en dessous).
function ChoixFormatsEtLu({ livre, bas, onChange, disabled }) {
  const basculer = (f) => onChange({ formats: livre.formats.includes(f) ? livre.formats.filter((x) => x !== f) : [...livre.formats, f] });
  return (
    <fieldset className="choix" disabled={disabled}>
      <legend>Je le possède en</legend>
      {FORMATS.map(([f, nom]) => (
        <label key={f}><input type="checkbox" checked={livre.formats.includes(f)} onChange={() => basculer(f)} />{nom}</label>
      ))}
      <label className="choix-lu"><input type="checkbox" checked={livre.lu} onChange={() => onChange({ lu: !livre.lu, pal: 0 })} />Je l’ai lu</label>
      {!livre.lu && <label><input type="checkbox" checked={Boolean(livre.pal)} onChange={() => onChange({ pal: livre.pal ? 0 : bas })} />Dans ma pile à lire</label>}
    </fieldset>
  );
}

// Choix de l'étagère. Avec `nouvelle`, on peut en créer une depuis la liste.
const NOUVELLE = "+";
function ChoixEtagere({ valeur, etageres, disabled, onChange, nouvelle }) {
  const connue = valeur === NOUVELLE || etageres.some((e) => e.id === valeur);
  return (
    <label className="choix-etagere">Étagère
      <select value={connue ? valeur : ""} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">À ranger</option>
        {etageres.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}
        {nouvelle && <option value={NOUVELLE}>+ Nouvelle étagère…</option>}
      </select>
    </label>
  );
}

function Fiche({ livre, bas, etageres, canEdit, onEnregistrer, onModifier, onRetirer }) {
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  async function lancer(fn) {
    setEnCours(true);
    setErreur("");
    const r = await fn().catch(() => ({ erreur: "Le site ne répond pas, réessaie." }));
    setEnCours(false);
    if (r?.erreur) setErreur(r.erreur);
  }
  return (
    <div className="fiche">
      <Couverture livre={livre} />
      <div>
        <h2>{livre.titre}</h2>
        {livre.auteurs && <p className="auteurs">{livre.auteurs}</p>}
        <p className="detail">{[livre.annee, livre.editeur].filter(Boolean).join(" · ")}</p>
        {livre.notes && <p>{livre.notes}</p>}
        {canEdit ? (
          <>
            {livre.souhait ? (
              <fieldset className="choix" disabled={enCours}>
                <legend>Dans ma wishlist. Ça y est, je l’ai en</legend>
                {FORMATS.map(([f, nom]) => (
                  <button key={f} type="button" className="btn" onClick={() => lancer(() => onEnregistrer({ ...livre, souhait: false, formats: [f] }))}>{nom}</button>
                ))}
              </fieldset>
            ) : <ChoixFormatsEtLu livre={livre} bas={bas} disabled={enCours} onChange={(c) => lancer(() => onEnregistrer({ ...livre, ...c }))} />}
            {livre.formats.includes("livre") && (
              <ChoixEtagere valeur={livre.etagere} etageres={etageres} disabled={enCours} onChange={(etagere) => lancer(() => onEnregistrer({ ...livre, etagere }))} />
            )}
            <div className="actions">
              <button type="button" className="btn" disabled={enCours} onClick={onModifier}>Modifier la fiche</button>
              <button type="button" className="btn danger" disabled={enCours} onClick={() => lancer(onRetirer)}>Retirer</button>
            </div>
          </>
        ) : (
          <p className="detail">{livre.souhait ? "Dans ma wishlist" : `${nomFormats(livre)} · ${livre.lu ? "Lu" : livre.pal ? "Dans ma pile à lire" : "Pas encore lu"}`}</p>
        )}
        <p className={erreur ? "msg erreur" : "msg"} role="status">{erreur || (enCours ? "Enregistrement…" : "")}</p>
      </div>
    </div>
  );
}

// `cible` : null pour un nouveau livre, sinon le livre à modifier.
function Formulaire({ cible, etagere = "", souhait = false, bas, code, data, etageres, onEnregistrer }) {
  const [livre, setLivre] = useState(cible || { ...VIDE, etagere, souhait });
  const [nomEtagere, setNomEtagere] = useState("");
  const [q, setQ] = useState("");
  const [resultats, setResultats] = useState([]);
  const [etat, setEtat] = useState({ msg: "" }); // { msg, erreur, occupe }
  const [enCours, setEnCours] = useState(false);
  const [saisie, setSaisie] = useState(Boolean(cible)); // champs visibles
  const requete = useRef(null);
  const champTitre = useRef(null);
  const champScan = useRef(null);
  const champPhoto = useRef(null);

  // Interroge le serveur ; une nouvelle recherche annule la précédente (renvoie alors null).
  async function interroger(corps) {
    requete.current?.abort();
    const controle = new AbortController();
    requete.current = controle;
    try {
      const r = await fetch("/recherche", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, ...corps }), signal: controle.signal });
      const reponse = await r.json();
      return controle.signal.aborted ? null : reponse;
    } catch {
      return controle.signal.aborted ? null : { erreur: "Recherche impossible, réessaie." };
    }
  }

  // Recherche automatique, dès qu'on arrête de taper.
  useEffect(() => {
    const texte = q.trim();
    if (texte.length < 3) { setResultats([]); setEtat({ msg: "" }); return; }
    const attente = setTimeout(async () => {
      setEtat({ msg: "Recherche…", occupe: true });
      const r = await interroger({ q: texte });
      if (!r) return;
      setResultats(r.livres || []);
      setEtat(r.erreur ? { msg: r.erreur, erreur: true } : { msg: "Choisis ton livre :" });
    }, 500);
    return () => { clearTimeout(attente); requete.current?.abort(); };
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  function remplir(l) {
    const cle = (x) => sansAccent(`${x.titre}|${x.auteurs}`);
    const deja = !cible && data.find((x) => (l.isbn && x.isbn === l.isbn) || cle(x) === cle(l));
    setLivre((x) => ({ ...x, ...l, couverture: l.couverture || x.couverture }));
    setSaisie(true);
    setQ("");
    setResultats([]);
    // Après l'effet déclenché par setQ(""), qui efface le message
    setTimeout(() => setEtat({ msg: deja ? `Attention : ce livre est déjà dans ta ${deja.souhait ? "wishlist" : "bibliothèque"}.` : "", erreur: Boolean(deja) }));
  }

  async function scanner(e) {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (!fichier) return;
    setEtat({ msg: "Lecture du code-barres…", occupe: true });
    try {
      const isbn = await lireCodeBarres(fichier);
      if (!isbn) return setEtat({ msg: "Code-barres illisible : photographie-le bien à plat, de près, ou tape le titre.", erreur: true });
      setEtat({ msg: `ISBN ${isbn} : recherche du livre…`, occupe: true });
      const r = await interroger({ isbn });
      if (!r) return;
      if (r.erreur) return setEtat({ msg: r.erreur, erreur: true });
      remplir(r.livres[0]);
    } catch (err) {
      setEtat({ msg: err.message || "Lecture impossible.", erreur: true });
    }
  }

  async function maPhoto(e) {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (!fichier) return;
    try {
      const c = await charger(fichier, 320);
      setLivre((x) => ({ ...x, couverture: c.toDataURL("image/jpeg", 0.7) }));
    } catch (err) {
      setEtat({ msg: err.message, erreur: true });
    }
  }

  async function envoyer(e) {
    e.preventDefault();
    setEnCours(true);
    const r = await onEnregistrer(livre, nomEtagere).catch(() => ({ erreur: "Le site ne répond pas, réessaie." }));
    setEnCours(false);
    if (r.erreur) return setEtat({ msg: r.erreur, erreur: true });
    if (cible) return;
    // Prêt pour le livre suivant, en gardant le même format et la même étagère
    setLivre({ ...VIDE, souhait: livre.souhait, formats: livre.formats, etagere: r.livre.etagere });
    setNomEtagere("");
    setSaisie(false);
    setEtat({ msg: `« ${livre.titre} » est ${livre.souhait ? "dans ta wishlist" : livre.formats.includes("livre") ? "sur l’étagère" : "dans la liseuse"}. Un autre ?` });
    champTitre.current?.focus();
  }

  const maj = (champ) => (e) => setLivre({ ...livre, [champ]: e.target.value });

  return (
    <div className="ajout">
      <h2>{cible ? "Modifier la fiche" : "Ajouter un livre"}</h2>
      <div className="recherche">
        <input ref={champTitre} type="search" data-curseur={cible ? undefined : ""} autoComplete="off" aria-label="Titre du livre à rechercher"
          placeholder={cible ? "Rechercher une autre édition…" : "Tape le titre du livre…"} value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn" onClick={() => champScan.current.click()} disabled={etat.occupe || enCours}>Scanner l’ISBN</button>
        <input ref={champScan} type="file" accept="image/*" capture="environment" hidden onChange={scanner} />
      </div>
      <p className={etat.erreur ? "msg erreur" : "msg"} role="status">{etat.msg}</p>

      {resultats.length > 0 && (
        <ul className="resultats">
          {resultats.map((l, i) => (
            <li key={`${l.titre}${l.auteurs}${i}`}>
              <button type="button" onClick={() => remplir(l)}>
                <Couverture key={l.couverture} livre={l} />
                <span><b>{l.titre}</b>{l.auteurs}<small>{[l.annee, l.editeur].filter(Boolean).join(" · ")}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!saisie && (
        <button type="button" className="lien" onClick={() => { setLivre({ ...livre, titre: q.trim() }); setSaisie(true); }}>
          Remplir à la main
        </button>
      )}

      {saisie && (
        <form onSubmit={envoyer}>
          <div className="corps">
            <div className="photo">
              <Couverture key={livre.couverture} livre={livre} />
              <button type="button" className="lien" onClick={() => champPhoto.current.click()}>Prendre en photo</button>
              <input ref={champPhoto} type="file" accept="image/*" hidden onChange={maPhoto} />
            </div>
            <div className="champs">
              <label className="large">Titre<input required value={livre.titre} onChange={maj("titre")} /></label>
              <label className="large">Auteur(s)<input value={livre.auteurs} onChange={maj("auteurs")} /></label>
              <label>Année de parution<input inputMode="numeric" pattern="\d{4}" maxLength={4} title="Quatre chiffres" value={livre.annee} onChange={maj("annee")} /></label>
              <label>Éditeur<input value={livre.editeur} onChange={maj("editeur")} /></label>
              <label className="large">Notes<input value={livre.notes} onChange={maj("notes")} /></label>
            </div>
          </div>
          <div className="segments possession" role="group" aria-label="Où va ce livre ?">
            <button type="button" aria-pressed={!livre.souhait} disabled={enCours} onClick={() => setLivre({ ...livre, souhait: false, formats: livre.formats.length ? livre.formats : ["livre"] })}>Je l’ai</button>
            <button type="button" aria-pressed={livre.souhait} disabled={enCours} onClick={() => setLivre({ ...livre, souhait: true })}>Je le voudrais</button>
          </div>
          {!livre.souhait && <ChoixFormatsEtLu livre={livre} bas={bas} disabled={enCours} onChange={(c) => setLivre({ ...livre, ...c })} />}
          {!livre.souhait && livre.formats.includes("livre") && (
            <div className="rangement">
              <ChoixEtagere nouvelle valeur={livre.etagere} etageres={etageres} disabled={enCours} onChange={(x) => setLivre({ ...livre, etagere: x })} />
              {livre.etagere === NOUVELLE && (
                <label className="choix-etagere">Nom de la nouvelle étagère
                  <input required maxLength={60} placeholder="Une collection, un genre…" value={nomEtagere} onChange={(e) => setNomEtagere(e.target.value)} />
                </label>
              )}
            </div>
          )}
          <div className="actions">
            <button type="submit" className="btn primary" disabled={enCours || (!livre.souhait && !livre.formats.length)}>
              {enCours ? "Enregistrement…" : cible ? "Enregistrer" : livre.souhait ? "Ajouter à ma wishlist" : livre.formats.includes("livre") ? "Ranger sur l’étagère" : "Mettre dans la liseuse"}
            </button>
            {!livre.souhait && !livre.formats.length && <span className="msg erreur">Coche au moins un format.</span>}
          </div>
        </form>
      )}
    </div>
  );
}

// Créer (cible null) ou gérer une étagère.
function GestionEtagere({ cible, rang, total, nbLivres, onAction }) {
  const [nom, setNom] = useState(cible?.nom || "");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  async function agir(op) {
    setEnCours(true);
    setErreur("");
    const r = await onAction(op, cible?.id, nom).catch(() => ({ erreur: "Le site ne répond pas, réessaie." }));
    setEnCours(false);
    if (r?.erreur) setErreur(r.erreur);
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); agir(cible ? "renommer" : "creer"); }}>
      <h2>{cible ? "Gérer l’étagère" : "Nouvelle étagère"}</h2>
      <label className="choix-etagere">Nom
        <input data-curseur="" required maxLength={60} placeholder="Une collection, un auteur, un genre…" value={nom} onChange={(e) => setNom(e.target.value)} />
      </label>
      <div className="actions">
        <button type="submit" className="btn primary" disabled={enCours}>{cible ? "Renommer" : "Créer l’étagère"}</button>
        {cible && (
          <>
            <button type="button" className="btn" disabled={enCours || rang === 0} onClick={() => agir("monter")}>Avancer</button>
            <button type="button" className="btn" disabled={enCours || rang === total - 1} onClick={() => agir("descendre")}>Reculer</button>
            <button type="button" className="btn danger" disabled={enCours}
              onClick={() => confirm(`Supprimer l’étagère « ${cible.nom} » ?${nbLivres ? " Ses livres sont gardés et passent dans « À ranger »." : ""}`) && agir("supprimer")}>Supprimer</button>
          </>
        )}
      </div>
      <p className={erreur ? "msg erreur" : "msg"} role="status">{erreur || (enCours ? "Enregistrement…" : "")}</p>
    </form>
  );
}

const nomAuteur = (l) => l.auteurs.split(",")[0].trim().split(/\s+/).pop();
const TRIS = {
  parution: ["Ordre de parution", (a, b) => (a.annee || "9999").localeCompare(b.annee || "9999")],
  ajout: ["Derniers ajouts", (a, b) => (b.ajoute || "").localeCompare(a.ajoute || "")],
  auteur: ["Auteur A → Z", (a, b) => nomAuteur(a).localeCompare(nomAuteur(b), "fr") || (a.annee || "").localeCompare(b.annee || "")],
  titre: ["Titre A → Z", (a, b) => a.titre.localeCompare(b.titre, "fr", { numeric: true })],
};
const LECTURE = { tous: ["Tous", () => true], lu: ["Lus", (l) => l.lu], alire: ["À lire", (l) => !l.lu] };
const contient = (l, q) => sansAccent([l.titre, l.auteurs, l.editeur, l.annee, l.notes].join(" ")).includes(sansAccent(q.trim()));
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

function FiltreLecture({ valeur, onChange }) {
  return (
    <div className="segments" role="group" aria-label="Filtrer par lecture">
      {Object.entries(LECTURE).map(([k, [nom]]) => (
        <button key={k} type="button" aria-pressed={valeur === k} onClick={() => onChange(k)}>{nom}</button>
      ))}
    </div>
  );
}

function Vignettes({ livres, onOuvrir }) {
  return (
    <ul className="vignettes">
      {livres.map((l) => (
        <li key={l.id}>
          <button type="button" onClick={() => onOuvrir(l)}>
            <Couverture key={l.couverture} livre={l} />
            {l.lu && <span className="lu"><Coche /><span className="cache">Lu</span></span>}
            <b>{l.titre}</b>
            <small>{l.auteurs}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Wishlist({ souhaits, canEdit, onOuvrir, onAjouter }) {
  return (
    <>
      <h2>Ma wishlist</h2>
      {canEdit && <button type="button" className="btn primary" onClick={onAjouter}>Ajouter une envie</button>}
      {souhaits.length ? <Vignettes livres={souhaits} onOuvrir={onOuvrir} /> : <p className="msg">Aucune envie notée pour l’instant.</p>}
    </>
  );
}

// La pile à lire, dans l'ordre : le premier est le prochain livre à ouvrir.
function PileALire({ pile, candidats, canEdit, onChange, onOuvrir }) {
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  async function changer(livre, c) {
    setEnCours(true);
    setErreur("");
    const r = await onChange({ ...livre, ...c }).catch(() => ({ erreur: "Le site ne répond pas, réessaie." }));
    setEnCours(false);
    if (r.erreur) setErreur(r.erreur);
  }
  return (
    <>
      <h2>Ma pile à lire</h2>
      {canEdit && candidats.length > 0 && (
        <label className="choix-etagere">Ajouter un livre à la pile
          <select value="" disabled={enCours} onChange={(e) => changer(candidats.find((l) => l.id === e.target.value), { pal: sousLaPile(pile) })}>
            <option value="" disabled>Choisir dans ma bibliothèque…</option>
            {candidats.map((l) => <option key={l.id} value={l.id}>{l.titre}{l.auteurs && ` – ${l.auteurs}`}</option>)}
          </select>
        </label>
      )}
      <ol className="liste-pal">
        {pile.map((l, i) => (
          <li key={l.id}>
            <button type="button" className="titre-pal" onClick={() => onOuvrir(l)}>
              <Couverture key={l.couverture} livre={l} />
              <span>{i === 0 && <small>Prochaine lecture</small>}<b>{l.titre}</b>{l.auteurs}</span>
            </button>
            {canEdit && (
              <span className="actions">
                {i > 0 && <button type="button" className="btn" disabled={enCours} onClick={() => changer(l, { pal: surLaPile(pile) })}>En premier</button>}
                <button type="button" className="btn" disabled={enCours} onClick={() => changer(l, { lu: true, pal: 0 })}>Je l’ai lu</button>
                <button type="button" className="btn" disabled={enCours} onClick={() => changer(l, { pal: 0 })}>Enlever</button>
              </span>
            )}
          </li>
        ))}
      </ol>
      {!pile.length && <p className="msg">La pile est vide.{canEdit && !candidats.length ? " Ajoute d’abord des livres pas encore lus à ta bibliothèque." : ""}</p>}
      <p className={erreur ? "msg erreur" : "msg"} role="status">{erreur || (enCours ? "Enregistrement…" : "")}</p>
    </>
  );
}

// Contenu de la liseuse : la liste de tous les ebooks.
function ListeEbooks({ ebooks, recherche, onOuvrir }) {
  const [q, setQ] = useState(recherche);
  const [lecture, setLecture] = useState("tous");
  const liste = ebooks.filter((l) => LECTURE[lecture][1](l) && contient(l, q)).sort(TRIS.titre[1]);
  return (
    <>
      <h2>Mes ebooks</h2>
      {ebooks.length > 0 && (
        <div className="liseuse-outils">
          <input type="search" placeholder="Rechercher…" aria-label="Rechercher un ebook" value={q} onChange={(e) => setQ(e.target.value)} />
          <FiltreLecture valeur={lecture} onChange={setLecture} />
        </div>
      )}
      <Vignettes livres={liste} onOuvrir={onOuvrir} />
      {!liste.length && <p className="msg">{ebooks.length ? "Aucun ebook ne correspond." : "La liseuse est vide pour l’instant."}</p>}
    </>
  );
}

function Etagere({ etagere, ordre, livres, canEdit, depot, onOuvrir, onAjouter, onGerer }) {
  const [survol, setSurvol] = useState(false);
  const depots = canEdit && {
    onDragOver: (e) => { e.preventDefault(); setSurvol(true); },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSurvol(false); },
    onDrop: (e) => { e.preventDefault(); setSurvol(false); depot(e.dataTransfer.getData("text/plain")); },
  };
  return (
    <section className={survol ? "etagere survol" : "etagere"} style={{ order: ordre }} aria-label={`Étagère ${etagere.nom}`} {...depots}>
      <div className="fronton">
        <h2>{etagere.nom}</h2>
        {canEdit && onGerer && <button type="button" className="gerer" aria-label={`Gérer l’étagère ${etagere.nom}`} title="Renommer, déplacer, supprimer" onClick={onGerer}>✎</button>}
      </div>
      <ul className="rangees">
        {livres.map((l) => (
          <li key={l.id} draggable={canEdit} onDragStart={(e) => e.dataTransfer.setData("text/plain", l.id)}>
            <button type="button" className="tome" title={`${l.titre}${l.auteurs ? ` – ${l.auteurs}` : ""}`}
              aria-label={[l.titre, l.auteurs, l.annee, nomFormats(l), l.lu ? "lu" : "pas encore lu"].filter(Boolean).join(", ")}
              style={{ "--ecart": `${hasard(l.id) % 16}px` }} onClick={() => onOuvrir(l)}>
              <Couverture key={l.couverture} livre={l} />
              {l.lu && <span className="lu"><Coche /></span>}
              {l.formats.includes("ebook") && <span className="aussi">+ ebook</span>}
            </button>
          </li>
        ))}
        {canEdit && <li><button type="button" className="place" aria-label={`Ajouter un livre sur l’étagère ${etagere.nom}`} onClick={onAjouter}><span>+</span>Ajouter ici</button></li>}
        <li className="reste" aria-hidden="true"><Bibelots graine={hasard(etagere.id)} /></li>
      </ul>
    </section>
  );
}

const A_RANGER = { id: "", nom: "À ranger" };

export default function Livres({ data: initial, etageres: etageresInitiales }) {
  const [data, setData] = useState(initial);
  const [etageres, setEtageres] = useState(etageresInitiales);
  // null, ou { mode: "fiche" | "modif" | "nouveau" | "liseuse" | "pal" | "wishlist" | "etagere", id, etagere, souhait, retour }
  const [ouvert, setOuvert] = useState(null);
  const [lecture, setLecture] = useState("tous");
  const [tri, setTri] = useState("parution");
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [code, setCode] = useState("");
  const [canEdit, setCanEdit] = useState(false);
  const [saisie, setSaisie] = useState(null); // null = champ du code fermé
  const [verif, setVerif] = useState(false);

  // Code déjà saisi sur cet appareil : on vérifie qu'il est toujours bon.
  useEffect(() => {
    const c = stockage.lire();
    if (!c) return;
    verifierCode(c).then((r) => {
      if (r.ok) { setCode(c); setCanEdit(true); } else stockage.effacer();
    }).catch(() => {});
  }, []);

  async function deverrouiller(e) {
    e.preventDefault();
    setVerif(true);
    const r = await verifierCode(saisie).catch(() => ({ erreur: "Le site ne répond pas, réessaie." }));
    setVerif(false);
    if (!r.ok) return setMsg(r.erreur);
    stockage.ecrire(saisie);
    setCode(saisie); setCanEdit(true); setSaisie(null); setMsg("");
  }

  function verrouiller() {
    stockage.effacer();
    setCode(""); setCanEdit(false); setMsg("");
  }

  const enregistre = () => setMsg("Enregistré. Les visiteurs verront le changement dans une minute environ.");

  async function changerEtageres(op, id, nom) {
    const r = await gererEtagere(op, id, nom, code);
    if (r.ok) { setEtageres(r.etageres); enregistre(); }
    return r;
  }

  // `nomEtagere` : nom de l'étagère à créer quand le livre demande « Nouvelle étagère ».
  async function enregistrer(livre, nomEtagere) {
    if (livre.etagere === NOUVELLE && !livre.formats.includes("livre")) livre = { ...livre, etagere: "" };
    if (livre.etagere === NOUVELLE) {
      const e = await changerEtageres("creer", "", nomEtagere);
      if (e.erreur) return e;
      livre = { ...livre, etagere: e.id };
    }
    const r = await enregistrerLivre(livre, code);
    if (r.ok) {
      setData(r.data);
      enregistre();
      setOuvert((o) => (o?.mode === "modif" ? { ...o, mode: "fiche" } : o));
    }
    return { ...r, livre };
  }

  async function deplacer(id, etagere) {
    const livre = data.find((l) => l.id === id);
    if (!livre || (livre.etagere || "") === etagere) return;
    const avant = data;
    setData(data.map((l) => (l.id === id ? { ...l, etagere } : l))); // tout de suite à l'écran
    setMsg("Enregistrement…");
    const r = await enregistrer({ ...livre, etagere }).catch(() => ({ erreur: "Le site ne répond pas, réessaie." }));
    if (r.erreur) { setData(avant); setMsg(r.erreur); }
  }

  // Livre glissé sur la table de lecture
  async function empiler(id) {
    const livre = data.find((l) => l.id === id);
    if (!livre) return;
    if (livre.pal) return setMsg(`« ${livre.titre} » est déjà dans la pile.`);
    if (livre.lu) return setMsg(`« ${livre.titre} » est déjà lu.`);
    setMsg("Enregistrement…");
    const r = await enregistrer({ ...livre, pal: bas }).catch(() => ({ erreur: "Le site ne répond pas, réessaie." }));
    if (r.erreur) setMsg(r.erreur);
  }

  async function retirer(livre) {
    if (!confirm(`Retirer « ${livre.titre} » de ta ${livre.souhait ? "wishlist" : "bibliothèque"} ?`)) return {};
    const r = await retirerLivre(livre.id, code);
    if (r.ok) {
      setOuvert(null);
      setData(r.data);
      setMsg(`« ${livre.titre} » retiré.`);
    }
    return r;
  }

  const filtre = Boolean(q.trim()) || lecture !== "tous";
  const possedes = data.filter((l) => !l.souhait);
  const souhaits = data.filter((l) => l.souhait && contient(l, q)).sort(TRIS.ajout[1]);
  const pile = pileALire(data);
  const bas = sousLaPile(data);
  const visibles = possedes.filter((l) => LECTURE[lecture][1](l) && contient(l, q)).sort(TRIS[tri][1]);
  const papier = visibles.filter((l) => l.formats.includes("livre"));
  const ebooks = data.filter((l) => l.formats.includes("ebook"));
  const ebooksTrouves = visibles.filter((l) => l.formats.includes("ebook")).length;
  const miniatures = [...ebooks].sort(TRIS.ajout[1]).slice(0, 9); // les derniers, sur l'écran de la table

  const connues = new Set(etageres.map((e) => e.id));
  const rayons = [...etageres, A_RANGER]
    .map((e, ordre) => ({ e, ordre, livres: papier.filter((l) => (connues.has(l.etagere) ? l.etagere : "") === e.id) }))
    .filter(({ e, livres }) => livres.length || (!filtre && (e.id || !etageres.length)));
  // Répartition dans les deux meubles : toujours le moins rempli (environ 4 livres par rangée)
  const meubles = [{ haut: 0, rayons: [] }, { haut: 0, rayons: [] }];
  for (const r of rayons) {
    const m = meubles[meubles[1].haut < meubles[0].haut ? 1 : 0];
    m.rayons.push(r);
    m.haut += Math.max(1, Math.ceil((r.livres.length + (canEdit ? 1 : 0)) / 4)) + 0.3;
  }

  const lus = possedes.filter((l) => l.lu).length;
  const livreOuvert = ouvert?.id && data.find((l) => l.id === ouvert.id);
  const etagereOuverte = ouvert?.mode === "etagere" && etageres.find((e) => e.id === ouvert.etagere);
  const fermer = () => setOuvert(null);

  const meuble = (m, cote) => (
    <div className={`meuble ${cote}`}>
      <div className="couronne" aria-hidden="true" />
      {m.rayons.map(({ e, ordre, livres }) => (
        <Etagere key={e.id} etagere={e} ordre={ordre} livres={livres} canEdit={canEdit} depot={(id) => deplacer(id, e.id)}
          onOuvrir={(l) => setOuvert({ mode: "fiche", id: l.id })}
          onAjouter={() => { setMsg(""); setOuvert({ mode: "nouveau", etagere: e.id }); }}
          onGerer={e.id ? () => setOuvert({ mode: "etagere", etagere: e.id }) : null} />
      ))}
      <div className="libre" aria-hidden="true"><Bibelots graine={cote === "gauche" ? 2 : 5} /></div>
    </div>
  );

  return (
    <div className="piece">
      <Degrades />
      <BougiesFlottantes />
      <header>
        <h1>Mes livres</h1>
        <p>{possedes.length ? `${pluriel(possedes.length, "titre")}, ${pluriel(lus, "lu")}, ${possedes.length - lus} à lire` : "Livres et ebooks"}</p>
        <div className="barre">
          <div className="outils">
            <input type="search" placeholder="Un titre, un auteur…" aria-label="Rechercher dans la bibliothèque" value={q} onChange={(e) => setQ(e.target.value)} />
            <FiltreLecture valeur={lecture} onChange={setLecture} />
            <select aria-label="Trier les livres" value={tri} onChange={(e) => setTri(e.target.value)}>
              {Object.entries(TRIS).map(([k, [nom]]) => <option key={k} value={k}>{nom}</option>)}
            </select>
          </div>
          <div className="outils">
            {canEdit ? (
              <>
                <button type="button" className="btn primary" onClick={() => { setMsg(""); setOuvert({ mode: "nouveau" }); }}>Ajouter un livre</button>
                <button type="button" className="btn" onClick={() => { setMsg(""); setOuvert({ mode: "etagere" }); }}>Nouvelle étagère</button>
                <button type="button" className="btn" onClick={verrouiller}>Verrouiller</button>
              </>
            ) : saisie === null ? (
              <button type="button" className="btn" onClick={() => { setSaisie(""); setMsg(""); }}>Modifier</button>
            ) : (
              <form className="outils" onSubmit={deverrouiller}>
                <input type="password" placeholder="Code d’accès" aria-label="Code d’accès" autoComplete="current-password"
                  value={saisie} onChange={(e) => setSaisie(e.target.value)} autoFocus required />
                <button type="submit" className="btn primary" disabled={verif}>{verif ? "Vérification…" : "Valider"}</button>
              </form>
            )}
          </div>
        </div>
        <p className="msg-global" role="status">{msg || (filtre && !visibles.length && !(q.trim() && souhaits.length) ? "Aucun livre ne correspond." : "")}</p>
      </header>

      <main className="salle">
        {meuble(meubles[0], "gauche")}
        <div className="alcove">
          <div className="mur">
            <FenetreGothique />
            <button type="button" className="parchemin" aria-label={`Ouvrir la wishlist : ${pluriel(souhaits.length, "livre")}`} onClick={() => setOuvert({ mode: "wishlist" })}>
              <b>Wishlist</b>
              {souhaits.slice(0, 4).map((l) => <span key={l.id}>{l.titre}</span>)}
              {!souhaits.length && <i>{q.trim() ? "Rien trouvé ici" : "Les livres dont j’ai envie"}</i>}
              {souhaits.length > 4 && <i>et {pluriel(souhaits.length - 4, "autre")}</i>}
            </button>
          </div>
          <div className="tables">
            <button type="button" className="table" aria-label={`Ouvrir la liseuse : ${pluriel(ebooks.length, "ebook")}`} onClick={() => setOuvert({ mode: "liseuse" })}>
              <TableRonde />
              <span className="ecran">
                {miniatures.map((l) => <Couverture key={l.id + l.couverture} livre={l} />)}
                {Array.from({ length: 9 - miniatures.length }, (_, i) => <span key={i} className="libre-mini" />)}
              </span>
              <span className="cartel">{filtre ? `${pluriel(ebooksTrouves, "ebook")} trouvé${ebooksTrouves > 1 ? "s" : ""}` : pluriel(ebooks.length, "ebook")}</span>
            </button>
            <button type="button" className="table pal" aria-label={`Ouvrir la pile à lire : ${pluriel(pile.length, "livre")}`} onClick={() => setOuvert({ mode: "pal" })}
              onDragOver={canEdit ? (e) => e.preventDefault() : undefined} onDrop={canEdit ? (e) => { e.preventDefault(); empiler(e.dataTransfer.getData("text/plain")); } : undefined}>
              <TableDeLecture />
              <span className="pile">
                {pile.length > 6 && <i>+ {pile.length - 6}</i>}
                {pile.slice(0, 6).map((l) => <span key={l.id} className={`dos r${hasard(l.titre) % 5}`} style={{ "--decale": `${hasard(l.id) % 9 - 4}%` }}>{l.titre}</span>)}
              </span>
              <span className="cartel">Pile à lire</span>
            </button>
          </div>
        </div>
        {meuble(meubles[1], "droite")}
      </main>
      <div className="sol" aria-hidden="true" />

      {ouvert?.mode === "nouveau" && (
        <Fenetre titre="Ajouter un livre" onFermer={fermer}>
          <Formulaire cible={null} etagere={ouvert.etagere} souhait={ouvert.souhait} bas={bas} code={code} data={data} etageres={etageres} onEnregistrer={enregistrer} />
        </Fenetre>
      )}
      {ouvert?.mode === "liseuse" && (
        <Fenetre titre="Mes ebooks" className="liseuse" onFermer={fermer}>
          <ListeEbooks ebooks={ebooks} recherche={q} onOuvrir={(l) => setOuvert({ mode: "fiche", id: l.id, retour: "liseuse" })} />
        </Fenetre>
      )}
      {ouvert?.mode === "wishlist" && (
        <Fenetre titre="Ma wishlist" onFermer={fermer}>
          <Wishlist souhaits={souhaits} canEdit={canEdit} onOuvrir={(l) => setOuvert({ mode: "fiche", id: l.id, retour: "wishlist" })}
            onAjouter={() => { setMsg(""); setOuvert({ mode: "nouveau", souhait: true }); }} />
        </Fenetre>
      )}
      {ouvert?.mode === "pal" && (
        <Fenetre titre="Ma pile à lire" onFermer={fermer}>
          <PileALire pile={pile} candidats={possedes.filter((l) => !l.lu && !l.pal).sort(TRIS.titre[1])} canEdit={canEdit}
            onChange={enregistrer} onOuvrir={(l) => setOuvert({ mode: "fiche", id: l.id, retour: "pal" })} />
        </Fenetre>
      )}
      {ouvert?.mode === "etagere" && (etagereOuverte || !ouvert.etagere) && (
        <Fenetre titre="Étagère" onFermer={fermer}>
          <GestionEtagere cible={etagereOuverte || null} rang={etageres.indexOf(etagereOuverte)} total={etageres.length}
            nbLivres={data.filter((l) => l.etagere === ouvert.etagere).length}
            onAction={async (...a) => { const r = await changerEtageres(...a); if (r.ok && ["creer", "renommer", "supprimer"].includes(a[0])) fermer(); return r; }} />
        </Fenetre>
      )}
      {livreOuvert && (
        <Fenetre key={livreOuvert.id} titre={livreOuvert.titre} onFermer={() => setOuvert(ouvert.retour ? { mode: ouvert.retour } : null)}>
          {ouvert.mode === "modif"
            ? <Formulaire cible={livreOuvert} bas={bas} code={code} data={data} etageres={etageres} onEnregistrer={enregistrer} />
            : <Fiche livre={livreOuvert} bas={bas} etageres={etageres} canEdit={canEdit} onEnregistrer={enregistrer}
                onModifier={() => setOuvert({ ...ouvert, mode: "modif" })} onRetirer={() => retirer(livreOuvert)} />}
        </Fenetre>
      )}
    </div>
  );
}
