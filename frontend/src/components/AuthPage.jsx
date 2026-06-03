import { useState } from "react";
import { login, register } from "../api";

export default function AuthPage({ onLogin }) {
  const [mode, setMode]       = useState("login");
  const [form, setForm]       = useState({ username: "", email: "", password: "" });
  const [error, setError]     = useState("");
  const [loading, setLoading] = useState(false);

  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function handleSubmit() {
    setError(""); setLoading(true);
    try {
      if (mode === "register") {
        await register(form);
        setMode("login");
        setError("Account created — please log in.");
        return;
      }
      const res = await login({ username: form.username, password: form.password });
      localStorage.setItem("zt_token", res.data.token);
      onLogin(res.data);
    } catch (e) {
      setError(e.response?.data?.error || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "#010409", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 380 }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div style={{
            width: 48, height: 48, background: "linear-gradient(135deg, #7c3aed, #2563eb)",
            borderRadius: 14, margin: "0 auto 14px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22,
          }}>🛡</div>
          <div style={{ fontFamily: "JetBrains Mono", fontSize: 18, fontWeight: 700, color: "#f0f6fc" }}>ZeroTrust AC</div>
          <div style={{ fontSize: 12, color: "#484f58", marginTop: 4 }}>Never trust. Always verify.</div>
        </div>

        <div style={{ background: "#0d1117", border: "1px solid #21262d", borderRadius: 14, padding: 28 }}>
          {/* Toggle */}
          <div style={{ display: "flex", background: "#010409", borderRadius: 8, padding: 3, marginBottom: 24 }}>
            {["login", "register"].map((m) => (
              <button key={m} onClick={() => { setMode(m); setError(""); }} style={{
                flex: 1, padding: "8px 0", border: "none", borderRadius: 6, cursor: "pointer",
                background: mode === m ? "#21262d" : "transparent",
                color: mode === m ? "#f0f6fc" : "#8b949e",
                fontFamily: "JetBrains Mono", fontSize: 12, fontWeight: 600,
                textTransform: "uppercase", letterSpacing: "0.05em",
              }}>
                {m}
              </button>
            ))}
          </div>

          {/* Fields */}
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <input
              placeholder="Username"
              value={form.username}
              onChange={(e) => update("username", e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              style={inputStyle}
            />
            {mode === "register" && (
              <input
                placeholder="Email"
                type="email"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                style={inputStyle}
              />
            )}
            <input
              placeholder="Password"
              type="password"
              value={form.password}
              onChange={(e) => update("password", e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              style={inputStyle}
            />
          </div>

          {error && (
            <div style={{
              marginTop: 12, padding: "10px 14px", borderRadius: 8, fontSize: 12,
              background: error.includes("created") ? "rgba(74,222,128,0.08)" : "rgba(248,113,113,0.08)",
              color: error.includes("created") ? "#4ade80" : "#f87171",
              border: `1px solid ${error.includes("created") ? "rgba(74,222,128,0.2)" : "rgba(248,113,113,0.2)"}`,
            }}>
              {error}
            </div>
          )}

          <button onClick={handleSubmit} disabled={loading} style={{
            marginTop: 20, width: "100%", padding: "12px 0",
            background: "linear-gradient(135deg, #7c3aed, #2563eb)",
            border: "none", borderRadius: 8, color: "#fff",
            fontFamily: "JetBrains Mono", fontSize: 13, fontWeight: 700,
            cursor: loading ? "wait" : "pointer", letterSpacing: "0.05em",
            opacity: loading ? 0.6 : 1,
          }}>
            {loading ? "..." : mode === "login" ? "AUTHENTICATE →" : "CREATE ACCOUNT →"}
          </button>

          {mode === "login" && (
            <div style={{ marginTop: 16, padding: "10px 14px", background: "#010409", borderRadius: 8, fontSize: 11, color: "#484f58" }}>
              <span style={{ color: "#8b949e" }}>Demo:</span> Register any account, then set up MFA to raise your trust score and unlock higher-sensitivity resources.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const inputStyle = {
  background: "#010409", border: "1px solid #21262d", borderRadius: 8,
  padding: "11px 14px", color: "#c9d1d9", fontSize: 13,
  fontFamily: "JetBrains Mono", outline: "none", width: "100%",
  boxSizing: "border-box",
};
