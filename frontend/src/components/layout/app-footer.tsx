import Image from "next/image";

export function AppFooter() {
  return (
    <footer className="app-footer">
      <div className="app-footer__inner">
        <Image src="/images/logo-abricot.png" alt="Abricot" width={96} height={13} />
        <p className="app-footer__note">Abricot 2025</p>
      </div>
    </footer>
  );
}
