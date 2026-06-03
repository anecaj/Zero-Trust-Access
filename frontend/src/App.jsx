import { useState, useEffect } from "react";
import { getMe, getResources, logout } from "./api";
import AuthPage     from "./components/AuthPage";
import MFASetup     from "./components/MFASetup";
import MFAVerify    from "./components/MFAVerify";
import TrustBadge   from "./components/TrustBadge";
import ResourcePanel from "./components/ResourcePanel";
import AdminPanel   from "./components/AdminPanel";

const css = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #010409; color: #c9d1d9; font-family: 'Inter', sans-serif; }
  ::-webkit-scrollbar { width: 4px; }
  ::-webkit-scrollbar-track { background: #010409; }
  ::-webkit-scrollbar-thumb { background: #21262d; border-radius: 4px; }
`;

export default function App() {
  const [view, setView]         = useState("loading"); // loading|auth|mfa-setup|mfa-verify|dashboard
  const [user, setUser]         = useState(null);
  const [resources, setResources] = useState([]);
  const [tab, setTab]           = useState("resources");
  const [trustInfo, setTrustInfo] = useState(null);

  useEffect(() => { checkAuth(); }, []);

  async function checkAuth() {
    const token = localStorage.getItem("zt_token");
    if (!token) { setView("auth"); return; }
    try {
      const res = await getMe();
      setUser(res.data);
      setTrustInfo(res.data);
      await loadResources();
      setView("dashboard");
    } catch {
      localStorage.removeItem("zt_token");
      setView("auth");
    }
  }

  async function loadResources() {
    try {
      const res = await getResources();
      setResources(res.data.resources || []);
    } catch { setResources([]); }
  }

  function handleLogin(data) {
    if (data.mfa_enabled) {
      setUser(data);
      setView("mfa-verify");
    } else {
      setUser(data);
      setView("mfa-setup");
    }
  }

  async function handleMFAComplete(data) {
    if (data.token) localStorage.setItem("zt_token", data.token);
    const res = await getMe();
    setUser(res.data);
    setTrustInfo(res.data);
    await loadResources();
    setView("dashboard");
  }

  async function handleLogout() {
    try { await logout(); } catch {}
    localStorage.removeItem("zt_token");
    setUser(null);
    setResources([]);
    setView("auth");
  }

  const TRUST_COLOR = trustInfo?.trust_color || "#8b949e";

  if (view === "loading") return (
    <div style={{ minHeight: "100vh", background: "#010409", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <span style={{ fontFamily: "JetBrains Mono", color: "#484f58" }}>Initializing...</span>
    </div>
  );

  if (view === "auth")       return <AuthPage onLogin={handleLogin} />;
  if (view === "mfa-setup")  return <MFASetup onComplete={handleMFAComplete} onSkip={() => handleMFAComplete({})} />;
  if (view === "mfa-verify") return <MFAVerify onVerified={handleMFAComplete} onSkip={() => handleMFAComplete({})} />;

  return (
    <>
      <style>{css}</style>
      <div style={{ minHeight: "100vh" }}>

        {/* Header */}
        <header style={{ borderBottom: "1px solid #21262d", padding: "0 32px", display: "flex", alignItems: "center", height: 54, gap: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 30, height: 30, background: "linear-gradient(135deg, #7c3aed, #2563eb)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15 }}>🛡</div>
            <span style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 14, color: "#f0f6fc" }}>ZeroTrust AC</span>
          </div>

          <nav style={{ display: "flex", gap: 2 }}>
            {["resources", user?.role === "admin" && "admin"].filter(Boolean).map((t) => (
              <button key={t} onClick={() => setTab(t)} style={{
                background: tab === t ? "#21262d" : "none",
                border: "none", padding: "5px 14px", borderRadius: 6,
                cursor: "pointer", fontSize: 12,
                color: tab === t ? "#f0f6fc" : "#8b949e",
                fontFamily: "JetBrains Mono", textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}>
                {t}
              </button>
            ))}
          </nav>

          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 16 }}>
            {/* Trust score pill */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#0d1117", border: "1px solid #21262d", borderRadius: 99, padding: "5px 14px" }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: TRUST_COLOR, boxShadow: `0 0 5px ${TRUST_COLOR}` }} />
              <span style={{ fontFamily: "JetBrains Mono", fontSize: 12, color: TRUST_COLOR }}>
                {trustInfo?.trust_label} TRUST
              </span>
              <span style={{ fontFamily: "JetBrains Mono", fontSize: 12, color: "#484f58" }}>
                {trustInfo ? Math.round(trustInfo.trust_score * 100) : "—"}%
              </span>
            </div>

            <span style={{ fontSize: 12, color: "#8b949e" }}>{user?.username}</span>

            <button onClick={handleLogout} style={{
              background: "transparent", border: "1px solid #21262d", borderRadius: 6,
              padding: "5px 12px", color: "#8b949e", fontSize: 11,
              fontFamily: "JetBrains Mono", cursor: "pointer",
            }}>
              Logout
            </button>
          </div>
        </header>

        {/* Main */}
        <main style={{ padding: "28px 32px", maxWidth: 1200, margin: "0 auto" }}>

          {tab === "resources" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 260px", gap: 24 }}>
              <div>
                <div style={{ marginBottom: 20 }}>
                  <h1 style={{ fontSize: 20, fontWeight: 600, color: "#f0f6fc", marginBottom: 4 }}>
                    Protected Resources
                  </h1>
                  <p style={{ fontSize: 13, color: "#8b949e" }}>
                    Access decisions are made in real time based on your current trust score, MFA status, device, and time of access.
                  </p>
                </div>
                <ResourcePanel resources={resources} trustScore={trustInfo?.trust_score} />
              </div>

              {/* Sidebar */}
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <TrustBadge
                  score={trustInfo?.trust_score}
                  label={trustInfo?.trust_label}
                  color={trustInfo?.trust_color}
                  factors={trustInfo?.factors}
                />

                {/* Session info */}
                <div style={{ background: "#0d1117", border: "1px solid #21262d", borderRadius: 12, padding: 16 }}>
                  <div style={{ fontSize: 11, color: "#484f58", fontFamily: "JetBrains Mono", marginBottom: 12 }}>SESSION</div>
                  <Row label="User" value={user?.username} />
                  <Row label="Role" value={user?.role} />
                  <Row label="MFA" value={user?.mfa_enabled ? (trustInfo?.mfa_verified ? "Verified ✓" : "Enabled") : "Not set up"} color={user?.mfa_enabled ? "#4ade80" : "#f87171"} />
                  <Row label="Device" value={user?.session_id?.slice(0, 8) + "..."} />
                </div>

                {/* How it works */}
                <div style={{ background: "#0d1117", border: "1px solid #21262d", borderRadius: 12, padding: 16 }}>
                  <div style={{ fontSize: 11, color: "#484f58", fontFamily: "JetBrains Mono", marginBottom: 10 }}>HOW IT WORKS</div>
                  <div style={{ fontSize: 11, color: "#8b949e", lineHeight: 1.7 }}>
                    Every access request is evaluated against policy in real time. Trust score determines which resources you can reach. MFA verification, known devices, and business-hours access all contribute positively.
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "admin" && user?.role === "admin" && <AdminPanel />}
        </main>
      </div>
    </>
  );
}

function Row({ label, value, color }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
      <span style={{ fontSize: 11, color: "#484f58" }}>{label}</span>
      <span style={{ fontSize: 11, color: color || "#8b949e", fontFamily: "JetBrains Mono" }}>{value}</span>
    </div>
  );
}
