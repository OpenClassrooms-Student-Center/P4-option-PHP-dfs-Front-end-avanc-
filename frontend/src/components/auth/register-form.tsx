"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { useAuth } from "@/lib/auth";
import { errorMessage, fieldErrors } from "@/lib/errors";

/** Même règle que le Validator PHP, pour un retour immédiat côté client. */
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

export function RegisterForm() {
  const router = useRouter();
  const { register } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const nextErrors: Record<string, string> = {};
    if (email.trim() === "") {
      nextErrors.email = "L'email est requis";
    }
    if (password === "") {
      nextErrors.password = "Le mot de passe est requis";
    } else if (!PASSWORD_PATTERN.test(password)) {
      nextErrors.password =
        "8 caractères minimum, avec une majuscule, une minuscule, un chiffre et un caractère spécial (@$!%*?&)";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await register(email.trim(), password);
      router.replace("/dashboard");
    } catch (caught) {
      setErrors(fieldErrors(caught));
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <h1 id="auth-title" className="auth-panel__title">
        Inscription
      </h1>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && !Object.values(errors).includes(error) && <Alert tone="error">{error}</Alert>}

        <Field label="Email" required error={errors.email}>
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

        <Field
          label="Mot de passe"
          required
          error={errors.password}
          hint="8 caractères minimum, une majuscule, une minuscule, un chiffre et un caractère spécial (@$!%*?&)."
        >
          {(props) => (
            <div className="password-input">
              <input
                {...props}
                type={showPassword ? "text" : "password"}
                className="input"
                autoComplete="new-password"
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
          S&apos;inscrire
        </Button>
      </form>

      <p className="auth-panel__switch">
        Déjà inscrit ? <Link href="/login">Se connecter</Link>
      </p>
    </>
  );
}
