"use client";

import { useEffect, useMemo, useState } from "react";
import { enregistrerLivre, gererEtagere, ranger, retirerLivre, verifierCode } from "./actions";
import Livres from "./Livres";

// Ma bibliothèque : visible par tous, modifiable avec le code, enregistrée dans le dépôt.
// Code gardé dans ce navigateur (comme les vinyles). Le stockage peut être indisponible
// (navigation privée) : on fait alors sans.
const CLE = "livres-code";
const stockage = {
  lire: () => { try { return localStorage.getItem(CLE) || ""; } catch { return ""; } },
  ecrire: (v) => { try { localStorage.setItem(CLE, v); } catch {} },
  effacer: () => { try { localStorage.removeItem(CLE); } catch {} },
};

export default function Perso({ livres, etageres: etageresInitiales }) {
  const [data, setData] = useState(livres);
  const [etageres, setEtageres] = useState(etageresInitiales);
  const [code, setCode] = useState("");
  const [saisie, setSaisie] = useState(null); // null = champ du code fermé
  const [verif, setVerif] = useState(false);
  const [avis, setAvis] = useState("");

  const depot = useMemo(() => ({
    enregistre: "Enregistré. Les visiteurs verront le changement dans une minute environ.",
    enregistrer: (livre) => enregistrerLivre(livre, code),
    retirer: (id) => retirerLivre(id, code),
    ranger: (ids, deplace) => ranger(ids, deplace, code),
    gererEtagere: (op, id, nom) => gererEtagere(op, id, nom, code),
    rechercher: async (corps, signal) => (await fetch("/recherche", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, ...corps }), signal,
    })).json(),
  }), [code]);

  // Code déjà saisi sur cet appareil : on vérifie qu'il est toujours bon.
  useEffect(() => {
    const c = stockage.lire();
    if (!c) return;
    verifierCode(c).then((r) => { if (r.ok) setCode(c); else stockage.effacer(); }).catch(() => {});
  }, []);

  async function deverrouiller(e) {
    e.preventDefault();
    setVerif(true);
    const r = await verifierCode(saisie).catch(() => ({ erreur: "Le site ne répond pas, réessaie." }));
    setVerif(false);
    if (!r.ok) return setAvis(r.erreur);
    stockage.ecrire(saisie);
    setCode(saisie); setSaisie(null); setAvis("");
  }

  const outils = code ? (
    <button type="button" className="btn" onClick={() => { stockage.effacer(); setCode(""); }}>Verrouiller</button>
  ) : saisie === null ? (
    <button type="button" className="btn" onClick={() => setSaisie("")}>Modifier</button>
  ) : (
    <form className="outils" onSubmit={deverrouiller}>
      <input type="password" placeholder="Code d’accès" aria-label="Code d’accès" autoComplete="current-password"
        value={saisie} onChange={(e) => setSaisie(e.target.value)} autoFocus required />
      <button type="submit" className="btn primary" disabled={verif}>{verif ? "Vérification…" : "Valider"}</button>
    </form>
  );

  return <Livres {...{ data, etageres, setData, setEtageres, depot, outils, avis }} canEdit={Boolean(code)} />;
}
