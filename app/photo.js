// Charge une photo (fichier) dans un canvas de `cote` px maximum.
export function charger(fichier, cote) {
  return new Promise((ok, ko) => {
    const img = new Image();
    const url = URL.createObjectURL(fichier);
    img.onload = () => {
      const r = Math.min(1, cote / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * r);
      c.height = Math.round(img.height * r);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c);
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("Image illisible.")); };
    img.src = url;
  });
}

// Lit le code-barres (ISBN) d'une photo, entièrement dans le navigateur (gratuit) :
// détecteur intégré du téléphone s'il existe, sinon la bibliothèque ZXing.
export async function lireCodeBarres(fichier) {
  const canvas = await charger(fichier, 1600);
  if ("BarcodeDetector" in window) {
    try {
      const d = new window.BarcodeDetector({ formats: ["ean_13"] });
      const [r] = await d.detect(canvas);
      if (r?.rawValue) return r.rawValue;
    } catch {}
  }
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
  const hints = new Map([
    [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13]],
    [DecodeHintType.TRY_HARDER, true],
  ]);
  const lecteur = new BrowserMultiFormatReader(hints);
  for (const cote of [1600, 1000]) {
    try {
      return lecteur.decodeFromCanvas(cote === 1600 ? canvas : await charger(fichier, cote)).getText();
    } catch {}
  }
  return null;
}
