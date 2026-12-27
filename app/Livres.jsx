"use client";

import { useEffect, useRef, useState } from "react";
import { enregistrerLivre, retirerLivre, verifierCode } from "./actions";
import { charger, lireCodeBarres } from "./photo";

// Code d'accès gardé dans ce navigateur (comme les vinyles). Le stockage peut
// être indisponible (navigation privée) : on fait alors sans.
const CLE = "livres-code";
const stockage = {
  lire: () => { try { return localStorage.getItem(CLE) || ""; } catch { return ""; } },
  ecrire: (v) => { try { localStorage.setItem(CLE, v); } catch {} },
  effacer: () => { try { localStorage.removeItem(CLE); } catch {} },
};

const VIDE = { titre: "", auteurs: "", annee: "", editeur: "", isbn: "", couverture: "", formats: ["livre"], lu: false, notes: "" };
const FORMATS = [["livre", "Livre"], ["ebook", "Ebook"]];
const nomFormats = (l) => FORMATS.filter(([f]) => l.formats.includes(f)).map(([, n]) => n).join(" + ");
const sansAccent = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const hasard = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

// Couverture trouvée en ligne ; sinon une reliure unie avec le titre et l'auteur.
function Couverture({ livre }) {
  const [erreur, setErreur] = useState(false);
  if (livre.couverture && !erreur) {
    return <img className="couv" src={livre.couverture} alt="" loading="lazy" onError={() => setErreur(true)} />;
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
function Fenetre({ titre, onFermer, children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal(); // place le curseur sur le premier bouton (×)…
    ref.current.querySelector("[data-curseur]")?.focus(); // …alors qu'on veut taper tout de suite
  }, []);
  return (
    <dialog ref={ref} aria-label={titre} onClose={onFermer} onMouseDown={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="fenetre">
        <button type="button" className="fermer" aria-label="Fermer" onClick={() => ref.current.close()}>×</button>
        {children}
      </div>
    </dialog>
  );
}

function ChoixFormatsEtLu({ livre, onChange, disabled }) {
  const basculer = (f) => onChange({ formats: livre.formats.includes(f) ? livre.formats.filter((x) => x !== f) : [...livre.formats, f] });
  return (
    <fieldset className="choix" disabled={disabled}>
      <legend>Je le possède en</legend>
      {FORMATS.map(([f, nom]) => (
        <label key={f}><input type="checkbox" checked={livre.formats.includes(f)} onChange={() => basculer(f)} />{nom}</label>
      ))}
      <label className="choix-lu"><input type="checkbox" checked={livre.lu} onChange={() => onChange({ lu: !livre.lu })} />Je l’ai lu</label>
    </fieldset>
  );
}

function Fiche({ livre, canEdit, onEnregistrer, onModifier, onRetirer }) {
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
            <ChoixFormatsEtLu livre={livre} disabled={enCours} onChange={(c) => lancer(() => onEnregistrer({ ...livre, ...c }))} />
            <div className="actions">
              <button type="button" className="btn" disabled={enCours} onClick={onModifier}>Modifier la fiche</button>
              <button type="button" className="btn danger" disabled={enCours} onClick={() => lancer(onRetirer)}>Retirer</button>
            </div>
          </>
        ) : (
          <p className="detail">{nomFormats(livre)} · {livre.lu ? "Lu" : "Pas encore lu"}</p>
        )}
        <p className={erreur ? "msg erreur" : "msg"} role="status">{erreur || (enCours ? "Enregistrement…" : "")}</p>
      </div>
    </div>
  );
}

