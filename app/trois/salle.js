import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// La salle en 3D (three.js). creerSalle() construit le décor une fois ; remplir() pose les
// livres, et peut être rappelé à chaque changement. Aucun texte ni règle métier ici :
// un clic est signalé par surClic({ type, id }) et c'est la page qui ouvre la fiche.
export const PAR_RANGEE = 7;
const MEUBLES_MAX = 8;
const RANGEES_MAX = 6;

// Ouvre la 3D ; si l'appareil refuse, réessaie avec des réglages plus légers. L'erreur porte
// une `cause3d` que Salle3D traduit en conseil.
function ouvrirRendu() {
  for (const reglages of [{ antialias: true }, { antialias: false }, { antialias: false, powerPreference: "low-power", precision: "mediump" }]) {
    try { return new THREE.WebGLRenderer(reglages); } catch { /* réglage suivant */ }
  }
  let ancien = false;
  try { ancien = !window.WebGL2RenderingContext; } catch { /* inconnu */ }
  throw Object.assign(new Error("WebGL refusé"), { cause3d: ancien ? "ancien" : "bloquee" });
}

export async function creerSalle(cadre, { surClic, surVue, surPanne }) {
const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
const css = getComputedStyle(document.documentElement);
const polices = { titres: css.getPropertyValue("--titres").trim() || "serif", texte: css.getPropertyValue("--texte").trim() || "sans-serif" };
await Promise.all(Object.values(polices).map((p) => document.fonts.load(`40px ${p}`))).catch(() => {});

let graine = 7; // hasard toujours identique : le décor ne change pas d'une visite à l'autre
const alea = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
const entre = (a, b) => a + alea() * (b - a);

const rendu = ouvrirRendu();
rendu.setPixelRatio(Math.min(devicePixelRatio, 1.75));
rendu.shadowMap.enabled = true;
rendu.shadowMap.type = THREE.PCFShadowMap;
rendu.shadowMap.autoUpdate = false; // rien ne bouge assez pour recalculer les ombres à chaque image
rendu.toneMapping = THREE.ACESFilmicToneMapping;
rendu.toneMappingExposure = 1.3;
const el = rendu.domElement;
cadre.append(el);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0a0d1a, 9, 24);
const camera = new THREE.PerspectiveCamera(46, 1, 0.05, 60);

/* ---------- Textures dessinées ---------- */
function toile(w, h, dessin, repete) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  dessin(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repete) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repete); }
  return t;
}
const veines = (c, w, h, base, ton, n = 220) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    c.strokeStyle = `rgba(${ton},${entre(0.03, 0.2)})`; c.lineWidth = entre(0.5, 3);
    const y = entre(0, h), a = entre(2, 9), k = entre(0.004, 0.015);
    c.beginPath();
    for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * k + i) * a);
    c.stroke();
  }
};
const texBois = toile(512, 512, (c, w, h) => { veines(c, w, h, "#7c5636", "30,14,6"); veines2(c, w, h); });
function veines2(c, w, h) { for (let i = 0; i < 60; i++) { c.strokeStyle = `rgba(220,150,90,${entre(0.03, 0.12)})`; const y = entre(0, h); c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + entre(-6, 6)); c.stroke(); } }
const texSombre = toile(512, 512, (c, w, h) => veines(c, w, h, "#3d2817", "12,6,3"));
const texSol = toile(1024, 1024, (c, w, h) => {
  const l = w / 8;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
    c.save(); c.beginPath(); c.rect(i * l, j * h / 2 + (i % 2) * 180 - 180, l, h / 2 + 180); c.clip();
    c.fillStyle = `hsl(${entre(20, 27)} ${entre(38, 48)}% ${entre(17, 24)}%)`; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 40; k++) { c.strokeStyle = `rgba(10,4,0,${entre(0.05, 0.28)})`; const x = i * l + entre(0, l); c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + entre(-8, 8), h / 3, x + entre(-8, 8), h / 1.5, x, h); c.stroke(); }
    c.strokeStyle = "#0b0502"; c.lineWidth = 5; c.strokeRect(i * l, j * h / 2 + (i % 2) * 180, l, h / 2); c.restore();
  }
}, [2, 2]);
const texPierre = toile(1024, 1024, (c, w, h) => {
  c.fillStyle = "#1d1916"; c.fillRect(0, 0, w, h);
  const r = h / 8;
  for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) {
    const L = w / 4, x = i * L + (j % 2) * L / 2;
    c.fillStyle = `hsl(${entre(22, 34)} ${entre(7, 13)}% ${entre(24, 33)}%)`; c.beginPath(); c.roundRect(x + 4, j * r + 4, L - 8, r - 8, 9); c.fill();
    for (let k = 0; k < 60; k++) { c.fillStyle = `rgba(${alea() > 0.5 ? "0,0,0" : "255,235,210"},${entre(0.02, 0.09)})`; c.fillRect(x + entre(6, L - 26), j * r + entre(6, r - 14), entre(2, 22), entre(1, 7)); }
  }
}, [3, 2]);
const texHalo = toile(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,214,130,.9)"); g.addColorStop(0.25, "rgba(255,170,70,.35)"); g.addColorStop(1, "rgba(255,140,40,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
const texFlamme = toile(64, 128, (c) => { const g = c.createRadialGradient(32, 84, 2, 32, 74, 50); g.addColorStop(0, "#fffbe6"); g.addColorStop(0.45, "#ffd36b"); g.addColorStop(1, "#ff7a1a"); c.fillStyle = g; c.beginPath(); c.moveTo(32, 4); c.bezierCurveTo(44, 44, 56, 64, 54, 90); c.bezierCurveTo(52, 124, 12, 124, 10, 90); c.bezierCurveTo(8, 64, 20, 44, 32, 4); c.fill(); });

const std = (o) => new THREE.MeshStandardMaterial(o);
const M = {
  bois: std({ map: texBois, roughness: 0.55 }), sombre: std({ map: texSombre, roughness: 0.8 }),
  laiton: std({ color: 0xd3a548, metalness: 0.85, roughness: 0.32, emissive: 0x3a2508 }),
  pierre: std({ map: texPierre, roughness: 0.95 }), taille: std({ color: 0x6b5f54, roughness: 0.9 }),
  cire: std({ color: 0xf0e2c0, roughness: 0.6, emissive: 0x6b4a1c, emissiveIntensity: 0.55 }),
  pages: std({ color: 0xe6dac0, roughness: 0.9 }), noir: std({ color: 0x15171b, roughness: 0.35, metalness: 0.3 }),
};
const G = new THREE.BoxGeometry(1, 1, 1);
function boite(parent, mat, w, h, d, x, y, z, ombre = true) {
  const m = new THREE.Mesh(G, mat);
  m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = ombre; m.receiveShadow = true; parent.add(m);
  return m;
}
function maille(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m);
  return m;
}
const tour = (pts, n = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);

