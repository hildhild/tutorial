import { useEffect, useState } from "react";
import { auth, logout } from "./api";
import { AuthPage } from "./pages/AuthPage";
import { ExpensesPage } from "./pages/ExpensesPage";
import { ReportPage } from "./pages/ReportPage";
import { ExportsPage } from "./pages/ExportsPage";

const tabs = { expenses: "Khoản chi", report: "Báo cáo", exports: "Xuất CSV" } as const;
type Tab = keyof typeof tabs;

export default function App() {
  const [loggedIn, setLoggedIn] = useState(() => auth.get() !== null);
  const [tab, setTab] = useState<Tab>("expenses");

  useEffect(() => {
    const onChange = () => setLoggedIn(auth.get() !== null);
    window.addEventListener("auth-change", onChange);
    return () => window.removeEventListener("auth-change", onChange);
  }, []);

  if (!loggedIn) return <AuthPage />;

  return (
    <main>
      <nav>
        {(Object.keys(tabs) as Tab[]).map((t) => (
          <button key={t} className={t === tab ? "active" : ""} onClick={() => setTab(t)}>
            {tabs[t]}
          </button>
        ))}
        <button className="right" onClick={logout}>
          Đăng xuất
        </button>
      </nav>
      {tab === "expenses" && <ExpensesPage />}
      {tab === "report" && <ReportPage />}
      {tab === "exports" && <ExportsPage />}
    </main>
  );
}