// `cible` : null pour un nouveau livre, sinon le livre à modifier.
function Formulaire({ cible, code, data, onEnregistrer }) {
  const [livre, setLivre] = useState(cible || VIDE);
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
    const deja = !cible && data.some((x) => (l.isbn && x.isbn === l.isbn) || cle(x) === cle(l));
    setLivre((x) => ({ ...x, ...l, couverture: l.couverture || x.couverture }));
    setSaisie(true);
    setQ("");
    setResultats([]);
    // Après l'effet déclenché par setQ(""), qui efface le message
    setTimeout(() => setEtat({ msg: deja ? "Attention : ce livre est déjà dans ta bibliothèque." : "", erreur: deja }));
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
    const r = await onEnregistrer(livre).catch(() => ({ erreur: "Le site ne répond pas, réessaie." }));
    setEnCours(false);
    if (r.erreur) return setEtat({ msg: r.erreur, erreur: true });
    if (cible) return;
    // Prêt pour le livre suivant, en gardant le même format
    setLivre({ ...VIDE, formats: livre.formats });
    setSaisie(false);
    setEtat({ msg: `« ${livre.titre} » est sur l’étagère. Un autre ?` });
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
          <ChoixFormatsEtLu livre={livre} disabled={enCours} onChange={(c) => setLivre({ ...livre, ...c })} />
          <div className="actions">
            <button type="submit" className="btn primary" disabled={enCours || !livre.formats.length}>
              {enCours ? "Enregistrement…" : cible ? "Enregistrer" : "Ranger sur l’étagère"}
            </button>
            {!livre.formats.length && <span className="msg erreur">Coche au moins un format.</span>}
          </div>
        </form>
      )}
    </div>
  );
}

const nomAuteur = (l) => l.auteurs.split(",")[0].trim().split(/\s+/).pop();
const TRIS = {
  ajout: ["Derniers ajouts", (a, b) => (b.ajoute || "").localeCompare(a.ajoute || "")],
  auteur: ["Auteur A → Z", (a, b) => nomAuteur(a).localeCompare(nomAuteur(b), "fr") || (a.annee || "").localeCompare(b.annee || "")],
  titre: ["Titre A → Z", (a, b) => a.titre.localeCompare(b.titre, "fr")],
  recent: ["Année (récent)", (a, b) => (b.annee || "0").localeCompare(a.annee || "0")],
  ancien: ["Année (ancien)", (a, b) => (a.annee || "9999").localeCompare(b.annee || "9999")],
};
const FILTRES = {
  format: [["tous", "Tous formats", () => true], ["livre", "Livres", (l) => l.formats.includes("livre")], ["ebook", "Ebooks", (l) => l.formats.includes("ebook")]],
  lecture: [["tous", "Lus ou non", () => true], ["lu", "Lus", (l) => l.lu], ["alire", "À lire", (l) => !l.lu]],
};