/* ---------- La pièce ---------- */
const L = 5.1, FOND = -3.6;
const sol = maille(scene, new THREE.PlaneGeometry(L * 2, 13), std({ map: texSol, roughness: 0.5 }), 0, 0, 2.4);
sol.rotation.x = -Math.PI / 2;
const HAUT = 4.6;
for (const c of [-1, 1]) {
  const t = M.pierre.clone(); t.map = texPierre.clone(); t.map.repeat.set(4, 1.5);
  const mur = maille(scene, new THREE.PlaneGeometry(13, HAUT), t, c * L, HAUT / 2, 2.4);
  mur.rotation.y = -c * Math.PI / 2;
}
// Mur du fond percé d'une fenêtre en ogive
const ogive = (l, bas, naissance, sommet, F = THREE.Path) => {
  const p = new F();
  p.moveTo(-l, bas); p.lineTo(-l, naissance); p.quadraticCurveTo(-l * 0.92, sommet - 0.55, 0, sommet); p.quadraticCurveTo(l * 0.92, sommet - 0.55, l, naissance); p.lineTo(l, bas); p.lineTo(-l, bas);
  return p;
};
const F = { l: 0.98, bas: 1.0, n: 2.55, s: 4.05 };
{
  const f = new THREE.Shape([[-L, 0], [L, 0], [L, HAUT], [-L, HAUT]].map((p) => new THREE.Vector2(...p)));
  f.holes.push(ogive(F.l, F.bas, F.n, F.s));
  const t = M.pierre.clone(); t.map = texPierre.clone(); t.map.repeat.set(0.3, 0.33);
  maille(scene, new THREE.ExtrudeGeometry(f, { depth: 0.35, bevelEnabled: false }), t, 0, 0, FOND - 0.35);
  const cadre = ogive(F.l + 0.17, F.bas - 0.1, F.n, F.s + 0.2, THREE.Shape);
  cadre.holes.push(ogive(F.l, F.bas, F.n, F.s));
  maille(scene, new THREE.ExtrudeGeometry(cadre, { depth: 0.1, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), M.taille, 0, 0, FOND);
  boite(scene, M.taille, 2.6, 0.12, 0.34, 0, F.bas - 0.06, FOND + 0.12);
  // Meneaux en branches
  const br = [[[0, 1], [0, 2.1], [-0.12, 3], [0, 4]], [[0, 2], [-0.2, 2.5], [-0.6, 2.8], [-0.86, 3.05]], [[0, 2], [0.2, 2.5], [0.6, 2.8], [0.86, 3.05]], [[-0.03, 2.5], [0.15, 2.95], [0.35, 3.2], [0.42, 3.7]], [[-0.03, 2.6], [-0.2, 3.1], [-0.36, 3.3], [-0.42, 3.7]], [[-0.98, 1.75], [0.98, 1.75]]];
  const gs = br.map((b, i) => new THREE.TubeGeometry(b.length > 2 ? new THREE.CatmullRomCurve3(b.map(([x, y]) => new THREE.Vector3(x, y, 0))) : new THREE.LineCurve3(new THREE.Vector3(...b[0], 0), new THREE.Vector3(...b[1], 0)), 24, i ? 0.026 : 0.036, 8));
  maille(scene, mergeGeometries(gs), std({ color: 0x2b2622, roughness: 0.6, metalness: 0.4 }), 0, 0, FOND - 0.12);
  // Paysage de nuit
  const vue = toile(1024, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#0a1533"); g.addColorStop(0.6, "#2f4d8c"); g.addColorStop(1, "#8fa8d0"); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(255,255,255,${entre(0.3, 1)})`; c.beginPath(); c.arc(entre(0, w), entre(0, h * 0.6), entre(0.6, 2.4), 0, 7); c.fill(); }
    const lu = c.createRadialGradient(650, 330, 60, 650, 330, 260); lu.addColorStop(0, "rgba(225,235,255,.6)"); lu.addColorStop(1, "rgba(225,235,255,0)"); c.fillStyle = lu; c.fillRect(0, 0, w, h);
    c.fillStyle = "#fbf5dc"; c.beginPath(); c.arc(650, 330, 74, 0, 7); c.fill(); c.fillStyle = "rgba(205,195,160,.5)"; for (const [x, y, r] of [[625, 310, 15], [675, 350, 20], [660, 295, 9]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    const mont = (y, a, f, n) => { c.fillStyle = f; c.beginPath(); c.moveTo(0, h); for (let i = 0; i <= n; i++) c.lineTo(i * w / n, y - (i % 2) * a * entre(0.5, 1)); c.lineTo(w, h); c.fill(); };
    mont(760, 260, "#56709f", 9); mont(820, 180, "#374f80", 13); mont(930, 90, "#1a2747", 17);
    c.fillStyle = "#0e1630"; for (const [x, y, l2, t] of [[300, 640, 60, 80], [370, 700, 90, 0], [470, 600, 50, 90], [250, 740, 50, 50]]) { c.fillRect(x, y, l2, h - y); if (t) { c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x + l2 / 2, y - t); c.lineTo(x + l2 + 8, y); c.fill(); } }
    c.fillStyle = "#ffc65c"; for (const [x, y] of [[322, 690], [326, 760], [400, 760], [430, 800], [490, 660], [492, 740], [270, 800]]) c.fillRect(x, y, 10, 18);
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), new THREE.MeshBasicMaterial({ map: vue, fog: false, toneMapped: false }));
  p.position.set(0, 2.5, FOND - 0.9); scene.add(p);
}
// Nervures de la voûte, sous un ciel étoilé
for (const z of [FOND + 0.25, 0, 3.6]) {
  const pts = []; for (let i = 0; i <= 30; i++) { const u = i / 15 - 1; pts.push(new THREE.Vector3(u * L, 3.1 + 2.6 * (1 - Math.abs(u) ** 1.7), z)); }
  maille(scene, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.1, 8), M.taille);
}
{
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, fog: false, vertexShader: "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec3 p;void main(){float h=clamp(p.y/30.,0.,1.);gl_FragColor=vec4(mix(vec3(.05,.08,.2),vec3(.012,.018,.06),h),1.);}" }));
  scene.add(ciel);
  const pos = []; for (let i = 0; i < 700; i++) { const a = entre(0, 6.28), e = entre(0.12, 1.5); pos.push(28 * Math.cos(a) * Math.cos(e), 28 * Math.sin(e), 28 * Math.sin(a) * Math.cos(e)); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 0.11, fog: false })));
}

/* ---------- Bougies ---------- */
const flammes = [];
function flamme(parent, x, y, z, t = 1) {
  const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: texFlamme, toneMapped: false, transparent: true, depthWrite: false }));
  f.scale.set(0.045 * t, 0.09 * t, 1); f.position.set(x, y + 0.045 * t, z);
  const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: texHalo, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.65 }));
  h.scale.setScalar(0.55 * t); h.position.copy(f.position);
  parent.add(f, h); flammes.push({ f, h, t, p: alea() * 9 });
}
const geoCire = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
function bougie(parent, x, y, z, h, r = 0.028, t = 1) {
  const c = maille(parent, geoCire, M.cire, x, y + h / 2, z); c.scale.set(r * 2, h, r * 2); c.castShadow = false;
  flamme(parent, x, y + h, z, t);
}
const flottantes = [];
for (const [x, y, z] of [[-3.4, 3.5, -1.8], [-2.4, 3.95, -0.4], [-1.7, 3.3, -2.4], [-1.35, 3.9, 0.9], [1.5, 3.45, -2.1], [2.2, 4.05, -0.6], [3.3, 3.55, -1.4], [1.25, 3.75, 1], [-3.2, 3.3, 0.6], [3.3, 3.25, 0.8], [0.45, 4.3, -1.6], [-0.6, 4.45, -0.6]]) {
  const g = new THREE.Group(); g.position.set(x, y, z); bougie(g, 0, 0, 0, entre(0.2, 0.32), 0.026, 1.25); scene.add(g); flottantes.push({ g, y, p: alea() * 9 });
}

