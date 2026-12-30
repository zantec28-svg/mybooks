import { depuisTexte, versTexte, vide } from "@/lib/fichier";

// Google Drive, directement depuis le navigateur. L'autorisation demandée (drive.file) ne donne
// accès qu'aux fichiers créés par l'application, jamais au reste du Drive. Le jeton reçu dure
// environ une heure et n'est gardé qu'en mémoire.
const PORTEE = "https://www.googleapis.com/auth/drive.file";
const NOM = "Mes livres (ne pas modifier).json";
const API = "https://www.googleapis.com/drive/v3";
const ENVOI = "https://www.googleapis.com/upload/drive/v3/files";

let script = null;
export function preparer() {
  script ||= new Promise((ok, ko) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = ok;
    s.onerror = () => { script = null; s.remove(); ko(new Error("Google est injoignable. Vérifie ta connexion ou ton bloqueur de publicités.")); };
    document.head.append(s);
  });
  return script;
}

export function creerDrive(clientId, emailConnu = "") {
  let jeton = null; // { valeur, fin }
  let fichier = null; // id du fichier dans le Drive
  let demande = null;
  let compte = emailConnu;

  const connecte = () => Boolean(jeton && jeton.fin > Date.now());

  // Ouvre la fenêtre Google si besoin : à appeler à la suite d'un clic.
  async function autoriser() {
    if (connecte()) return;
    await preparer();
    demande ||= new Promise((ok, ko) => {
      window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: PORTEE,
        login_hint: compte || undefined,
        prompt: compte ? "" : "select_account",
        callback: (r) => {
          if (r.error || !window.google.accounts.oauth2.hasGrantedAllScopes(r, PORTEE)) {
            return ko(new Error("Sans ton accord pour Google Drive, l’application ne peut rien enregistrer."));
          }
          jeton = { valeur: r.access_token, fin: Date.now() + (Number(r.expires_in) - 60) * 1000 };
          ok();
        },
        error_callback: (e) => ko(new Error(e.type === "popup_failed_to_open"
          ? "Ton navigateur a bloqué la fenêtre de Google : autorise-la, puis réessaie."
          : "Connexion à Google annulée.")),
      }).requestAccessToken();
    }).finally(() => { demande = null; });
    await demande;
    // On a pu choisir un autre compte : son fichier n'est pas le même
    const { user } = await (await appel(`${API}/about?fields=user(emailAddress)`)).json();
    if (compte && user.emailAddress !== compte) {
      jeton = null;
      throw new Error(`Tu as choisi un autre compte que ${compte}. Déconnecte-toi d’abord pour en changer.`);
    }
    compte = user.emailAddress;
  }

  async function appel(url, options = {}) {
    const r = await fetch(url, { ...options, headers: { ...options.headers, Authorization: `Bearer ${jeton?.valeur}` } })
      .catch(() => { throw new Error("Google Drive est injoignable. Vérifie ta connexion."); });
    if (r.ok) return r;
    if (r.status === 401) { jeton = null; throw new Error("La connexion à Google a expiré : réessaie pour te reconnecter."); }
    if (r.status === 404) { fichier = null; throw new Error("Ta bibliothèque est introuvable dans ton Drive. Regarde dans sa corbeille, ou recharge la page."); }
    const raison = await r.json().then((x) => x.error?.errors?.[0]?.reason).catch(() => "");
    if (raison === "storageQuotaExceeded") throw new Error("Ton Google Drive est plein : libère un peu de place, puis réessaie.");
    throw new Error(`Google Drive a refusé (${r.status}${raison ? `, ${raison}` : ""}). Réessaie dans un instant.`);
  }

  async function chercher() {
    const p = new URLSearchParams({
      q: "appProperties has { key='application' and value='mes-livres' } and trashed = false",
      orderBy: "createdTime", fields: "files(id)", spaces: "drive",
    });
    const { files } = await (await appel(`${API}/files?${p}`)).json();
    return files[0]?.id || null;
  }

  async function creer(b) {
    const corps = new FormData();
    const infos = { name: NOM, mimeType: "application/json", appProperties: { application: "mes-livres" } };
    corps.append("metadata", new Blob([JSON.stringify(infos)], { type: "application/json" }));
    corps.append("file", new Blob([versTexte(b)], { type: "application/json" }));
    fichier = (await (await appel(`${ENVOI}?uploadType=multipart&fields=id`, { method: "POST", body: corps })).json()).id;
  }

  const telecharger = async () => depuisTexte(await (await appel(`${API}/files/${fichier}?alt=media`, { cache: "no-store" })).text());

  // Une seule opération à la fois, même avec deux onglets ouverts.
  const seul = (fn) => (navigator.locks ? navigator.locks.request("mes-livres-drive", fn) : fn());

  return {
    connecte,
    autoriser,
    get compte() { return compte; },
    get lien() { return fichier && `https://drive.google.com/file/d/${fichier}/view`; },
    // Lit la bibliothèque. Si elle n'existe pas encore, `secours()` donne celle à créer.
    async lire(secours = vide) {
      await autoriser();
      return seul(async () => {
        fichier ||= await chercher();
        if (fichier) return telecharger();
        const b = secours();
        await creer(b);
        return b;
      });
    },
    // Repart toujours de la version du Drive : un ajout fait sur un autre appareil n'est pas perdu.
    async modifier(fn) {
      await autoriser();
      return seul(async () => {
        fichier ||= await chercher();
        if (!fichier) throw new Error("Ta bibliothèque n’est plus dans ton Drive : recharge la page.");
        const b = await telecharger();
        const r = fn(b);
        await appel(`${ENVOI}/${fichier}?uploadType=media`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: versTexte(b) });
        return { b, r };
      });
    },
  };
}
