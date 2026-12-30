"use client";

import { useRef, useState } from "react";
import { decoder, depuisCsv, versCsv } from "@/lib/csv";
import { changerMdp, connecter, creerCompte, deconnecter, importer, oublier, supprimerCompte } from "./actions";
import { Fenetre } from "./Livres";

// Envoie une action et garde son message. `apres(r)` si elle a réussi.
export function useEnvoi() {
  const [etat, setEtat] = useState({ occupe: false, msg: "", erreur: false });
  async function envoyer(fn, apres) {
    setEtat({ occupe: true, msg: "", erreur: false });
    const r = await fn().catch(() => ({ erreur: "Ça n’a pas marché : recharge la page et réessaie. Le site vient peut-être d’être mis à jour." }));
    if (r.erreur) return setEtat({ occupe: false, msg: r.erreur, erreur: true });
    setEtat({ occupe: false, msg: apres?.(r) || "", erreur: false });
  }
  return [etat, envoyer];
}
export const Message = ({ etat }) => <p className={etat.erreur ? "msg erreur" : "msg"} role="status">{etat.msg}</p>;
const recharger = () => { window.location.assign("/"); };

export function Champ({ nom, ...p }) {
  return <label>{nom}<input required {...p} /></label>;
}

const TITRES = { connexion: "Connexion", creation: "Créer un compte", oubli: "Mot de passe oublié" };

export function Connexion({ onFermer }) {
  const [mode, setMode] = useState("connexion");
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [etat, envoyer] = useEnvoi();
  const creation = mode === "creation";

  function valider(e) {
    e.preventDefault();
    if (mode === "oubli") return envoyer(() => oublier(email), () => "Si un compte existe avec cette adresse, un lien vient de lui être envoyé. Regarde aussi dans les indésirables.");
    envoyer(() => (creation ? creerCompte : connecter)(email, mdp), recharger);
  }
  const aller = (m) => () => { setMode(m); envoyer(async () => ({})); };

  return (
    <Fenetre titre={TITRES[mode]} onFermer={onFermer}>
      <h2>{TITRES[mode]}</h2>
      {creation && <p>Les autres utilisateurs ne voient pas ta bibliothèque, et tu la retrouves sur tous tes appareils.</p>}
      {mode === "oubli" && <p>Indique ton adresse : tu recevras un lien pour choisir un nouveau mot de passe.</p>}
      <form className="form-compte" onSubmit={valider}>
        <Champ nom="Adresse e-mail" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        {mode !== "oubli" && (
          <Champ key={mode} nom={creation ? "Mot de passe (10 caractères ou plus)" : "Mot de passe"} type="password" minLength={creation ? 10 : undefined} maxLength={200}
            autoComplete={creation ? "new-password" : "current-password"} value={mdp} onChange={(e) => setMdp(e.target.value)} />
        )}
        <div className="actions">
          <button type="submit" className="btn primary" disabled={etat.occupe}>
            {etat.occupe ? "Un instant…" : creation ? "Créer mon compte" : mode === "oubli" ? "Envoyer le lien" : "Se connecter"}
          </button>
        </div>
      </form>
      <Message etat={etat} />
      <div className="liens-compte">
        {mode !== "connexion" && <button type="button" className="lien" onClick={aller("connexion")}>J’ai déjà un compte</button>}
        {mode !== "creation" && <button type="button" className="lien" onClick={aller("creation")}>Créer un compte</button>}
        {mode === "connexion" && <button type="button" className="lien" onClick={aller("oubli")}>Mot de passe oublié ?</button>}
        <a className="lien" href="/confidentialite">Confidentialité</a>
      </div>
    </Fenetre>
  );
}

