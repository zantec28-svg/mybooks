export const metadata = {
  title: "Mes livres",
  description: "Suivi de ma bibliothèque : livres et ebooks.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
