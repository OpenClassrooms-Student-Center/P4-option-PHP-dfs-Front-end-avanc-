import DashboardClient from "./dashboard-client";

// Tableau de bord : données chargées côté client après validation de session.
export const instant = false;

export default function DashboardPage() {
  return <DashboardClient />;
}