export function MonCompte({ email, livres, etageres, onImport, onFermer }) {
  const [actuel, setActuel] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [adieu, setAdieu] = useState("");
  const [etat, envoyer] = useEnvoi();
  const champ = useRef(null);

  function telecharger() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([versCsv({ livres, etageres })], { type: "text/csv" }));
    a.download = `mes-livres-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
  function ajouterListe(e) {
    const f = e.target.files?.[0];
    e.target.value = ""; // pour pouvoir reprendre le même fichier
    if (!f) return;
    let lu;
    envoyer(async () => {
      try {
        if (f.size > 2_500_000) throw new Error("Ce fichier est trop lourd (2,5 Mo au plus).");
        lu = depuisCsv(decoder(await f.arrayBuffer()));
        if (!lu.livres.length) throw new Error("Aucun livre dans ce fichier.");
      } catch (x) { return { erreur: x.message }; }
      if (!confirm(`${pluriel(lu.livres.length, "livre")} dans « ${f.name} ». Les ajouter à ta bibliothèque ?`)) return { annule: true };
      return importer(lu.livres);
    }, (r) => {
      if (r.annule) return "";
      onImport(r);
      return [`${pluriel(r.ajoutes, "livre")} ajouté${r.ajoutes > 1 ? "s" : ""}`, r.doublons && `${r.doublons} déjà dans ta bibliothèque`, lu.sansTitre && `${pluriel(lu.sansTitre, "ligne")} sans titre`].filter(Boolean).join(", ") + ".";
    });
  }
  const soumettre = (fn, apres) => (e) => { e.preventDefault(); envoyer(fn, apres); };

  return (
    <Fenetre titre="Mon compte" onFermer={onFermer}>
      <h2>Mon compte</h2>
      <p>Connecté avec <b>{email}</b></p>
      <div className="actions">
        <button type="button" className="btn primary" disabled={etat.occupe} onClick={() => envoyer(deconnecter, recharger)}>Se déconnecter</button>
        <button type="button" className="btn" onClick={telecharger}>Télécharger ma liste</button>
        <button type="button" className="btn" disabled={etat.occupe} onClick={() => champ.current.click()}>Ajouter ma liste</button>
        <input ref={champ} type="file" accept=".csv,text/csv" hidden aria-label="Fichier CSV à ajouter" onChange={ajouterListe} />
      </div>
      <Message etat={etat} />
      <details className="reglage">
        <summary>Quel fichier pour « Ajouter ma liste » ?</summary>
        <p>Un fichier CSV, exporté d’Excel, de Google Sheets ou d’un autre site de livres. Sa première ligne donne le nom des colonnes ; seule « Titre » est obligatoire.</p>
        <p>Colonnes reconnues : Titre, Auteurs, Année, Éditeur, ISBN, Format (livre ou ebook), Étagère, Lu (oui ou non), Wishlist (oui ou non), Pile à lire (1, 2, 3…), Notes.</p>
        <p>Tes livres actuels ne changent pas, et ceux que tu as déjà ne sont pas ajoutés une seconde fois.</p>
      </details>
      <details className="reglage">
        <summary>Changer de mot de passe</summary>
        <form className="form-compte" onSubmit={soumettre(() => changerMdp(actuel, nouveau), () => { setActuel(""); setNouveau(""); return "Mot de passe changé. Tes autres appareils sont déconnectés."; })}>
          <input type="email" autoComplete="username" value={email} readOnly hidden />
          <Champ nom="Mot de passe actuel" type="password" autoComplete="current-password" value={actuel} onChange={(e) => setActuel(e.target.value)} />
          <Champ nom="Nouveau mot de passe (10 caractères ou plus)" type="password" minLength={10} maxLength={200} autoComplete="new-password" value={nouveau} onChange={(e) => setNouveau(e.target.value)} />
          <div className="actions"><button type="submit" className="btn" disabled={etat.occupe}>Changer</button></div>
        </form>
      </details>
      <details className="reglage">
        <summary>Supprimer mon compte</summary>
        <form className="form-compte" onSubmit={(e) => { e.preventDefault(); if (confirm("Supprimer ton compte et tous tes livres ? C’est définitif.")) envoyer(() => supprimerCompte(adieu), recharger); }}>
          <p>Ton compte et tous tes livres seront effacés définitivement.</p>
          <Champ nom="Mot de passe actuel" type="password" autoComplete="current-password" value={adieu} onChange={(e) => setAdieu(e.target.value)} />
          <div className="actions"><button type="submit" className="btn danger" disabled={etat.occupe}>Supprimer mon compte</button></div>
        </form>
      </details>
      <div className="liens-compte"><a className="lien" href="/confidentialite">Confidentialité</a></div>
    </Fenetre>
  );
}