export default function Livres({ data: initial }) {
  const [data, setData] = useState(initial);
  const [ouvert, setOuvert] = useState(null); // null, { mode: "fiche" | "modif" | "nouveau", id }
  const [filtres, setFiltres] = useState({ format: "tous", lecture: "tous" });
  const [tri, setTri] = useState("ajout");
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

  async function enregistrer(livre) {
    const r = await enregistrerLivre(livre, code);
    if (r.ok) {
      setData(r.data);
      setMsg("Enregistré. Les visiteurs verront le changement dans une minute environ.");
      if (ouvert?.mode === "modif") setOuvert({ mode: "fiche", id: r.id });
    }
    return r;
  }

  async function retirer(livre) {
    if (!confirm(`Retirer « ${livre.titre} » de ta bibliothèque ?`)) return {};
    const r = await retirerLivre(livre.id, code);
    if (r.ok) {
      setOuvert(null);
      setData(r.data);
      setMsg(`« ${livre.titre} » retiré de la bibliothèque.`);
    }
    return r;
  }

  const recherche = sansAccent(q.trim());
  const liste = data
    .filter((l) => Object.entries(FILTRES).every(([k, choix]) => choix.find(([c]) => c === filtres[k])[2](l)))
    .filter((l) => !recherche || sansAccent([l.titre, l.auteurs, l.editeur, l.annee, l.notes].join(" ")).includes(recherche))
    .sort(TRIS[tri][1]);
  const lus = data.filter((l) => l.lu).length;
  const livreOuvert = ouvert?.id && data.find((l) => l.id === ouvert.id);

  return (
    <div className="wrap">
      <header>
        <div>
          <h1>Mes livres</h1>
          <p>{data.length ? `${data.length} titre${data.length > 1 ? "s" : ""}, ${lus} lu${lus > 1 ? "s" : ""}, ${data.length - lus} à lire` : "Ma bibliothèque, livres et ebooks."}</p>
        </div>
        <div className="entete-actions">
          {canEdit ? (
            <>
              <button type="button" className="btn primary" onClick={() => { setMsg(""); setOuvert({ mode: "nouveau" }); }}>Ajouter un livre</button>
              <button type="button" className="btn" onClick={verrouiller}>Verrouiller</button>
            </>
          ) : (
            <button type="button" className="btn" aria-expanded={saisie !== null} onClick={() => { setSaisie(saisie === null ? "" : null); setMsg(""); }}>Modifier</button>
          )}
        </div>
      </header>

      {saisie !== null && !canEdit && (
        <form className="code" onSubmit={deverrouiller}>
          <input type="password" placeholder="Code d’accès" aria-label="Code d’accès" autoComplete="current-password"
            value={saisie} onChange={(e) => setSaisie(e.target.value)} autoFocus required />
          <button type="submit" className="btn primary" disabled={verif}>{verif ? "Vérification…" : "Valider"}</button>
        </form>
      )}
      <p className="msg-global" role="status">{msg}</p>

      <div className="tools">
        <input type="search" placeholder="Rechercher un titre, un auteur…" aria-label="Rechercher dans la bibliothèque" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Trier" value={tri} onChange={(e) => setTri(e.target.value)}>
          {Object.entries(TRIS).map(([k, [nom]]) => <option key={k} value={k}>{nom}</option>)}
        </select>
        {Object.entries(FILTRES).map(([k, choix]) => (
          <div className="segments" role="group" aria-label={k === "format" ? "Filtrer par format" : "Filtrer par lecture"} key={k}>
            {choix.map(([c, nom]) => (
              <button key={c} type="button" aria-pressed={filtres[k] === c} onClick={() => setFiltres({ ...filtres, [k]: c })}>{nom}</button>
            ))}
          </div>
        ))}
      </div>

      <div className="meuble">
        <ul className="etageres">
          {liste.map((l) => (
            <li key={l.id}>
              <button type="button" title={`${l.titre}${l.auteurs ? ` – ${l.auteurs}` : ""}`}
                aria-label={[l.titre, l.auteurs, l.annee, nomFormats(l), l.lu ? "lu" : "pas encore lu"].filter(Boolean).join(", ")}
                className={l.formats.includes("livre") ? "tome" : "tome liseuse"} style={{ "--ecart": `${hasard(l.id) % 22}px` }}
                onClick={() => setOuvert({ mode: "fiche", id: l.id })}>
                <Couverture key={l.couverture} livre={l} />
                {l.lu && <span className="lu"><Coche /></span>}
                {l.formats.length > 1 && <span className="aussi">+ ebook</span>}
              </button>
            </li>
          ))}
        </ul>
        {liste.length === 0 && (
          <p className="vide">{data.length ? "Aucun livre ne correspond." : canEdit ? "Les étagères sont vides. Ajoute ton premier livre !" : "Les étagères sont encore vides."}</p>
        )}
      </div>

      {ouvert?.mode === "nouveau" && (
        <Fenetre titre="Ajouter un livre" onFermer={() => setOuvert(null)}>
          <Formulaire cible={null} code={code} data={data} onEnregistrer={enregistrer} />
        </Fenetre>
      )}
      {livreOuvert && (
        <Fenetre key={livreOuvert.id} titre={livreOuvert.titre} onFermer={() => setOuvert(null)}>
          {ouvert.mode === "modif"
            ? <Formulaire cible={livreOuvert} code={code} data={data} onEnregistrer={enregistrer} />
            : <Fiche livre={livreOuvert} canEdit={canEdit} onEnregistrer={enregistrer}
                onModifier={() => setOuvert({ mode: "modif", id: livreOuvert.id })} onRetirer={() => retirer(livreOuvert)} />}
        </Fenetre>
      )}
    </div>
  );
}
