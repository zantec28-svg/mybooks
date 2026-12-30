"use client";

import { useState } from "react";
import { enregistrerLivre, gererEtagere, ranger, retirerLivre } from "./actions";
import { Connexion, MonCompte } from "./Compte";
import Livres from "./Livres";

const depot = {
  enregistre: "Enregistré.",
  enregistrer: enregistrerLivre,
  retirer: retirerLivre,
  ranger,
  gererEtagere,
  rechercher: async (corps, signal) => (await fetch("/recherche", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps), signal,
  })).json(),
};

// `email` : celui du compte connecté ; absent pour un visiteur, qui voit la vitrine.
export default function Perso({ livres, etageres: etageresInitiales, email, aReprendre }) {
  const [data, setData] = useState(livres);
  const [etageres, setEtageres] = useState(etageresInitiales);
  const [compte, setCompte] = useState(false); // fenêtre ouverte
  const fermer = () => setCompte(false);

  return (
    <>
      <Livres {...{ data, etageres, setData, setEtageres, depot }} canEdit={Boolean(email)}
        invite={email ? "" : "Tu visites la bibliothèque de Marc. Connecte-toi pour ouvrir la tienne."}
        outils={<button type="button" className={email ? "btn" : "btn primary"} onClick={() => setCompte(true)}>{email ? "Mon compte" : "Connexion"}</button>} />
      {compte && (email
        ? <MonCompte {...{ email, aReprendre, livres: data, etageres }} onFermer={fermer} />
        : <Connexion onFermer={fermer} />)}
    </>
  );
}
