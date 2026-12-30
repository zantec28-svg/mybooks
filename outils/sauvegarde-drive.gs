// Sauvegarde chiffrée de l'app Mes livres sur mon Google Drive, le 1er de chaque mois.
// À coller dans un NOUVEAU projet sur script.google.com, puis lancer « installer » une seule fois.
const CLE = "COLLE_TA_CLE_ICI"; // SAUVEGARDE_CLE de Vercel (surtout pas SAUVEGARDE_MDP)
const ADRESSE = "https://mybooks.pauwels.ovh/sauvegarde";
const DOSSIER = "Sauvegarde app livres";
const GARDER = 3; // nombre de copies ; à garder d'accord avec la page Confidentialité

function installer() {
  sauvegarder(); // première copie tout de suite ; si elle échoue, rien n'est programmé
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("sauvegarder").timeBased().onMonthDay(1).atHour(6).create();
}

function liste(iterateur) {
  const l = [];
  while (iterateur.hasNext()) l.push(iterateur.next());
  return l.filter((x) => !x.isTrashed());
}

function sauvegarder() {
  // Si le site refuse ou ne répond pas, fetch échoue et Google envoie un e-mail.
  const reponse = UrlFetchApp.fetch(ADRESSE, { headers: { Authorization: "Bearer " + CLE } });
  const infos = Object.fromEntries(Object.entries(reponse.getHeaders()).map(([k, v]) => [k.toLowerCase(), v]));
  const octets = reponse.getContent();
  if (!octets.length || octets.length !== Number(infos["x-taille"])) throw new Error("Sauvegarde incomplète : rien n'a été copié.");
  if (!(Number(infos["x-comptes"]) > 0)) throw new Error("Aucun compte dans la base : rien n'a été copié.");

  const dossier = liste(DriveApp.getFoldersByName(DOSSIER))[0] || DriveApp.createFolder(DOSSIER);
  const nom = `mes-livres-${Utilities.formatDate(new Date(), "Europe/Paris", "yyyy-MM-dd-HHmmss")}.sauvegarde`;
  dossier.createFile(Utilities.newBlob(octets, "application/octet-stream", nom));

  // Les plus anciennes partent à la corbeille (vidée par Google au bout de 30 jours).
  // Seulement les fichiers de ce dossier qui portent exactement notre nom.
  liste(dossier.getFiles())
    .filter((f) => /^mes-livres-\d{4}-\d\d-\d\d-\d{6}\.sauvegarde$/.test(f.getName()))
    .sort((a, b) => (a.getName() < b.getName() ? 1 : -1))
    .slice(GARDER)
    .forEach((f) => f.setTrashed(true));
  console.log(`${infos["x-comptes"]} comptes sauvegardés dans « ${DOSSIER} / ${nom} ».`);
}
