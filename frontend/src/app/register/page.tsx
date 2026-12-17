import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth/auth-layout";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Inscription — Abricot" };

export default function RegisterPage() {
  return (
    <AuthLayout image="/images/auth-register.jpg" imageAlt="Bureau créatif vu de dessus avec fournitures">
      <RegisterForm />
    </AuthLayout>
  );
}
