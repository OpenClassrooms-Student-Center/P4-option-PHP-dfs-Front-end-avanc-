import type { Metadata } from "next";
import "./globals.css";


export const metadata: Metadata = {
  title: "Abricot.co — Gestion de projets",
  description:
    "Application collaborative de gestion de projets, de tâches et de commentaires.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr">
      <body>
        <a className="skip-link" href="#contenu">
          Aller au contenu principal
        </a>
        {children}
      </body>
    </html>
  );
}