/* ---------- Livres ---------- */
const CUIRS = ["#7a2e2a", "#2e4a66", "#35563f", "#5b3a63", "#6b5320", "#24504f", "#7d4a24", "#3a3f6e"];
const hasard = (x) => [...x].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
function lignes(c, texte, large) {
  const r = [""];
  for (const m of texte.split(" ")) { const e = (r.at(-1) + " " + m).trim(); if (c.measureText(e).width > large && r.at(-1)) r.push(m); else r[r.length - 1] = e; }
  return r;
}
function dessineCouverture(c, l, x, y, w, h) {
  const n = hasard(l.titre + l.auteurs), k = w / 256, cuir = CUIRS[n % CUIRS.length];
  c.save(); c.translate(x, y); c.scale(k, h / 384);
  c.fillStyle = cuir; c.fillRect(0, 0, 256, 384);
  const g = c.createRadialGradient(128, 170, 20, 128, 190, 260); g.addColorStop(0, "rgba(255,230,180,.2)"); g.addColorStop(1, "rgba(0,0,0,.35)"); c.fillStyle = g; c.fillRect(0, 0, 256, 384);
  c.strokeStyle = "#e0bd6e"; c.lineWidth = 3; c.strokeRect(13, 13, 230, 358); c.lineWidth = 1.2; c.strokeRect(20, 20, 216, 344);
  c.textAlign = "center"; c.fillStyle = "#f6e6bf";
  let t = 38; c.font = `${t}px ${polices.titres}`; let ls = lignes(c, l.titre, 200);
  while ((ls.length > 4 || ls.some((s) => c.measureText(s).width > 204)) && t > 22) { t -= 2; c.font = `${t}px ${polices.titres}`; ls = lignes(c, l.titre, 200); }
  ls.forEach((s, i) => c.fillText(s, 128, 66 + i * t * 1.05));
  // Petit emblème doré
  c.translate(128, 262); c.strokeStyle = "#e0bd6e"; c.fillStyle = "#e0bd6e"; c.lineWidth = 3;
  const b = 5 + (n >> 4) % 6;
  if (n % 3 === 0) { c.beginPath(); for (let i = 0; i < b * 2; i++) { const r = i % 2 ? 17 : 40, a = (i * Math.PI) / b; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } c.closePath(); c.fill(); }
  else if (n % 3 === 1) { c.beginPath(); c.arc(0, 0, 36, 0, 7); c.stroke(); for (let i = 0; i < b; i++) { c.rotate(6.283 / b); c.beginPath(); c.ellipse(0, -18, 7, 17, 0, 0, 7); c.stroke(); } }
  else { c.beginPath(); c.arc(0, 0, 36, 0.6, 5.1); c.bezierCurveTo(-8, -26, -8, 26, 30, 21); c.fill(); }
  c.restore(); c.save(); c.translate(x, y); c.scale(k, h / 384);
  c.textAlign = "center"; c.fillStyle = "#f0dfb8"; c.font = "19px " + polices.texte; c.fillText(l.auteurs, 128, 346, 200); c.restore();
}

// Vraie couverture, passée par notre site (/couverture) car les autres sites interdisent
// leurs images en 3D. En attendant, ou en cas d'échec : la reliure dessinée.
const images = new Map();
function image(url) {
  if (!images.has(url)) {
    images.set(url, new Promise((ok) => {
      const i = new Image();
      i.onload = () => ok(i.naturalWidth > 5 ? i : null);
      i.onerror = () => ok(null);
      i.src = url.startsWith("data:") ? url : `/couverture?u=${encodeURIComponent(url)}`;
    }));
  }
  return images.get(url);
}
function dessineLivre(c, l, img, x, y, w, h) {
  if (img) { // recadrée au centre
    const r = Math.max(w / img.naturalWidth, h / img.naturalHeight), lw = w / r, lh = h / r;
    c.drawImage(img, (img.naturalWidth - lw) / 2, (img.naturalHeight - lh) / 2, lw, lh, x, y, w, h);
  } else dessineCouverture(c, l, x, y, w, h);
  if (l.lu) {
    const k = w / 200;
    c.save(); c.translate(x + w - 52 * k, y); c.scale(k, k);
    c.fillStyle = "#1f7a4d"; c.beginPath(); c.moveTo(0, 0); c.lineTo(38, 0); c.lineTo(38, 58); c.lineTo(19, 45); c.lineTo(0, 58); c.fill();
    c.strokeStyle = "#fff"; c.lineWidth = 5; c.beginPath(); c.moveTo(9, 21); c.lineTo(17, 30); c.lineTo(30, 11); c.stroke();
    c.restore();
  }
}
const couvertures = new Map(); // une texture par livre, gardée tant que sa couverture ne change pas
function couverture(l) {
  const cle = [l.id, l.couverture, l.titre, l.auteurs, l.lu].join("|");
  let t = couvertures.get(cle);
  if (!t) {
    t = toile(208, 312, (c) => dessineLivre(c, l, null, 0, 0, 208, 312));
    couvertures.set(cle, t);
    if (l.couverture) image(l.couverture).then((i) => { if (i && couvertures.get(cle) === t) { dessineLivre(t.image.getContext("2d"), l, i, 0, 0, 208, 312); t.needsUpdate = true; reveiller(); } });
  }
  t.userData.vu = passage;
  return t;
}
let passage = 0;

let cliquables = [];
const HL = 0.4, LL = 0.268;
const geoCorps = new THREE.BoxGeometry(LL - 0.006, HL - 0.008, 0.042);
const geoFace = new THREE.PlaneGeometry(LL, HL);
function livre(parent, l, x, y, z, vue) {
  const g = new THREE.Group();
  g.position.set(x, y + HL / 2, z); g.rotation.x = -0.09; parent.add(g);
  const corps = new THREE.Mesh(geoCorps, M.pages); corps.castShadow = true; g.add(corps);
  const f = new THREE.Mesh(geoFace, jetable(std({ map: couverture(l), roughness: 0.55 }))); f.position.z = 0.0225; f.receiveShadow = true; g.add(f);
  f.userData = { type: "livre", id: l.id, vue, z, groupe: g }; cliquables.push(f);
}

