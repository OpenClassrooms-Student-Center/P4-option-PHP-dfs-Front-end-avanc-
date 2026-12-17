import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthLayout } from "@/components/auth/auth-layout";
import { LoginForm } from "@/components/auth/login-form";
import { LoadingBlock } from "@/components/ui/feedback";

export const metadata: Metadata = { title: "Connexion — Abricot" };

export default function LoginPage() {
  return (
    <AuthLayout image="/images/auth-login.jpg" imageAlt="Bureau créatif avec carnet, règle et stylo">
      <Suspense fallback={<LoadingBlock label="Chargement du formulaire…" />}>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}
