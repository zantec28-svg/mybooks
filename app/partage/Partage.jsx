"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { rechercher } from "@/lib/recherche";
import { Bibelots, BougiesFlottantes, Degrades } from "../Decor";
import Livres, { Fenetre } from "../Livres";
import { creerDrive, preparer } from "./drive";
import { depuisTexte, enregistrerDans, etagereDans, fusionnerDans, rangerDans, retirerDe, versTexte, vide } from "@/lib/fichier";

// Dans ce navigateur : la bibliothèque d'essai, ou une copie de celle du Drive (affichée
// tout de suite à l'ouverture, avant de se reconnecter).
const ESSAI = "mes-livres-essai";
const COPIE = "mes-livres-copie";
const COMPTE = "mes-livres-compte";
const lire = (cle) => { try { return localStorage.getItem(cle); } catch { return null; } };
const ecrire = (cle, v) => { try { localStorage.setItem(cle, v); return true; } catch { return false; } };
const effacer = (...cles) => { try { cles.forEach((c) => localStorage.removeItem(c)); } catch {} };
const lireBiblio = (cle) => { const t = lire(cle); return t ? depuisTexte(t) : null; };

const LogoGoogle = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

const BoutonGoogle = ({ children, ...p }) => <button type="button" className="btn google" {...p}><LogoGoogle />{children}</button>;

