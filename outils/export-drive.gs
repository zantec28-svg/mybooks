// Copie de ma bibliothèque sur mon Google Drive, le 1er de chaque mois.
// À coller dans un NOUVEAU projet sur script.google.com, puis lancer « installer » une seule fois.
const CLE = "COLLE_TA_CLE_ICI"; // la même que SAUVEGARDE_CLE dans Vercel ; ne pas partager ce script
const ADRESSE = "https://mybooks.pauwels.ovh/export";
const DOSSIER = "Sauvegarde livres";

function installer() {
  exporter(); // première copie tout de suite ; si elle échoue, rien n'est programmé
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("exporter").timeBased().onMonthDay(1).atHour(6).create();
}

function exporter() {
  // Si le site refuse ou ne répond pas, fetch échoue et Google envoie un e-mail.
  const reponse = UrlFetchApp.fetch(ADRESSE, { headers: { Authorization: "Bearer " + CLE } });
  const texte = reponse.getContentText("UTF-8").replace(/^\uFEFF/, "");
  if (!texte.startsWith('"Titre";"Auteurs"')) throw new Error("Export illisible : rien n'a été copié.");
  const nombre = Utilities.parseCsv(texte, ";").length - 1;
  if (nombre < 1) throw new Error("Bibliothèque vide : rien n'a été copié.");

  let dossier = null;
  const dossiers = DriveApp.getFoldersByName(DOSSIER);
  while (dossiers.hasNext() && !dossier) {
    const d = dossiers.next();
    if (!d.isTrashed()) dossier = d;
  }
  dossier = dossier || DriveApp.createFolder(DOSSIER);

  const jour = Utilities.formatDate(new Date(), "Europe/Paris", "yyyy-MM-dd");
  const nom = `livres-${jour}.csv`;
  const contenu = "\uFEFF" + texte;
  const dejaLa = dossier.getFilesByName(nom);
  let fichier = null;
  while (dejaLa.hasNext() && !fichier) {
    const f = dejaLa.next();
    if (!f.isTrashed()) fichier = f;
  }
  if (fichier) fichier.setContent(contenu); // relancé le même jour : on remplace
  else dossier.createFile(nom, contenu, "text/csv");
  console.log(`${nombre} livres copiés dans « ${DOSSIER} / ${nom} ».`);
}
