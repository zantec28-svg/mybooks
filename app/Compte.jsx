"use client";

import { useState } from "react";
import { versTexte } from "@/lib/fichier";
import { changerMdp, connecter, creerCompte, deconnecter, oublier, reclamer, supprimerCompte } from "./actions";
import { Fenetre } from "./Livres";

// Envoie une action et garde son message. `apres(r)` si elle a réussi.
export function useEnvoi() {
  const [etat, setEtat] = useState({ occupe: false, msg: "", erreur: false });
  async function envoyer(fn, apres) {
    setEtat({ occupe: true, msg: "", erreur: false });
    const r = await fn().catch(() => ({ erreur: "Le site ne répond pas, réessaie." }));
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

export function MonCompte({ email, aReprendre, livres, etageres, onFermer }) {
  const [actuel, setActuel] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [code, setCode] = useState("");
  const [adieu, setAdieu] = useState("");
  const [etat, envoyer] = useEnvoi();

  function telecharger() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([versTexte({ livres, etageres })], { type: "application/json" }));
    a.download = `mes-livres-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const soumettre = (fn, apres) => (e) => { e.preventDefault(); envoyer(fn, apres); };

  return (
    <Fenetre titre="Mon compte" onFermer={onFermer}>
      <h2>Mon compte</h2>
      <p>Connecté avec <b>{email}</b></p>
      <div className="actions">
        <button type="button" className="btn primary" disabled={etat.occupe} onClick={() => envoyer(deconnecter, recharger)}>Se déconnecter</button>
        <button type="button" className="btn" onClick={telecharger}>Télécharger ma liste</button>
      </div>
      <Message etat={etat} />
      {aReprendre && (
        <details className="reglage" open>
          <summary>Reprendre la bibliothèque d’origine</summary>
          <form className="form-compte" onSubmit={soumettre(() => reclamer(code), recharger)}>
            <p>Réservé au propriétaire du site : l’ancien code d’accès rattache à ce compte la bibliothèque montrée aux visiteurs.</p>
            <Champ nom="Code d’accès" type="password" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
            <div className="actions"><button type="submit" className="btn" disabled={etat.occupe}>Reprendre</button></div>
          </form>
        </details>
      )}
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
