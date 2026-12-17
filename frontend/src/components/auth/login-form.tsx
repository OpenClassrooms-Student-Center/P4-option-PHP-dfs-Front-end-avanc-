"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/errors";

const DEMO_ACCOUNTS = [
  { email: "alice@example.com", role: "Propriétaire du projet E-commerce" },
  { email: "bob@example.com", role: "Administrateur du projet E-commerce" },
  { email: "caroline@example.com", role: "Contributrice du projet E-commerce" },
  { email: "emma@example.com", role: "Membre du projet RH (hors E-commerce)" },
];

function safeRedirect(target: string | null): string {
  if (target && target.startsWith("/") && !target.startsWith("//")) {
    return target;
  }
  return "/dashboard";
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (email.trim() === "" || password === "") {
      setError("Renseignez votre email et votre mot de passe.");
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      router.replace(safeRedirect(searchParams.get("next")));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <h1 id="auth-title" className="auth-panel__title">
        Connexion
      </h1>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}

        <Field label="Email" required>
          {(props) => (
            <input
              {...props}
              type="email"
              className="input"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          )}
        </Field>

        <Field label="Mot de passe" required>
          {(props) => (
            <div className="password-input">
              <input
                {...props}
                type={showPassword ? "text" : "password"}
                className="input"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                type="button"
                className="password-input__toggle"
                aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? "Masquer" : "Afficher"}
              </button>
            </div>
          )}
        </Field>

        <Button type="submit" loading={submitting} className="auth-form__submit">
          Se connecter
        </Button>
      </form>

      <p className="auth-panel__switch">
        Pas encore de compte ? <Link href="/register">Créer un compte</Link>
      </p>

      <details className="demo-accounts">
        <summary>Comptes de démonstration</summary>
        <p className="muted">
          Mot de passe commun : <code>P@ssword123</code>
        </p>
        <ul>
          {DEMO_ACCOUNTS.map((account) => (
            <li key={account.email}>
              <button
                type="button"
                className="demo-accounts__item"
                onClick={() => {
                  setEmail(account.email);
                  setPassword("P@ssword123");
                  setError(null);
                }}
              >
                {account.email}
              </button>
              <span className="muted">{account.role}</span>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