/* ---------- Bibliothèques ---------- */
const LB = 2.36, PB = 0.42, HR = 0.62, BASE = 0.34;
let jetables = [];
const jetable = (x) => { jetables.push(x); return x; };
function plaque(nom) {
  const t = toile(512, 96, (c) => {
    const g = c.createLinearGradient(0, 0, 512, 96); g.addColorStop(0, "#f2dc9f"); g.addColorStop(0.55, "#c1963f"); g.addColorStop(1, "#e3c272"); c.fillStyle = g; c.fillRect(0, 0, 512, 96);
    c.strokeStyle = "#6d4d17"; c.lineWidth = 4; c.strokeRect(8, 8, 496, 80); c.fillStyle = "#2a1804"; c.textAlign = "center"; c.font = "54px " + polices.titres; c.fillText(nom, 256, 66, 440);
    for (const x of [26, 486]) { c.beginPath(); c.arc(x, 48, 6, 0, 7); c.fill(); }
  });
  return std({ map: t, metalness: 0.05, roughness: 0.85, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.05 });
}
const verre = (coul) => std({ color: coul, transparent: true, opacity: 0.75, roughness: 0.08, metalness: 0.1, emissive: coul, emissiveIntensity: 0.25 });
const OBJETS = [
  (g) => { maille(g, new THREE.SphereGeometry(0.1, 28, 20), std({ color: 0x6f8fe0, roughness: 0.05, metalness: 0.35, emissive: 0x2338a0, emissiveIntensity: 0.9 }), 0, 0.15, 0); maille(g, tour([[0.09, 0], [0.09, 0.02], [0.05, 0.045], [0.07, 0.07]]), M.laiton); },
  (g) => { for (const [x, r, h, c] of [[-0.09, 0.065, 0.2, 0x3fbf90], [0.07, 0.055, 0.25, 0xa050c8]]) { maille(g, tour([[0, 0], [r, 0.005], [r * 1.1, r], [r * 0.5, h * 0.62], [r * 0.32, h * 0.7], [r * 0.32, h]]), verre(c), x, 0, 0); maille(g, new THREE.CylinderGeometry(r * 0.32, r * 0.28, 0.035, 12), M.bois, x, h + 0.01, 0); } },
  (g) => { bougie(g, -0.09, 0, 0, 0.13); bougie(g, 0, 0, 0.03, 0.21); bougie(g, 0.09, 0, 0, 0.09); },
  (g) => { for (const y of [0, 0.28]) maille(g, new THREE.CylinderGeometry(0.085, 0.085, 0.022, 20), M.bois, 0, y + 0.011, 0); maille(g, tour([[0.06, 0.02], [0.062, 0.07], [0.008, 0.15], [0.062, 0.23], [0.06, 0.28]]), verre(0xe8d9b0)); maille(g, new THREE.ConeGeometry(0.05, 0.08, 18), std({ color: 0xe8b84c }), 0, 0.065, 0); for (let i = 0; i < 3; i++) maille(g, new THREE.CylinderGeometry(0.007, 0.007, 0.27, 8), M.laiton, Math.cos(i * 2.1) * 0.074, 0.15, Math.sin(i * 2.1) * 0.074); },
  (g) => { maille(g, tour([[0.08, 0], [0.08, 0.015], [0.015, 0.03], [0.015, 0.09]]), M.laiton); maille(g, new THREE.SphereGeometry(0.085, 24, 18), std({ color: 0x3f6f86, roughness: 0.5 }), 0, 0.185, 0); for (const r of [[0, 0, 0], [1.2, 0.4, 0], [1.57, 0, 0]]) maille(g, new THREE.TorusGeometry(0.115, 0.005, 8, 40), M.laiton, 0, 0.185, 0).rotation.set(...r); },
];
const geoArche = (() => {
  const f = new THREE.Shape(); f.moveTo(-0.5, 0); f.lineTo(-0.5, 0.1); f.quadraticCurveTo(-0.16, 0.16, 0, 0.5); f.quadraticCurveTo(0.16, 0.16, 0.5, 0.1); f.lineTo(0.5, 0);
  const t = new THREE.Path(); t.moveTo(-0.27, 0.06); t.quadraticCurveTo(-0.1, 0.12, 0, 0.34); t.quadraticCurveTo(0.1, 0.12, 0.27, 0.06); f.holes.push(t);
  return new THREE.ExtrudeGeometry(f, { depth: 0.08, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
})();

const contenu = new THREE.Group(); scene.add(contenu);
let vues = [];
const geoBoule = new THREE.SphereGeometry(0.035, 14, 10), geoPlaque = new THREE.PlaneGeometry(0.62, 0.116);
const modeles = OBJETS.map((f) => { const g = new THREE.Group(); f(g); return g; });

// `rangees` : [{ nom, id, livres }], une par planche, de haut en bas. `nom` vide = suite de l'étagère.
function bibliotheque(x, z, angle, rangees, n0) {
  const NR = rangees.length;
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = angle; contenu.add(g);
  const H = BASE + NR * HR;
  boite(g, M.sombre, LB, H, 0.04, 0, H / 2, -PB / 2);
  boite(g, M.bois, LB + 0.24, BASE - 0.04, PB + 0.1, 0, (BASE - 0.04) / 2, 0);
  for (const i of [-1, 0, 1]) boite(g, M.sombre, LB / 3 - 0.1, BASE - 0.16, 0.02, i * LB / 3, (BASE - 0.04) / 2, PB / 2 + 0.05, false);
  const colonne = jetable(tour([[0.07, BASE], [0.07, BASE + 0.08], [0.045, BASE + 0.13], [0.05, H / 2], [0.042, H - 0.16], [0.07, H - 0.1], [0.07, H]], 18));
  for (const c of [-1, 1]) {
    boite(g, M.bois, 0.08, H, PB, c * (LB / 2 + 0.02), H / 2, 0);
    maille(g, colonne, M.bois, c * (LB / 2 + 0.04), 0, PB / 2);
  }
  boite(g, M.bois, LB + 0.3, 0.12, PB + 0.14, 0, H + 0.06, 0);
  for (let i = 0; i < 3; i++) { const a = maille(g, geoArche, M.bois, (i - 1) * 0.87, H + 0.12, PB / 2 - 0.05); a.scale.set(0.87, 0.95, 1); maille(g, geoBoule, M.laiton, (i - 1) * 0.87, H + 0.62, PB / 2 - 0.01); }
  const vue = { x, z, H, n: new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)), oeil: new THREE.Vector3(), cible: new THREE.Vector3(x, H / 2 + 0.2, z) };
  vues.push(vue);
  rangees.forEach((e, i) => {
    const r = NR - 1 - i, y = BASE + r * HR;
    boite(g, M.bois, LB, 0.05, PB - 0.02, 0, y - 0.025, 0.01);
    if (e?.nom) {
      const mat = jetable(plaque(e.nom)); jetable(mat.map);
      const p = maille(g, geoPlaque, mat, 0, y - 0.03 - (r ? 0 : 0.03), PB / 2 + (r ? 0.012 : 0.062)); p.castShadow = false;
      { p.userData = { type: "etagere", id: e.id, vue }; cliquables.push(p); }
    }
    const total = e?.livres.length || 0, pas = 0.318;
    for (let k = 0; k < total; k++) livre(g, e.livres[k], -LB / 2 + 0.226 + k * pas, y + 0.002, 0.02, vue);
    const libre = Math.floor((LB - total * pas) / 0.5);
    for (let k = 0; k < Math.min(libre, 4); k++) {
      const o = modeles[(n0 * 5 + i * 3 + k * 2) % modeles.length].clone();
      o.position.set(LB / 2 - 0.25 - k * (total ? 0.45 : 0.56), y, 0.02); o.rotation.y = ((i * 7 + k * 5 + n0) % 10) / 10 - 0.5; g.add(o);
    }
  });
  const zone = new THREE.Mesh(G, invisible); zone.scale.set(LB, H, 0.1);
  zone.position.set(0, H / 2, -0.1); zone.userData = { type: "meuble", vue }; g.add(zone); cliquables.push(zone);
}
const invisible = new THREE.MeshBasicMaterial({ visible: false });

