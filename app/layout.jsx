import { Alegreya_Sans, IM_Fell_English_SC } from "next/font/google";

const titres = IM_Fell_English_SC({ weight: "400", subsets: ["latin"], variable: "--titres" });
const texte = Alegreya_Sans({ weight: ["400", "700"], subsets: ["latin"], variable: "--texte" });

export const metadata = {
  title: "Mes livres",
  description: "Suivi de ma bibliothèque : livres et ebooks.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b1020",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr" className={`${titres.variable} ${texte.variable}`}>
      <body>{children}</body>
    </html>
  );
}
