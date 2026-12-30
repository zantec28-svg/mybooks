// Dessins du décor (purement décoratifs) : bougies, fenêtre, table ronde, bibelots.

const Flamme = ({ x, y }) => (
  <g className="flamme" style={{ transformOrigin: `${x}px ${y}px` }}>
    <circle cx={x} cy={y - 8} r="20" fill="url(#halo)" />
    <path d={`M${x} ${y - 19}c5 7 5.5 10 5.5 13a5.5 5.5 0 0 1-11 0c0-3 .5-6 5.5-13z`} fill="#ffc65c" />
    <path d={`M${x} ${y - 11}c2.5 3.5 2.8 5 2.8 6.5a2.8 2.8 0 0 1-5.6 0c0-1.5.3-3 2.8-6.5z`} fill="#fff6d8" />
  </g>
);

// Dégradés partagés par tous les dessins de la page.
export function Degrades() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <radialGradient id="halo"><stop offset="0" stopColor="#ffcf73" stopOpacity=".6" /><stop offset="1" stopColor="#ffcf73" stopOpacity="0" /></radialGradient>
        <linearGradient id="cire"><stop offset="0" stopColor="#cdb98d" /><stop offset=".35" stopColor="#f6ead0" /><stop offset="1" stopColor="#a8925f" /></linearGradient>
        <linearGradient id="laiton"><stop offset="0" stopColor="#7c5c22" /><stop offset=".4" stopColor="#e6c678" /><stop offset="1" stopColor="#6d4f1b" /></linearGradient>
        <linearGradient id="bois"><stop offset="0" stopColor="#3b2110" /><stop offset=".35" stopColor="#8b5a30" /><stop offset="1" stopColor="#321b0d" /></linearGradient>
        <linearGradient id="nuit" x2="0" y2="1"><stop offset="0" stopColor="#0d1838" /><stop offset=".65" stopColor="#35508a" /><stop offset="1" stopColor="#93a9cc" /></linearGradient>
        <radialGradient id="cristal" cx=".35" cy=".3"><stop offset="0" stopColor="#e8f4ff" /><stop offset=".35" stopColor="#6f8fd0" /><stop offset="1" stopColor="#1c2350" /></radialGradient>
        <radialGradient id="plateau" cy=".3"><stop offset="0" stopColor="#a56c3a" /><stop offset="1" stopColor="#5a3519" /></radialGradient>
      </defs>
    </svg>
  );
}

// Bougies qui flottent sous le plafond étoilé : [gauche %, haut px, taille, retard s]
const BOUGIES = [[3, 84, 1, 0], [9, 100, .75, 2], [15, 30, .85, 4], [22, 84, .65, 1], [75, 88, .7, 3], [82, 30, .9, 1.5], [88, 104, .75, 4.5], [94, 44, 1, 2.5]];
export function BougiesFlottantes() {
  return (
    <div className="bougies" aria-hidden="true">
      {BOUGIES.map(([x, y, t, r]) => (
        <svg key={x} viewBox="0 0 44 92" style={{ left: `${x}%`, top: y, width: 44 * t, animationDelay: `-${r}s` }}>
          <path d="M16 34q6-3 12 0v50q-6 5-12 0z" fill="url(#cire)" />
          <path d="M16 36q3 3 3 9t2 0q0-5 7-9-6-4-12 0z" fill="#fff4da" />
          <Flamme x={22} y={34} />
        </svg>
      ))}
    </div>
  );
}

// Fenêtre gothique : lune, montagnes et vieille tour ; meneaux en branches d'arbre.
export function Fenetre() {
  return (
    <svg className="vitrail" viewBox="0 0 240 330" aria-hidden="true">
      <defs><clipPath id="ogive"><path d="M20 322V140Q24 56 120 12q96 44 100 128v182z" /></clipPath></defs>
      <path d="M4 330V138Q8 42 120-4q112 46 116 142v192z" fill="#4a423c" />
      <path d="M11 330V139Q15 50 120 4q105 46 109 135v191z" fill="#6d6257" />
      <g clipPath="url(#ogive)">
        <path d="M0 0h240v330H0z" fill="url(#nuit)" />
        <g fill="#fff">{[[60, 110], [88, 70], [110, 48], [52, 160], [190, 150], [130, 92], [98, 128], [204, 190], [76, 196]].map(([x, y], i) => <circle key={x} cx={x} cy={y} r={i % 3 ? .9 : 1.6} />)}</g>
        <circle cx="156" cy="112" r="40" fill="#dfe9ff" opacity=".16" />
        <circle cx="156" cy="112" r="23" fill="#f7f1da" />
        <path d="M148 103a5 5 0 1 0 1 9M164 118a4 4 0 1 0 2 6" fill="#e2d8b5" />
        <path d="M0 262l34-44 20 20 34-62 26 40 22-24 40 56 26-30 38 48v80H0z" fill="#4b6494" />
        <path d="M88 176l-13 24 9-4 6 7 6-6 8 5zM136 192l-9 10 8-1 5 6 6-2z" fill="#d5e0f2" />
        <path d="M0 292q50-34 104-14 70-26 136 6v46H0z" fill="#1d2b4c" />
        <path d="M62 284v-50l-3-3v-7h5v4h4v-4h5v4h4v-4h5v7l-3 3v50zM82 284v-28l11-15 11 15v28zM50 286v-24l7-11 6 11v24z" fill="#121b34" />
        <g fill="#ffc65c"><path d="M68 244h3v7h-3zM91 262h4v7h-4zM56 268h2v5h-2z" /></g>
      </g>
      <g fill="none" stroke="#3b342e" strokeWidth="5" strokeLinecap="round">
        <path d="M120 326V170M120 210Q116 150 72 118 48 98 46 88M120 210q4-60 48-92 24-20 26-30M120 170q-22-50-4-96 4-26 4-56M96 142q-6-34 8-64M144 142q6-34-8-64M20 236h200" />
      </g>
      <path d="M20 322V140Q24 56 120 12q96 44 100 128v182z" fill="none" stroke="#2c2621" strokeWidth="4" />
      <path d="M0 320h240v10H0z" fill="#7d7165" />
    </svg>
  );
}

