import Image from "next/image";
import Link from "next/link";

type AuthLayoutProps = {
  image: string;
  imageAlt: string;
  children: React.ReactNode;
};

/** Gabarit des écrans publics : panneau formulaire à gauche, photo à droite. */
export function AuthLayout({ image, imageAlt, children }: AuthLayoutProps) {
  return (
    <main id="contenu" className="auth-layout">
      <section className="auth-panel" aria-labelledby="auth-title">
        <Link href="/login" className="auth-panel__logo" aria-label="Abricot — Accueil">
          <Image src="/images/logo-abricot.png" alt="Abricot" width={208} height={27} priority />
        </Link>
        <div className="auth-panel__content">{children}</div>
        <p className="auth-panel__footer">Abricot 2025</p>
      </section>
      <div className="auth-photo" aria-hidden="true">
        <Image src={image} alt={imageAlt} fill priority sizes="(max-width: 900px) 0px, 61vw" className="auth-photo__img" />
      </div>
    </main>
  );
}
