import type { Route } from "./+types/home";
import WorkspacePage from "../pages/WorkspacePage";
import AuthGate from "../components/AuthGate";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "CareLoop · Connected care" },
    { name: "description", content: "Appointments, care records and pharmacy workflows in one place." },
  ];
}

export default function Home() {
  return <AuthGate>{(user, token, logout) => <WorkspacePage user={user} token={token} onLogout={logout} />}</AuthGate>;
}