/* ---------- Les deux tables rondes, au premier plan ---------- */
const TZ = 2.15, TY = 0.8;
const texPlateau = toile(512, 512, (c, w, h) => { veines(c, w, h, "#855a37", "40,18,8", 260); c.strokeStyle = "#d6a65a"; c.lineWidth = 5; for (const r of [226, 214]) { c.beginPath(); c.arc(256, 256, r, 0, 7); c.stroke(); } c.save(); c.translate(256, 256); for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); c.beginPath(); c.ellipse(0, -188, 7, 18, 0, 0, 7); c.stroke(); } c.restore(); });
function gueridon() {
  const table = new THREE.Group(); scene.add(table);
  const p = maille(table, new THREE.CircleGeometry(0.76, 72), std({ map: texPlateau, roughness: 0.28 }), 0, TY + 0.001, 0); p.rotation.x = -Math.PI / 2;
  maille(table, tour([[0, TY - 0.09], [0.6, TY - 0.09], [0.68, TY - 0.06], [0.78, TY - 0.045], [0.79, TY - 0.015], [0.76, TY]], 72), M.bois);
  maille(table, tour([[0.2, TY - 0.09], [0.12, TY - 0.14], [0.06, 0.58], [0.13, 0.42], [0.14, 0.34], [0.07, 0.24], [0.11, 0.16], [0, 0.14]]), M.bois);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.CatmullRomCurve3([[0.05, 0.24], [0.2, 0.25], [0.34, 0.1], [0.5, 0.045]].map(([a, b]) => new THREE.Vector3(a, b, 0)));
    const j = maille(table, new THREE.TubeGeometry(c, 20, 0.04, 10), M.bois); j.rotation.y = i * 2.094 + 0.52;
    maille(j, new THREE.SphereGeometry(0.055, 16, 12), M.laiton, 0.52, 0.05, 0).castShadow = false;
  }
  return table;
}
// Un seul grand tapis blanc à poils longs, sous les deux tables. Les poils sont une pile de
// couches de plus en plus clairsemées ; `alphaMap` donne la longueur de chaque poil.
const tapis = new THREE.Group(); scene.add(tapis);
{
  // Contour d'une peau de mouton couchée : demi-largeur 1, demi-profondeur 1 (voir taille())
  const bord = [[-1, 0.1], [-0.93, 0.5], [-0.98, 0.84], [-0.78, 0.98], [-0.56, 0.78], [-0.28, 0.9], [0, 0.8], [0.28, 0.9], [0.54, 0.78], [0.78, 0.98], [0.98, 0.82], [0.9, 0.46], [1, 0.05], [0.9, -0.36], [0.99, -0.76], [0.76, -0.97], [0.52, -0.76], [0.26, -0.9], [0, -0.8], [-0.28, -0.92], [-0.55, -0.77], [-0.8, -0.96], [-0.97, -0.72], [-0.9, -0.34]];
  const courbe = new THREE.CatmullRomCurve3(bord.map(([x, y]) => new THREE.Vector3(x, y, 0)), true);
  const geo = new THREE.ShapeGeometry(new THREE.Shape(courbe.getPoints(220).map((p) => new THREE.Vector2(p.x, p.y))));
  const poils = toile(512, 512, (c) => {
    c.fillStyle = "#000"; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 15000; i++) {
      const v = Math.round(255 * Math.sqrt(alea())), x = entre(0, 512), y = entre(0, 512), a = entre(0, 6.28);
      c.strokeStyle = `rgb(${v},${v},${v})`; c.lineWidth = entre(1.5, 3); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); c.stroke();
    }
  }, [3.2, 2]);
  poils.colorSpace = THREE.NoColorSpace;
  const teinte = toile(512, 512, (c) => { // mèches légèrement crème
    c.fillStyle = "#fffdf8"; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 170; i++) { const x = entre(0, 512), y = entre(0, 512), r = entre(14, 60), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(205,184,150,${entre(0.08, 0.3)})`); g.addColorStop(1, "rgba(205,184,150,0)"); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  }, [0.5, 0.5]);
  teinte.offset.set(0.5, 0.5);
  const N = 14;
  for (let i = 0; i < N; i++) {
    const h = i / (N - 1), clair = 0.42 + 0.58 * h;
    const couche = maille(tapis, geo, std({ map: teinte, color: new THREE.Color(clair, clair * 0.985, clair * 0.95), roughness: 1, alphaMap: i ? poils : null, alphaTest: i ? 0.12 + h * 0.78 : 0 }), 0, 0.006 + h * 0.05, 0);
    couche.rotation.x = -Math.PI / 2; couche.scale.setScalar(1 - h * h * 0.012); couche.castShadow = false;
  }
}
const tableLiseuse = gueridon(), tablePile = gueridon();
function chandelier(table, x, z) {
  const ch = new THREE.Group(); ch.position.set(x, TY, z); table.add(ch);
  maille(ch, tour([[0, 0], [0.085, 0], [0.09, 0.012], [0.025, 0.03], [0.018, 0.1], [0.04, 0.115], [0.042, 0.13], [0, 0.13]]), M.laiton); bougie(ch, 0, 0.13, 0, 0.17, 0.02, 1.1);
}
chandelier(tableLiseuse, -0.46, -0.05); chandelier(tablePile, 0.48, -0.08);
function zone(type, parent, w, h, d, x, y, z, vue) { // volume invisible à cliquer, plus facile à viser
  const m = new THREE.Mesh(G, invisible); m.scale.set(w, h, d); m.position.set(x, y, z); m.userData = { type, vue }; parent.add(m);
  return m;
}
const etiquette = (parent, nom) => { const p = maille(parent, new THREE.PlaneGeometry(0.44, 0.083), plaque(nom), 0, TY + 0.038, 0.6); p.rotation.x = -0.5; p.castShadow = false; };
etiquette(tableLiseuse, "Ebooks"); etiquette(tablePile, "Pile à lire");

const liseuse = new THREE.Group(); liseuse.position.set(0, TY, 0.02); liseuse.rotation.x = -0.12; tableLiseuse.add(liseuse);
const EW = 0.33, EH = 0.46;
const texEcran = toile(768, 1070, () => {});
function dessineEcran(ebooks) {
  const c = texEcran.image.getContext("2d"), w = 768, h = 1070;
  c.fillStyle = "#f3f0e6"; c.fillRect(0, 0, w, h); c.fillStyle = "#1b1b1b"; c.font = `62px ${polices.titres}`; c.fillText("Mes ebooks", 44, 88);
  c.textAlign = "right"; c.font = `30px ${polices.texte}`; c.fillText(String(ebooks.length), w - 44, 84); c.textAlign = "left"; c.fillRect(44, 112, w - 88, 3);
  for (let i = 0; i < 9; i++) {
    const x = 44 + (i % 3) * 236, y = 142 + Math.floor(i / 3) * 306, l = ebooks[i];
    if (!l) { c.fillStyle = "#dedace"; c.fillRect(x, y, 208, 284); continue; }
    dessineLivre(c, l, null, x, y, 208, 284);
    const p = passage;
    if (l.couverture) image(l.couverture).then((img) => { if (img && p === passage) { dessineLivre(c, l, img, x, y, 208, 284); texEcran.needsUpdate = true; reveiller(); } });
  }
  texEcran.needsUpdate = true;
}
{
  maille(liseuse, new RoundedBoxGeometry(EW + 0.05, EH + 0.09, 0.022, 5, 0.018), M.noir, 0, EH / 2 + 0.085, 0);
  const e = new THREE.Mesh(new THREE.PlaneGeometry(EW, EH), new THREE.MeshBasicMaterial({ map: texEcran, toneMapped: false, color: 0xf2ead8 })); e.position.set(0, EH / 2 + 0.1, 0.0125);
  liseuse.add(e);
  const b = maille(liseuse, new THREE.TorusGeometry(0.011, 0.0018, 8, 24), M.laiton, 0, 0.068, 0.012); b.scale.x = 1.8;
  maille(liseuse, tour([[0, 0], [0.17, 0], [0.17, 0.014], [0.12, 0.03], [0.05, 0.042], [0, 0.042]]), M.laiton, 0, -0.002, -0.02).scale.z = 0.62;
  for (const c of [-1, 1]) maille(liseuse, new THREE.TorusGeometry(0.035, 0.007, 10, 24, Math.PI), M.laiton, c * 0.15, 0.04, 0.015).rotation.z = Math.PI + c * 0.3;
}
{ // Tasse de thé près de la liseuse, encrier et plume près de la pile
  const ta = new THREE.Group(); ta.position.set(0.46, TY, 0.05); tableLiseuse.add(ta);
  maille(ta, tour([[0, 0.008], [0.075, 0.012], [0.08, 0.02], [0.03, 0.02], [0.045, 0.04], [0.055, 0.09], [0.05, 0.09], [0.04, 0.045], [0, 0.03]]), std({ color: 0xe9dcc0, roughness: 0.25, side: THREE.DoubleSide }));
  const the = maille(ta, new THREE.CircleGeometry(0.05, 24), std({ color: 0x5a2c10, roughness: 0.1 }), 0, 0.078, 0); the.rotation.x = -Math.PI / 2;
  maille(ta, new THREE.TorusGeometry(0.022, 0.005, 8, 20), std({ color: 0xe9dcc0 }), 0.066, 0.052, 0);
  const en = new THREE.Group(); en.position.set(-0.46, TY, 0.1); tablePile.add(en);
  maille(en, tour([[0, 0], [0.045, 0], [0.05, 0.03], [0.022, 0.055], [0.026, 0.065]]), std({ color: 0x1e2a55, roughness: 0.12, metalness: 0.2 }));
  const pl = new THREE.Shape(); pl.moveTo(0, 0); pl.quadraticCurveTo(-0.05, 0.13, 0.015, 0.27); pl.quadraticCurveTo(0.045, 0.13, 0, 0);
  maille(en, new THREE.ShapeGeometry(pl, 16), std({ color: 0xf0ead8, side: THREE.DoubleSide, roughness: 0.9 }), 0, 0.045, 0).rotation.set(-0.15, 0.4, 0.3);
}

// Pile à lire : livres couchés, le prochain au sommet
const pile = new THREE.Group(); pile.position.set(0, TY, -0.02); tablePile.add(pile);
const EP = 0.056, PILE_MAX = 9;
function dressePile(livres) {
  pile.clear();
  const montres = livres.slice(0, PILE_MAX);
  montres.forEach((l, i) => {
    const n = hasard(l.titre), y = (montres.length - 1 - i) * EP + EP / 2, cuir = CUIRS[n % CUIRS.length];
    const g = new THREE.Group(); g.position.set(((n >> 3) % 7 - 3) * 0.006, y, 0); g.rotation.y = ((n >> 5) % 9 - 4) * 0.022; pile.add(g);
    const w = 0.46 + ((n >> 7) % 4) * 0.012;
    boite(g, M.pages, w - 0.012, EP - 0.014, 0.28, 0, 0, -0.006);
    const plat = jetable(std({ color: cuir, roughness: 0.6 }));
    for (const s of [-1, 1]) boite(g, plat, w, 0.006, 0.3, 0, s * (EP / 2 - 0.004), 0);
    const t = jetable(toile(640, 72, (c) => {
      c.fillStyle = cuir; c.fillRect(0, 0, 640, 72);
      const d = c.createLinearGradient(0, 0, 0, 72); d.addColorStop(0, "rgba(255,255,255,.18)"); d.addColorStop(0.4, "rgba(255,255,255,0)"); d.addColorStop(1, "rgba(0,0,0,.35)"); c.fillStyle = d; c.fillRect(0, 0, 640, 72);
      c.fillStyle = "#e0bd6e"; for (const x of [22, 32, 604, 614]) c.fillRect(x, 0, 4, 72);
      c.fillStyle = "#f8ecca"; c.textAlign = "center"; c.font = `42px ${polices.titres}`;
      let s = l.titre; while (c.measureText(s).width > 540 && s.length > 4) s = s.replace(/…$/, "").slice(0, -1).trimEnd() + "…";
      c.fillText(s, 320, 50);
    }));
    const dos = new THREE.Mesh(jetable(new THREE.PlaneGeometry(w, EP - 0.002)), jetable(std({ map: t, roughness: 0.55 }))); dos.position.z = 0.151; g.add(dos);
  });
}

// Wishlist : une affiche clouée au mur du fond, à droite de la fenêtre
const affiche = new THREE.Group(); affiche.position.set(1.87, 2.02, FOND + 0.03); scene.add(affiche);
const TA = [1.14, 1.7];
const texAffiche = toile(800, 1193, () => {});
{
  const geo = new THREE.PlaneGeometry(...TA, 12, 18), p = geo.attributes.position; // le papier rebique dans les coins
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / TA[0] * 2, y = p.getY(i) / TA[1] * 2; p.setZ(i, 0.07 * Math.max(0, Math.abs(x) + Math.abs(y) - 1.45) ** 2 * (y < 0 ? 2.4 : 1) + 0.006); }
  geo.computeVertexNormals();
  maille(affiche, geo, std({ map: texAffiche, transparent: true, alphaTest: 0.4, roughness: 0.95, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: texAffiche, emissiveIntensity: 0.22 }));
  for (const [x, y] of [[-0.5, 0.78], [0.5, 0.78], [-0.5, -0.76], [0.5, -0.76]]) maille(affiche, new THREE.SphereGeometry(0.017, 14, 10), M.laiton, x, y, 0.02);
}
function dessineAffiche(souhaits) {
  const c = texAffiche.image.getContext("2d"), w = 800, h = 1193, m = w / 2;
  graine = 11;
  c.clearRect(0, 0, w, h); c.save(); c.beginPath(); // bords un peu déchirés
  for (let i = 0; i <= 24; i++) c.lineTo(i * w / 24, entre(1, 9)); for (let i = 1; i <= 34; i++) c.lineTo(w - entre(1, 9), i * h / 34);
  for (let i = 23; i >= 0; i--) c.lineTo(i * w / 24, h - entre(1, 9)); for (let i = 33; i > 0; i--) c.lineTo(entre(1, 9), i * h / 34);
  c.clip(); c.fillStyle = "#ead9b0"; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(110,72,26,${entre(0.02, 0.08)})`; c.beginPath(); c.arc(entre(0, w), entre(0, h), entre(1, 11), 0, 7); c.fill(); }
  c.fillStyle = "rgba(120,78,28,.13)"; c.fillRect(0, h / 2 - 2, w, 4); c.fillRect(m - 2, 0, 4, h); // traces de pliure
  const g = c.createRadialGradient(m, h / 2, 330, m, h / 2, 780); g.addColorStop(0, "rgba(120,78,28,0)"); g.addColorStop(1, "rgba(110,66,20,.6)"); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = "#5b2a1c"; c.lineWidth = 7; c.strokeRect(36, 36, w - 72, h - 72); c.lineWidth = 2; c.strokeRect(50, 50, w - 100, h - 100);
  c.textAlign = "center"; c.fillStyle = "#5b2018"; c.font = `150px ${polices.titres}`; c.fillText("Wishlist", m, 192, w - 130);
  c.fillStyle = "#3a2712"; c.font = `46px ${polices.texte}`; c.fillText("Livres activement recherchés", m, 256, w - 140);
  c.fillStyle = "#5b2a1c"; c.fillRect(110, 284, w - 220, 3);
  const LC = 232, HC = 330, montres = souhaits.slice(0, 4), p = passage;
  for (let i = 0; i < 4; i++) {
    const l = montres[i], seul = montres.length % 2 && i === montres.length - 1;
    if (!l && souhaits.length) break;
    const x = (seul ? m : m + (i % 2 ? 160 : -160)) - LC / 2, y = 312 + Math.floor(i / 2) * 402;
    if (!l) { // rien de noté : cadres à remplir
      c.strokeStyle = "rgba(91,42,28,.6)"; c.lineWidth = 4; c.setLineDash([16, 12]); c.strokeRect(x, y, LC, HC); c.setLineDash([]);
      c.fillStyle = "rgba(91,42,28,.55)"; c.font = `170px ${polices.titres}`; c.fillText("?", x + LC / 2, y + 222);
      continue;
    }
    c.save(); c.shadowColor = "rgba(40,20,5,.6)"; c.shadowBlur = 14; c.shadowOffsetY = 6; c.fillStyle = "#000"; c.fillRect(x, y, LC, HC); c.restore();
    dessineLivre(c, l, null, x, y, LC, HC);
    c.textAlign = "center"; c.fillStyle = "#3a2712"; c.font = `34px ${polices.texte}`;
    let t = l.titre; while (c.measureText(t).width > 300 && t.length > 4) t = t.replace(/…$/, "").slice(0, -1).trimEnd() + "…";
    c.fillText(t, x + LC / 2, y + HC + 40);
    if (l.couverture) image(l.couverture).then((img) => { if (img && p === passage) { dessineLivre(c, l, img, x, y, LC, HC); texAffiche.needsUpdate = true; reveiller(); } });
  }
  c.restore();
  const reste = souhaits.length - montres.length;
  if (reste) { c.textAlign = "center"; c.fillStyle = "#5b2018"; c.font = `44px ${polices.titres}`; c.fillText(`et ${reste} autre${reste > 1 ? "s" : ""}`, m, 1126); }
  texAffiche.needsUpdate = true;
}