export default function Partage({ clientId }) {
  const [mode, setMode] = useState(null); // null (chargement), "accueil", "essai" ou "google"
  const [biblio, setBiblio] = useState(vide);
  const [avis, setAvis] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [sauvegarde, setSauvegarde] = useState(false); // fenêtre « Ma sauvegarde »
  const [enLigne, setEnLigne] = useState(false); // a lu le Drive depuis l'ouverture
  const drive = useRef(null);
  const champ = useRef(null);

  function montrer(b, cle) {
    setBiblio(b);
    return ecrire(cle, versTexte(b));
  }

  useEffect(() => {
    const compte = lire(COMPTE);
    if (clientId) preparer().catch(() => {}); // la fenêtre Google doit s'ouvrir dès le clic
    try {
      if (compte && clientId) {
        drive.current = creerDrive(clientId, compte);
        setBiblio(lireBiblio(COPIE) || vide());
        setMode("google");
      } else {
        const b = lireBiblio(ESSAI);
        if (b) setBiblio(b);
        setMode(b ? "essai" : "accueil");
      }
    } catch (e) {
      setAvis(e.message);
      setMode(compte && clientId ? "google" : "accueil");
    }
  }, [clientId]);

  // De retour sur la page : reprend les changements faits sur un autre appareil.
  useEffect(() => {
    if (mode !== "google") return;
    const retour = () => {
      if (document.visibilityState === "visible" && drive.current.connecte()) {
        drive.current.lire().then((b) => montrer(b, COPIE)).catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", retour);
    return () => document.removeEventListener("visibilitychange", retour);
  }, [mode]);

  async function connecter() {
    setOccupe(true);
    setAvis("");
    try {
      const d = drive.current || creerDrive(clientId);
      const copie = mode === "google" ? lireBiblio(COPIE) : null;
      const essai = mode === "google" ? null : lireBiblio(ESSAI);
      let b = await d.lire(() => {
        const n = copie?.livres.length;
        return n && confirm(`Ta bibliothèque n’est plus dans ton Drive. La recréer avec les ${n} livres gardés sur cet appareil ?`) ? copie : vide();
      });
      if (essai && (essai.livres.length || essai.etageres.length)) ({ b } = await d.modifier((x) => fusionnerDans(x, essai)));
      drive.current = d;
      ecrire(COMPTE, d.compte);
      montrer(b, COPIE);
      effacer(ESSAI); // tout est dans le Drive
      setEnLigne(true);
      setMode("google");
    } catch (e) {
      setAvis(e.message);
    }
    setOccupe(false);
  }

  function essayer() {
    if (!ecrire(ESSAI, versTexte(vide()))) return setAvis("Ce navigateur refuse d’enregistrer (navigation privée ?).");
    setBiblio(vide());
    setAvis("");
    setMode("essai");
  }

  function quitter() {
    if (mode === "essai" && !confirm("Effacer la bibliothèque d’essai de ce navigateur ?")) return;
    effacer(ESSAI, COPIE, COMPTE);
    drive.current = null;
    setBiblio(vide());
    setAvis(""); setSauvegarde(false); setEnLigne(false);
    setMode("accueil");
  }

  // Applique `fn(biblio)` là où elle est enregistrée. Renvoie ce qu'attend <Livres>.
  async function modifier(fn) {
    try {
      let b, r;
      if (mode === "google") {
        ({ b, r } = await drive.current.modifier(fn));
        montrer(b, COPIE);
        setEnLigne(true);
      } else {
        b = lireBiblio(ESSAI) || vide(); // un autre onglet a pu écrire
        r = fn(b);
        if (!ecrire(ESSAI, versTexte(b))) throw new Error("Plus de place dans ce navigateur : connecte-toi avec Google pour continuer.");
        setBiblio(b);
      }
      setAvis("");
      return { ok: true, ...(typeof r === "object" ? r : { r }), data: b.livres, etageres: b.etageres };
    } catch (e) {
      return { erreur: e.message || "Enregistrement impossible." };
    }
  }

  const depot = useMemo(() => ({
    enregistre: mode === "google" ? "Enregistré dans ton Google Drive." : "Enregistré dans ce navigateur seulement.",
    enregistrer: (livre) => modifier((b) => enregistrerDans(b, livre)),
    retirer: (id) => modifier((b) => retirerDe(b, id)),
    ranger: (ids, deplace) => modifier((b) => rangerDans(b, ids, deplace)),
    gererEtagere: (op, id, nom) => modifier((b) => etagereDans(b, op, id, nom)),
    rechercher: (corps) => rechercher(corps),
  }), [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  function telecharger() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([versTexte(biblio)], { type: "application/json" }));
    a.download = `mes-livres-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function reprendre(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setOccupe(true);
    const r = await f.text().then(depuisTexte).then((autre) => modifier((b) => fusionnerDans(b, autre))).catch((x) => ({ erreur: x.message }));
    setOccupe(false);
    setAvis(r.erreur || (r.r ? `${r.r} livre${r.r > 1 ? "s" : ""} ajouté${r.r > 1 ? "s" : ""}.` : "Tous ces livres étaient déjà là."));
  }

  if (mode === null) return <div className="piece" />;
  if (mode === "accueil") {
    return (
      <div className="piece">
        <Degrades />
        <BougiesFlottantes />
        <header><h1>Mes livres</h1><p>Tes livres, tes ebooks, tes envies et ta pile à lire</p></header>
        <main className="accueil">
          <h2>Ouvre ta bibliothèque</h2>
          <p>Elle est enregistrée dans un fichier de <b>ton</b> Google Drive : tu la retrouves sur ton téléphone et ton ordinateur, et personne d’autre ne la voit.</p>
          <p className="detail">L’application n’a accès qu’au fichier qu’elle crée, pas au reste de ton Drive.</p>
          <div className="actions">
            <BoutonGoogle onClick={connecter} disabled={occupe || !clientId}>{occupe ? "Connexion…" : "Se connecter avec Google"}</BoutonGoogle>
            <button type="button" className="btn" onClick={essayer} disabled={occupe}>Essayer sans compte</button>
          </div>
          <p className={avis ? "msg erreur" : "msg"} role="status">{avis || (clientId ? "" : "La connexion Google n’est pas encore configurée sur ce site.")}</p>
        </main>
        <div className="meuble decor" aria-hidden="true">
          <div className="couronne" />
          <div className="libre"><Bibelots graine={2} /></div>
        </div>
      </div>
    );
  }

  const google = mode === "google";
  const outils = (
    <>
      {google && !enLigne && <BoutonGoogle onClick={connecter} disabled={occupe}>{occupe ? "Connexion…" : "Se reconnecter"}</BoutonGoogle>}
      <button type="button" className="btn" onClick={() => { setAvis(""); setSauvegarde(true); }}>Ma sauvegarde</button>
    </>
  );
  return (
    <>
      <Livres data={biblio.livres} etageres={biblio.etageres} canEdit depot={depot} outils={outils}
        setData={(livres) => setBiblio((b) => ({ ...b, livres }))} setEtageres={(etageres) => setBiblio((b) => ({ ...b, etageres }))}
        avis={sauvegarde ? "" : avis} />
      {sauvegarde && (
        <Fenetre titre="Ma sauvegarde" onFermer={() => { setSauvegarde(false); setAvis(""); }}>
          <h2>Ma sauvegarde</h2>
          {google ? (
            <>
              <p>Chaque changement est enregistré dans le Google Drive de <b>{drive.current.compte}</b>.</p>
              {drive.current.lien && <p><a href={drive.current.lien} target="_blank" rel="noreferrer">Voir le fichier dans mon Drive</a></p>}
            </>
          ) : (
            <>
              <p>C’est un essai : tes livres sont seulement dans ce navigateur. Avec Google, ils seront gardés dans ton Drive et visibles sur tous tes appareils.</p>
              <div className="actions"><BoutonGoogle onClick={connecter} disabled={occupe || !clientId}>{occupe ? "Connexion…" : "Garder mes livres dans mon Drive"}</BoutonGoogle></div>
              {!clientId && <p className="msg">La connexion Google n’est pas encore configurée sur ce site.</p>}
            </>
          )}
          <div className="actions">
            <button type="button" className="btn" onClick={telecharger}>Télécharger ma liste</button>
            <button type="button" className="btn" onClick={() => champ.current.click()} disabled={occupe}>Reprendre une liste</button>
            <input ref={champ} type="file" accept=".json,application/json" hidden onChange={reprendre} />
            <button type="button" className="btn danger" onClick={quitter}>{google ? "Se déconnecter" : "Effacer l’essai"}</button>
          </div>
          <p className="msg" role="status">{avis}</p>
        </Fenetre>
      )}
    </>
  );
}
