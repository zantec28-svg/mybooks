"use client";

import { useEffect, useRef, useState } from "react";

const PANNES = {
  page: "La 3D n’a pas pu se charger. Recharge la page, puis réessaie.",
  bloquee: "Ton navigateur refuse d’ouvrir la 3D pour l’instant. Ferme-le complètement puis rouvre-le ; sur ordinateur, vérifie aussi que l’accélération matérielle est activée.",
  ancien: "Ton navigateur est trop ancien pour la 3D : mets-le à jour ou essaies-en un autre.",
  coupee: "Ton appareil a coupé la 3D, sans doute par manque de mémoire. Ferme d’autres onglets, puis réessaie.",
};

// La salle en 3D, à la place des étagères de la version 2D. Mêmes livres, mêmes fenêtres.
// three.js n'est chargé qu'ici, donc seulement si on choisit la 3D.
export default function Salle3D({ rayons, ebooks, pile, souhaits, canEdit, occupee, surClic, surVue, surPanne }) {
  const cadre = useRef(null);
  const salle = useRef(null);
  const suite = useRef(null);
  const [prete, setPrete] = useState(false);
  const [vue, setVue] = useState({ accueil: true, meuble: -1, meubles: 0 });
  const [enTrop, setEnTrop] = useState(0);
  const [aide, setAide] = useState(true); // jusqu'au premier geste
  suite.current = { surClic, surVue, surPanne };

  useEffect(() => {
    let quitte = false;
    import("./salle").catch(() => { throw Object.assign(new Error("chargement"), { cause3d: "page" }); })
      .then(({ creerSalle }) => quitte ? null : creerSalle(cadre.current, {
        surClic: (c) => suite.current.surClic(c),
        surVue: (v) => { setVue(v); if (!v.accueil) setAide(false); suite.current.surVue(v); },
        surPanne: (cause) => { if (!quitte) suite.current.surPanne(PANNES[cause]); },
      }))
      .then((s) => { if (quitte) s?.detruire(); else { salle.current = s; setPrete(true); } })
      .catch((e) => { if (!quitte) suite.current.surPanne(PANNES[e?.cause3d] || `La 3D s’est arrêtée sur une erreur (${String(e?.message || e).slice(0, 120)}).`); });
    return () => { quitte = true; salle.current?.detruire(); salle.current = null; };
  }, []);

  // Ne refait les étagères que si leur contenu a vraiment changé
  const contenu = JSON.stringify([rayons, ebooks, pile, souhaits]);
  useEffect(() => {
    if (prete) setEnTrop(salle.current.remplir({ rayons, ebooks, pile, souhaits }));
  }, [prete, contenu]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (prete) salle.current.pause(occupee); }, [prete, occupee]);

  useEffect(() => {
    if (vue.accueil || occupee) return;
    const touche = (e) => {
      if (e.key === "Escape") salle.current?.accueil();
      if (vue.meuble >= 0 && e.key === "ArrowLeft") salle.current?.meuble(vue.meuble - 1);
      if (vue.meuble >= 0 && e.key === "ArrowRight") salle.current?.meuble(vue.meuble + 1);
    };
    addEventListener("keydown", touche);
    return () => removeEventListener("keydown", touche);
  }, [vue, occupee]);

  return (
    <main className="trois">
      <div ref={cadre} className="toile" role="img" aria-label="Bibliothèque en 3D. La version 2D présente les mêmes livres dans une page classique." />
      {!prete && <p className="allumage">Allumage des bougies…</p>}
      {prete && (
        <div className="commandes">
          {vue.accueil ? (
            <>
              <button type="button" className="btn" onClick={() => salle.current.meuble(0)}>Parcourir les étagères</button>
              {aide && <p>Touche un meuble, une table ou l’affiche. Glisse pour regarder autour de toi.</p>}
            </>
          ) : vue.meuble >= 0 && (
            <>
              <button type="button" className="btn" aria-label="Meuble précédent" onClick={() => salle.current.meuble(vue.meuble - 1)}>‹</button>
              <button type="button" className="btn primary" onClick={() => salle.current.accueil()}>Toute la salle</button>
              <button type="button" className="btn" aria-label="Meuble suivant" onClick={() => salle.current.meuble(vue.meuble + 1)}>›</button>
              {canEdit && <p>Touche la plaque d’une étagère pour ranger ses livres.</p>}
            </>
          )}
          {enTrop > 0 && vue.accueil && <p>{enTrop} livres ne tiennent pas dans la salle 3D : ils sont tous dans la version 2D.</p>}
        </div>
      )}
    </main>
  );
}