/* ---------- Lumières ---------- */
scene.add(new THREE.HemisphereLight(0x8494c4, 0x4a3524, 1.25));
const lustre = new THREE.SpotLight(0xffe0b4, 46, 14, 0.95, 0.7, 1.7); lustre.position.set(0.5, 4.7, 2.7); lustre.target.position.set(0, 0.6, 0.7);
lustre.castShadow = true; lustre.shadow.mapSize.set(2048, 2048); lustre.shadow.bias = -0.0004; lustre.shadow.normalBias = 0.02; lustre.shadow.radius = 5; scene.add(lustre, lustre.target);
const feux = [[-2.9, 2.6, -1.2, 9.5], [2.9, 2.6, -1.2, 9.5], [-1.2, 1.35, 2.15, 1.6]].map(([x, y, z, i]) => { const l = new THREE.PointLight(0xffc993, i, 8, 1.7); l.position.set(x, y, z); l.userData.i = i; scene.add(l); return l; });
const lune = new THREE.SpotLight(0x8fb0ff, 14, 12, 0.6, 0.8, 1.4); lune.position.set(1.2, 4, FOND - 0.6); lune.target.position.set(-0.5, 0, 0.6); scene.add(lune, lune.target);
const lueur = new THREE.PointLight(0xfff0d0, 0.5, 1.6, 2); lueur.position.set(-0.95, TY + 0.4, TZ + 0.35); scene.add(lueur);
{ // Rayon de lune et poussière
  const g = new THREE.PlaneGeometry(1.7, 5.2);
  const t = toile(128, 256, (c) => { const v = c.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, "rgba(150,185,255,.5)"); v.addColorStop(1, "rgba(150,185,255,0)"); c.fillStyle = v; c.fillRect(0, 0, 128, 256); c.globalCompositeOperation = "destination-in"; const u = c.createLinearGradient(0, 0, 128, 0); u.addColorStop(0, "transparent"); u.addColorStop(0.5, "#000"); u.addColorStop(1, "transparent"); c.fillStyle = u; c.fillRect(0, 0, 128, 256); });
  for (const x of [-0.25, 0.3]) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0.33, fog: false })); m.position.set(x, 1.75, FOND + 1.75); m.rotation.x = -0.85; scene.add(m); }
}
const pous = new Float32Array(260 * 3).map((_, i) => [entre(-3.5, 3.5), entre(0.3, 3.6), entre(-3, 3)][i % 3]);
const poussiere = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pous, 3)), new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.012, transparent: true, opacity: 0.55, depthWrite: false }));
scene.add(poussiere);


