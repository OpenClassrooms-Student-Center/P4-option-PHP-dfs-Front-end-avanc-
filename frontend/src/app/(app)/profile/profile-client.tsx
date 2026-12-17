"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert, LoadingBlock } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { useAuth } from "@/lib/auth";
import { updatePassword, updateProfile } from "@/lib/endpoints/auth";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { displayName } from "@/lib/format";

/** Même règle que le Validator PHP, pour un retour immédiat côté client. */
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
const PASSWORD_HINT =
  "8 caractères minimum, avec une majuscule, une minuscule, un chiffre et un caractère spécial (@$!%*?&).";

export default function ProfilePage() {
  const { user, updateUser } = useAuth();

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  if (!user) {
    return <LoadingBlock label="Chargement de votre profil…" />;
  }

  const handleProfileSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) {
      nextErrors.name = "Le nom doit contenir entre 2 et 100 caractères";
    }
    if (email.trim() === "") {
      nextErrors.email = "L'email est requis";
    }
    setProfileErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await updateProfile({ name: name.trim(), email: email.trim() });
      updateUser(updated);
      setName(updated.name ?? "");
      setEmail(updated.email);
      setProfileSuccess("Vos informations ont été mises à jour.");
    } catch (caught) {
      setProfileErrors(fieldErrors(caught));
      setProfileError(errorMessage(caught));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);
    const nextErrors: Record<string, string> = {};
    if (currentPassword === "") {
      nextErrors.currentPassword = "Le mot de passe actuel est requis";
    }
    if (newPassword === "") {
      nextErrors.newPassword = "Le nouveau mot de passe est requis";
    } else if (!PASSWORD_PATTERN.test(newPassword)) {
      nextErrors.newPassword = PASSWORD_HINT;
    } else if (newPassword === currentPassword) {
      nextErrors.newPassword = "Le nouveau mot de passe doit être différent de l'actuel";
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "La confirmation ne correspond pas au nouveau mot de passe";
    }
    setPasswordErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSavingPassword(true);
    try {
      await updatePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess("Votre mot de passe a été modifié.");
    } catch (caught) {
      setPasswordErrors(fieldErrors(caught));
      setPasswordError(errorMessage(caught));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="page-stack page-stack-narrow">
      <section className="panel account-card" aria-labelledby="account-title">
        <header className="account-card__header">
          <h1 id="account-title" className="panel__title">
            Mon compte
          </h1>
          <p className="muted">{displayName(user)}</p>
        </header>

        <form className="form" onSubmit={handleProfileSubmit} noValidate>
          <h2 className="account-section__title">Informations personnelles</h2>
          {profileError && <Alert tone="error">{profileError}</Alert>}
          {profileSuccess && <Alert tone="success">{profileSuccess}</Alert>}

          <Field label="Nom" error={profileErrors.name} hint="2 à 100 caractères. Affiché sur vos contributions.">
            {(props) => (
              <input
                {...props}
                type="text"
                className="input"
                autoComplete="name"
                value={name}
                maxLength={100}
                onChange={(event) => setName(event.target.value)}
              />
            )}
          </Field>

          <Field label="Email" required error={profileErrors.email}>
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

          <div className="form-actions">
            <Button type="submit" loading={savingProfile}>
              Modifier les informations
            </Button>
          </div>
        </form>

        <hr className="account-card__divider" />

        <form className="form" onSubmit={handlePasswordSubmit} noValidate>
          <h2 className="account-section__title">Changer le mot de passe</h2>
          {passwordError && (
            <Alert tone="error">
              {passwordErrors.newPassword || passwordErrors.currentPassword || passwordError}
            </Alert>
          )}
          {passwordSuccess && <Alert tone="success">{passwordSuccess}</Alert>}

          <Field label="Mot de passe actuel" required error={passwordErrors.currentPassword}>
            {(props) => (
              <div className="password-input">
                <input
                  {...props}
                  type={passwordVisible ? "text" : "password"}
                  className="input"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-input__toggle"
                  aria-label={passwordVisible ? "Masquer les mots de passe" : "Afficher les mots de passe"}
                  aria-pressed={passwordVisible}
                  onClick={() => setPasswordVisible((value) => !value)}
                >
                  {passwordVisible ? "Masquer" : "Afficher"}
                </button>
              </div>
            )}
          </Field>

          <Field label="Nouveau mot de passe" required error={passwordErrors.newPassword} hint={PASSWORD_HINT}>
            {(props) => (
              <div className="password-input">
                <input
                  {...props}
                  type={passwordVisible ? "text" : "password"}
                  className="input"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  required
                />
              </div>
            )}
          </Field>

          <Field label="Confirmer le nouveau mot de passe" required error={passwordErrors.confirmPassword}>
            {(props) => (
              <div className="password-input">
                <input
                  {...props}
                  type={passwordVisible ? "text" : "password"}
                  className="input"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </div>
            )}
          </Field>

          <div className="form-actions">
            <Button type="submit" loading={savingPassword}>
              Modifier le mot de passe
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
