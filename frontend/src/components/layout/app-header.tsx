"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { IconDashboard, IconFolder, IconLogout, IconUser } from "@/components/ui/icons";
import { useAuth } from "@/lib/auth";
import { displayName, initials } from "@/lib/format";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Tableau de bord", Icon: IconDashboard, match: "/dashboard" },
  { href: "/projects", label: "Projets", Icon: IconFolder, match: "/projects" },
] as const;

/** En-tête de l'application : logo, navigation principale et menu du compte. */
export function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    router.replace("/login");
  };

  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Link href="/dashboard" className="app-header__logo" aria-label="Abricot — Tableau de bord">
          <Image src="/images/logo-abricot.png" alt="Abricot" width={168} height={22} priority />
        </Link>

        <nav className="app-nav" aria-label="Navigation principale">
          {NAV_ITEMS.map(({ href, label, Icon, match }) => {
            const active = pathname === match || pathname.startsWith(`${match}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`app-nav__link${active ? " is-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                <Icon />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="account-menu" ref={menuRef}>
          <button
            ref={triggerRef}
            type="button"
            className="account-menu__trigger"
            aria-haspopup="true"
            aria-expanded={menuOpen}
            aria-label={`${initials(user)} — Menu de ${displayName(user)}`}
            onClick={() => setMenuOpen((value) => !value)}
          >
            {user && <Avatar user={user} size="md" tone="soft" />}
          </button>

          {menuOpen && (
            <div className="account-menu__panel">
              <p className="account-menu__identity">
                <span className="account-menu__name">{displayName(user)}</span>
                <span className="account-menu__email">{user?.email}</span>
              </p>
              <Link href="/profile" className="account-menu__item" onClick={() => setMenuOpen(false)}>
                <IconUser />
                <span>Mon compte</span>
              </Link>
              <button type="button" className="account-menu__item" onClick={handleLogout}>
                <IconLogout />
                <span>Se déconnecter</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