/* ---------- Caméra et interactions ---------- */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const accueil = { oeil: V(), cible: V() };
const vueLiseuse = { oeil: V(), cible: V() }, vuePile = { oeil: V(), cible: V() }, vueEnvies = { oeil: V(), cible: V() };
const fixes = [
  zone("liseuse", tableLiseuse, 0.44, 0.62, 0.2, 0, TY + 0.31, 0.02, vueLiseuse), zone("liseuse", tableLiseuse, 1.5, 0.12, 1.5, 0, TY - 0.03, 0, vueLiseuse),
  zone("pal", tablePile, 0.62, 0.55, 0.4, 0, TY + 0.27, 0, vuePile), zone("pal", tablePile, 1.5, 0.12, 1.5, 0, TY - 0.03, 0, vuePile),
  zone("wishlist", affiche, ...TA, 0.1, 0, 0, 0, vueEnvies),
];
let but = accueil, tourne = 0;
const oeil = V(), cible = V(), souris = new THREE.Vector2(), doux = new THREE.Vector2();
function taille() {
  const w = cadre.clientWidth, h = cadre.clientHeight;
  if (!w || !h) return;
  const r = w / h, haut = r < 1;
  rendu.setSize(w, h); camera.aspect = r;
  camera.fov = haut ? 58 : 49; camera.updateProjectionMatrix();
  // En portrait, les tables se rapprochent et rapetissent pour rester toutes les deux à l'écran
  const e = haut ? THREE.MathUtils.clamp(r * 1.18, 0.5, 0.86) : THREE.MathUtils.clamp(r * 0.62, 0.72, 0.92);
  const x = haut ? e * 0.86 : THREE.MathUtils.clamp(r * 0.66, 0.78, 1.25);
  for (const [t, c] of [[tableLiseuse, -1], [tablePile, 1]]) { t.scale.setScalar(e); t.position.set(c * x, 0, TZ + (haut ? 0.15 : 0)); t.rotation.y = -c * (haut ? 0.12 : 0.2); }
  tapis.position.set(0, 0, haut ? 1.75 : 1.65); tapis.scale.set(x + e * 1.2, 1, haut ? 1.65 : 1.75);
  affiche.position.x = haut ? 1.76 : 1.87;
  accueil.oeil.set(0, haut ? 1.95 : 1.8, haut ? 5.3 : 4.9); accueil.cible.set(0, haut ? 1.02 : 1.27, 0);
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  for (const v of vues) v.oeil.copy(v.cible).addScaledVector(v.n, Math.max((v.H + 0.75) / 2 / tan, 1.36 / tan / r) + PB / 2);
  const pres = (v, o, y, dy, l, hh) => { v.cible.set(0, y, 0).applyMatrix4(o.matrixWorld); const d = Math.max(hh / tan, l / tan / r) * o.scale.x; v.oeil.set(0, 0, 1).applyQuaternion(o.quaternion).setY(0).normalize().multiplyScalar(d).add(v.cible); v.oeil.y += dy; };
  for (const o of [tableLiseuse, tablePile, affiche]) o.updateMatrixWorld();
  pres(vueLiseuse, tableLiseuse, TY + 0.33, 0.1, 0.3, 0.36); pres(vuePile, tablePile, TY + 0.25, 0.22, 0.36, 0.42); pres(vueEnvies, affiche, 0, 0, 0.72, 1.02);
  rendu.shadowMap.needsUpdate = true;
  reveiller();
}
const surveille = new ResizeObserver(taille); surveille.observe(cadre);

let attente = null;
function aller(v) {
  but = v; tourne = 0; clearTimeout(attente); choisi = null;
  surVue({ accueil: v === accueil, meuble: vues.indexOf(v), meubles: vues.length });
  reveiller();
}
// S'approche d'un objet, puis signale le clic une fois devant.
function approcher(v, type) {
  aller(v);
  attente = setTimeout(() => surClic({ type }), calme ? 0 : 750);
}

