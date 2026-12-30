"use client";

import { useState } from "react";
import { reinitialiser } from "../actions";
import { Champ, Message, useEnvoi } from "../Compte";

// Lien reçu par e-mail : le jeton est après « # ».
export default function Nouveau() {
  const [mdp, setMdp] = useState("");
  const [etat, envoyer] = useEnvoi();
  return (
    <div className="piece">
      <header><h1>Mes livres</h1></header>
      <main className="accueil">
        <h2>Nouveau mot de passe</h2>
        <form className="form-compte" onSubmit={(e) => { e.preventDefault(); envoyer(() => reinitialiser(window.location.hash.slice(1), mdp), () => { window.location.replace("/"); }); }}>
          <Champ nom="Nouveau mot de passe (10 caractères ou plus)" type="password" minLength={10} maxLength={200} autoComplete="new-password" value={mdp} onChange={(e) => setMdp(e.target.value)} />
          <div className="actions"><button type="submit" className="btn" disabled={etat.occupe}>{etat.occupe ? "Un instant…" : "Enregistrer et me connecter"}</button></div>
        </form>
        <Message etat={etat} />
        <p><a className="lien" href="/">Retour à l’accueil</a></p>
      </main>
    </div>
  );
}
