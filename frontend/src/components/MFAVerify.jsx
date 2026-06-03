import { useState } from "react";
import { verifyMFA } from "../api";

export default function MFAVerify({ onVerified, onSkip }) {
  const [code, setCode]       = useState("");
  const [error, setError]     = useState("");
  const [loading, setLoading] = useState(false);

  async function verify() {
    if (code.length !== 6) { setError("Enter the 6-digit code"); return; }
    setLoading(true); setError("");
    try {
      const res = await verifyMFA({ code });
      localStorage.setItem("zt_token", res.data.token);
      onVerified(res.data);
    } catch (e) {
      setError(e.response?.data?.error || "Invalid code");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "#010409", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 360, background: "#0d1117", border: "1px solid #21262d", borderRadius: 14, padding: 32 }}>
        <div style={{ fontFamily: "JetBrains Mono", fontSize: 16, fontWeight: 700, color: "#f0f6fc", marginBottom: 8 }}>
          🔐 MFA Verification
        </div>
        <div style={{ fontSize: 12, color: "#8b949e", marginBottom: 24, lineHeight: 1.6 }}>
          Enter the 6-digit code from your authenticator app to boost your trust score and unlock protected resources.
        </div>

        <input
          placeholder="000000"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          onKeyDown={(e) => e.key === "Enter" && verify()}
          style={{
            background: "#010409", border: "1px solid #21262d", borderRadius: 8,
            padding: "14px", color: "#c9d1d9", fontFamily: "JetBrains Mono",
            fontSize: 28, letterSpacing: "0.3em", textAlign: "center",
            outline: "none", width: "100%", boxSizing: "border-box", marginBottom: 12,
          }}
          autoFocus
        />

        {error && <div style={{ fontSize: 12, color: "#f87171", marginBottom: 12 }}>{error}</div>}

        <button onClick={verify} disabled={loading || code.length !== 6} style={{
          width: "100%", padding: "12px 0",
          background: code.length === 6 ? "linear-gradient(135deg, #7c3aed, #2563eb)" : "#21262d",
          border: "none", borderRadius: 8, color: "#fff",
          fontFamily: "JetBrains Mono", fontSize: 13, fontWeight: 700,
          cursor: code.length === 6 ? "pointer" : "not-allowed",
        }}>
          {loading ? "Verifying..." : "Verify →"}
        </button>

        <button onClick={onSkip} style={{
          marginTop: 10, width: "100%", padding: "10px 0",
          background: "transparent", border: "1px solid #21262d",
          borderRadius: 8, color: "#484f58", fontFamily: "JetBrains Mono",
          fontSize: 12, cursor: "pointer",
        }}>
          Skip (reduced trust score)
        </button>
      </div>
    </div>
  );
}