const rayon = new THREE.Raycaster();
function viser(e) {
  const b = el.getBoundingClientRect();
  rayon.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera);
  return rayon.intersectObjects([...fixes, ...cliquables], false)[0]?.object;
}
let prise = null, survole = null, choisi = null;
const fin = new AbortController(), ecoute = { signal: fin.signal };
// L'appareil peut couper la 3D en route (mémoire, mise en veille). Il la rend souvent aussitôt.
let coupure = 0;
el.addEventListener("webglcontextlost", (e) => { e.preventDefault(); clearTimeout(coupure); coupure = setTimeout(() => { if (!fin.signal.aborted) surPanne("coupee"); }, 4000); }, ecoute);
el.addEventListener("webglcontextrestored", () => { clearTimeout(coupure); rendu.shadowMap.needsUpdate = true; reveiller(); }, ecoute);
el.addEventListener("pointerdown", (e) => { prise = { x: e.clientX, y: e.clientY, t: tourne, bouge: false }; el.setPointerCapture(e.pointerId); }, ecoute);
el.addEventListener("pointermove", (e) => {
  souris.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  if (prise) {
    const d = e.clientX - prise.x;
    if (Math.abs(d) + Math.abs(e.clientY - prise.y) > 8) prise.bouge = true;
    if (prise.bouge && but === accueil) { const m = vues.length > 4 ? 2.2 : 1.1; tourne = THREE.MathUtils.clamp(prise.t + d * 0.0032, -m, m); }
    return;
  }
  const o = viser(e);
  survole = o?.userData.type === "livre" && o.userData.vue === but ? o : null;
  el.style.cursor = o && !(o.userData.type === "meuble" && o.userData.vue === but) ? "pointer" : "grab";
}, ecoute);
el.addEventListener("pointercancel", () => { prise = null; }, ecoute);
el.addEventListener("pointerup", (e) => {
  const p = prise; prise = null;
  if (!p || p.bouge) return;
  const o = viser(e); if (!o) return;
  const u = o.userData;
  if (["liseuse", "pal", "wishlist"].includes(u.type)) approcher(u.vue, u.type);
  else if (but !== u.vue) aller(u.vue);
  else if (u.type === "livre") { choisi = o; clearTimeout(attente); attente = setTimeout(() => surClic({ type: "livre", id: u.id }), calme ? 0 : 320); }
  else if (u.type === "etagere") surClic({ type: "etagere", id: u.id });
}, ecoute);

const Y = V(0, 1, 0), but2 = V(), cib2 = V();
let avant = 0, boucle = 0, enPause = false, lentes = 0, mesures = 0;
function image3d(t) {
  boucle = 0;
  const ecart = avant ? t - avant : 16, dt = Math.min(0.05, ecart / 1000), s = t / 1000; avant = t;
  // Appareil trop lent : on dessine moins de points
  if (++mesures > 20 && mesures < 200 && ecart < 500) { if (ecart > 38) lentes++; if (lentes === 40 && rendu.getPixelRatio() > 1) rendu.setPixelRatio(1); }
  const k = calme ? 1 : 1 - Math.exp(-dt * 3.6);
  doux.lerp(souris, calme ? 0 : 1 - Math.exp(-dt * 3));
  but2.copy(but.oeil); cib2.copy(but.cible);
  if (but === accueil && tourne) cib2.sub(but2).applyAxisAngle(Y, tourne).add(but2);
  const a = but === accueil ? 0.3 : 0.05;
  but2.x += doux.x * a; but2.y -= doux.y * a * 0.35;
  oeil.lerp(but2, k); cible.lerp(cib2, k);
  camera.position.copy(oeil); camera.lookAt(cible);
  if (!calme) {
    for (const { f, h, t: g, p } of flammes) { const v = Math.sin(s * 9 + p) * 0.5 + Math.sin(s * 23 + p * 3) * 0.3; f.scale.set(0.045 * g * (1 - v * 0.08), 0.09 * g * (1 + v * 0.12), 1); h.material.opacity = 0.6 + v * 0.1; }
    for (const { g, y, p } of flottantes) g.position.y = y + Math.sin(s * 0.7 + p) * 0.06;
    feux.forEach((l, i) => { l.intensity = l.userData.i * (1 + Math.sin(s * 7 + i * 4) * 0.04 + Math.sin(s * 17 + i) * 0.03); });
    poussiere.rotation.y = Math.sin(s * 0.05) * 0.2; poussiere.position.y = Math.sin(s * 0.13) * 0.12;
  }
  for (const m of cliquables) if (m.userData.type === "livre") { const g = m.userData.groupe, z = m.userData.z + (m === choisi ? 0.24 : m === survole ? 0.1 : 0); if (Math.abs(g.position.z - z) > 0.0005) g.position.z += (z - g.position.z) * (calme ? 1 : Math.min(1, dt * 9)); }
  rendu.render(scene, camera);
  if (!enPause) reveiller();
}
// Demande une image ; la boucle continue seule tant qu'on n'est pas en pause.
function reveiller() { boucle ||= requestAnimationFrame(image3d); }

const PLACES = [[-2.72, FOND + 0.3, 0], [3.76, FOND + 0.3, 0], [-L + 0.3, -1, Math.PI / 2], [L - 0.3, -1, -Math.PI / 2], [-L + 0.3, 1.85, Math.PI / 2], [L - 0.3, 1.85, -Math.PI / 2], [-L + 0.3, 4.7, Math.PI / 2], [L - 0.3, 4.7, -Math.PI / 2]];
let premiere = true;
return {
  // `rayons` : [{ id, nom, livres }]. Renvoie le nombre de livres qui n'ont pas trouvé de place.
  remplir({ rayons, ebooks, pile: aLire, souhaits }) {
    const rangees = rayons.flatMap(({ id, nom, livres }) => Array.from({ length: Math.max(1, Math.ceil(livres.length / PAR_RANGEE)) }, (_, i) => ({ id, nom: i ? "" : nom, livres: livres.slice(i * PAR_RANGEE, (i + 1) * PAR_RANGEE) })));
    const meubles = Math.min(MEUBLES_MAX, Math.max(4, Math.ceil(rangees.length / 4)));
    const hauteur = Math.min(RANGEES_MAX, Math.max(4, Math.ceil(rangees.length / meubles)));
    const rang = vues.indexOf(but);
    passage++;
    contenu.clear(); cliquables = []; vues = []; survole = choisi = null;
    const anciens = jetables; jetables = [];
    for (let i = 0; i < meubles; i++) bibliotheque(...PLACES[i], Array.from({ length: hauteur }, (_, j) => rangees[i * hauteur + j]), i);
    dessineEcran(ebooks); dressePile(aLire); dessineAffiche(souhaits);
    for (const x of anciens) x.dispose();
    for (const [c, t] of couvertures) if (t.userData.vu !== passage) { t.dispose(); couvertures.delete(c); }
    taille();
    if (premiere) { oeil.copy(accueil.oeil).add(V(0, 0.25, 1.1)); cible.copy(accueil.cible); premiere = false; }
    if (rang >= 0) but = vues[rang] || accueil; // reste devant le même meuble
    else if (![accueil, vueLiseuse, vuePile, vueEnvies].includes(but)) but = accueil;
    surVue({ accueil: but === accueil, meuble: vues.indexOf(but), meubles: vues.length });
    return rangees.slice(meubles * hauteur).reduce((n, r) => n + r.livres.length, 0);
  },
  accueil() { aller(accueil); },
  meuble(i) { aller(vues[(i + vues.length) % vues.length]); },
  // Fenêtre ouverte par-dessus : inutile de continuer à dessiner derrière.
  pause(oui) {
    enPause = oui;
    if (oui) return;
    choisi = null; avant = 0;
    if ([vueLiseuse, vuePile, vueEnvies].includes(but)) aller(accueil);
    reveiller();
  },
  detruire() {
    fin.abort(); clearTimeout(coupure); surveille.disconnect(); clearTimeout(attente); cancelAnimationFrame(boucle); boucle = -1;
    scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) { m?.map?.dispose(); m?.dispose(); } });
    rendu.dispose(); rendu.forceContextLoss(); el.remove();
  },
};
}