// Pied et plateau, communs aux deux tables rondes.
const Gueridon = () => (
  <>
    <ellipse cx="160" cy="300" rx="80" ry="11" fill="#5a4a34" opacity=".45" />
    <path d="M146 204h28q-7 18 3 34 9 16-4 28 6 14 42 20 13 4 7 13-30 0-52-15h-20q-22 15-52 15-6-9 7-13 36-6 42-20-13-12-4-28 10-16 3-34z" fill="url(#bois)" />
    <path d="M22 176v14q0 28 138 28t138-28v-14z" fill="url(#bois)" />
    <path d="M22 184q4 25 138 25t138-25" fill="none" stroke="#c9a24e" strokeWidth="1.5" opacity=".7" />
    <ellipse cx="160" cy="176" rx="138" ry="28" fill="url(#plateau)" />
    <ellipse cx="160" cy="176" rx="120" ry="22" fill="none" stroke="#d09a5c" strokeWidth="1.5" opacity=".55" />
  </>
);

// Grand tapis blanc à poils longs, sous les deux tables.
export function Tapis() {
  return (
    <svg className="tapis" viewBox="0 0 640 100" aria-hidden="true">
      <defs>
        <filter id="poils" x="-4%" y="-20%" width="108%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".16 .3" numOctaves="2" seed="4" result="b" /><feDisplacementMap in="SourceGraphic" in2="b" scale="11" /></filter>
        <radialGradient id="laine"><stop offset="0" stopColor="#fffdf7" /><stop offset=".7" stopColor="#efe6d3" /><stop offset="1" stopColor="#cfc0a2" /></radialGradient>
      </defs>
      <g filter="url(#poils)">
        <path d="M14 54Q0 74 26 88q40 12 82-2 50 10 104 4 54 8 108 2 60 6 112-2 52 8 102-2 50 12 84-2 20-14 4-34 14-24-8-40-38-12-84 0-54-8-106 0-52-8-104-2-60-6-110 2-54-8-100 0-46-12-84 0-24 16-12 42z" fill="#9f9074" transform="translate(0 5)" />
        <path d="M14 54Q0 74 26 88q40 12 82-2 50 10 104 4 54 8 108 2 60 6 112-2 52 8 102-2 50 12 84-2 20-14 4-34 14-24-8-40-38-12-84 0-54-8-106 0-52-8-104-2-60-6-110 2-54-8-100 0-46-12-84 0-24 16-12 42z" fill="url(#laine)" />
        <path d="M60 30q30 8 60 0M150 74q40 8 80-2M250 28q40 8 90 0M380 78q40 6 80-2M480 32q40 8 80 0M560 70q20 6 40-2M50 66q20 6 40 0M300 60q30 6 60 0" fill="none" stroke="#d8cab0" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

// Table ronde et sa liseuse. L'écran (x 122-198, y 26-136) est recouvert en CSS par
// les miniatures des derniers ebooks : garder les deux d'accord (.ecran dans livres.css).
export function TableRonde() {
  return (
    <svg viewBox="0 0 320 330" aria-hidden="true">
      <Gueridon />
      <ellipse cx="160" cy="172" rx="100" ry="19" fill="#ffe2a0" opacity=".22" />
      <ellipse cx="160" cy="178" rx="52" ry="9" fill="#1c0e05" opacity=".5" />
      <path d="M118 158h84l12 18q-54 12-108 0z" fill="url(#laiton)" />
      <path d="M112 160q-9-1-9-9M208 160q9-1 9-9" stroke="#e6c678" strokeWidth="4" fill="none" strokeLinecap="round" />
      <rect x="113" y="14" width="94" height="148" rx="9" fill="#17191d" stroke="#565b66" strokeWidth="1.5" />
      <rect x="122" y="26" width="76" height="110" fill="#efe9da" />
      <rect x="150" y="146" width="20" height="6" rx="3" fill="none" stroke="#7b808b" />
      <path d="M62 128q7-3 14 0v46q-7 5-14 0z" fill="url(#cire)" /><ellipse cx="69" cy="176" rx="17" ry="5" fill="url(#laiton)" />
      <Flamme x={69} y={128} />
      <path d="M238 158h28q0 20-14 20t-14-20z" fill="#d9ccb0" /><path d="M266 162q10 0 7 7-3 5-10 4" fill="none" stroke="#d9ccb0" strokeWidth="3" /><ellipse cx="252" cy="158" rx="14" ry="3.5" fill="#6b3d1c" />
    </svg>
  );
}

// Seconde table : la pile à lire, dessinée en HTML par-dessus (.pile dans livres.css),
// est posée au milieu du plateau (y = 180).
export function TableDeLecture() {
  return (
    <svg viewBox="0 0 320 330" aria-hidden="true">
      <Gueridon />
      <ellipse cx="160" cy="180" rx="96" ry="12" fill="#1c0e05" opacity=".55" />
      <path d="M262 142q7-3 14 0v30q-7 5-14 0z" fill="url(#cire)" /><ellipse cx="269" cy="174" rx="16" ry="4.5" fill="url(#laiton)" />
      <Flamme x={269} y={142} />
      <g fill="none" stroke="#c9a24e" strokeWidth="2.5"><ellipse cx="128" cy="194" rx="13" ry="5.5" /><ellipse cx="162" cy="195" rx="13" ry="5.5" /><path d="M141 193q4-3 8 0M115 193l-13-9M175 194l12-9" /></g>
    </svg>
  );
}

const BIBELOTS = [
  // Bougies fondues
  <g key="b"><path d="M8 78q6-3 12 0v40H8zM26 58q7-3 14 0v60H26zM46 88q6-3 12 0v30H46z" fill="url(#cire)" /><Flamme x={14} y={78} /><Flamme x={33} y={58} /><Flamme x={52} y={88} /><path d="M2 116h64v4H2z" fill="url(#laiton)" /></g>,
  // Fioles
  <g key="f"><path d="M14 66h10v18q14 8 14 20 0 16-19 16T0 104q0-12 14-20z" fill="#9ed0c4" opacity=".35" /><path d="M3 98q16-5 32 0 6 22-16 22T3 98z" fill="#3f9a78" /><path d="M13 60h12v8H13z" fill="#8a5c35" /><path d="M46 78h10v14l10 28H36l10-28z" fill="#d7b6dd" opacity=".35" /><path d="M42 104h18l6 16H36z" fill="#8a4a9a" /><path d="M45 72h12v8H45z" fill="#8a5c35" /></g>,
  // Boule de cristal
  <g key="c"><circle cx="35" cy="80" r="26" fill="url(#cristal)" /><path d="M20 84q10-12 18-2t14-6" stroke="#cfe0ff" strokeWidth="2" fill="none" opacity=".5" /><path d="M16 104q19 8 38 0l6 16H10z" fill="url(#laiton)" /></g>,
  // Sablier
  <g key="s"><path d="M18 60h34q0 18-13 28 13 10 13 26H18q0-16 13-26-13-10-13-28z" fill="#dcebf2" opacity=".3" /><path d="M23 72h24q-3 8-12 15-9-7-12-15zM21 114q3-12 14-14 11 2 14 14z" fill="#e3b75d" /><path d="M35 86v16" stroke="#e3b75d" /><path d="M12 52h46v8H12zM12 112h46v8H12z" fill="url(#bois)" /><path d="M16 60v52M54 60v52" stroke="#8b5a30" strokeWidth="3" /></g>,
  // Plume et encrier
  <g key="p"><path d="M30 98Q30 50 62 26q4 36-24 62l-5 14z" fill="#e9e2d0" /><path d="M32 100Q40 62 60 32" stroke="#9c917a" fill="none" /><path d="M14 96h30v6q8 4 8 18H6q0-14 8-18z" fill="#28314d" /><path d="M16 92h26v6H16z" fill="url(#laiton)" /></g>,
  // Lanterne
  <g key="l"><path d="M22 48q13-22 26 0" fill="none" stroke="#c9a24e" strokeWidth="2.5" /><path d="M35 36l20 18H15z" fill="url(#laiton)" /><path d="M18 56h34v52H18z" fill="#ffcf73" opacity=".25" /><path d="M31 86q4-2 8 0v22h-8z" fill="url(#cire)" /><Flamme x={35} y={86} /><path d="M18 56v52M52 56v52M35 56v10" stroke="#a9853c" strokeWidth="3" /><path d="M12 108h46v12H12z" fill="url(#laiton)" /></g>,
];

// Trois bibelots pour finir une rangée ; le CSS n'en montre que ce qui tient.
export function Bibelots({ graine }) {
  return [0, 1, 2].map((i) => (
    <svg key={i} className="bibelot" viewBox="0 0 70 122" aria-hidden="true">{BIBELOTS[(graine + i * 5) % 6]}</svg>
  ));
}
