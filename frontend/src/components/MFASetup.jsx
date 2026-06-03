import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { getTOTPSetup, enableTOTP } from "../api";

export default function MFASetup({ onComplete, onSkip }) {
  const [uri, setUri]         = useState("");
  const [secret, setSecret]   = useState("");
  const [code, setCode]       = useState("");
  const [error, setError]     = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep]       = useState("qr"); // qr | verify

  useEffect(() => {
    getTOTPSetup()
      .then((r) => { setUri(r.data.uri); setSecret(r.data.secret); })
      .catch(() => setError("Failed to generate QR code"));
  }, []);

  async function verify() {
    if (code.length !== 6) { setError("Enter the 6-digit code from your app"); return; }
    setLoading(true); setError("");
    try {
      const res = await enableTOTP({ code });
      localStorage.setItem("zt_token", res.data.token);
      onComplete(res.data);
    } catch (e) {
      setError(e.response?.data?.error || "Invalid code — try again");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "#010409", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 420, background: "#0d1117", border: "1px solid #21262d", borderRadius: 14, padding: 32 }}>

        <div style={{ marginBottom: 24 }}>
          <div style={{ fontFamily: "JetBrains Mono", fontSize: 16, fontWeight: 700, color: "#f0f6fc", marginBottom: 6 }}>
            🔐 Set Up Multi-Factor Authentication
          </div>
          <div style={{ fontSize: 12, color: "#8b949e", lineHeight: 1.6 }}>
            MFA raises your trust score by +0.40, unlocking access to higher-sensitivity resources. Use Google Authenticator, Authy, or any TOTP app.
          </div>
        </div>

        {step === "qr" && (
          <>
            <div style={{ background: "#fff", padding: 16, borderRadius: 10, display: "inline-block", marginBottom: 20 }}>
              {uri ? <QRCodeSVG value={uri} size={180} /> : (
                <div style={{ width: 180, height: 180, background: "#f0f0f0", display: "flex", alignItems: "center", justifyContent: "center", color: "#999", fontSize: 12 }}>
                  Loading...
                </div>
              )}
            </div>

            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 11, color: "#484f58", fontFamily: "JetBrains Mono", marginBottom: 6 }}>MANUAL ENTRY KEY</div>
              <div style={{ fontFamily: "JetBrains Mono", fontSize: 13, color: "#7c3aed", background: "#010409", padding: "8px 12px", borderRadius: 6, letterSpacing: "0.1em" }}>
                {secret}
              </div>
            </div>

            <button onClick={() => setStep("verify")} style={btnStyle}>
              I've scanned it →
            </button>
          </>
        )}

        {step === "verify" && (
          <>
            <div style={{ fontSize: 13, color: "#8b949e", marginBottom: 16 }}>
              Enter the 6-digit code from your authenticator app to confirm setup.
            </div>
            <input
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              onKeyDown={(e) => e.key === "Enter" && verify()}
              style={{ ...inputStyle, textAlign: "center", fontSize: 24, letterSpacing: "0.3em", marginBottom: 12 }}
              autoFocus
            />
            {error && <div style={{ fontSize: 12, color: "#f87171", marginBottom: 12 }}>{error}</div>}
            <button onClick={verify} disabled={loading || code.length !== 6} style={btnStyle}>
              {loading ? "Verifying..." : "Enable MFA →"}
            </button>
            <button onClick={() => setStep("qr")} style={{ ...btnSecondary, marginTop: 8 }}>← Back</button>
          </>
        )}

        <button onClick={onSkip} style={{ ...btnSecondary, marginTop: 12 }}>
          Skip for now (lower trust score)
        </button>
      </div>
    </div>
  );
}

const inputStyle = {
  background: "#010409", border: "1px solid #21262d", borderRadius: 8,
  padding: "11px 14px", color: "#c9d1d9", fontFamily: "JetBrains Mono",
  outline: "none", width: "100%", boxSizing: "border-box",
};
const btnStyle = {
  width: "100%", padding: "12px 0", background: "linear-gradient(135deg, #7c3aed, #2563eb)",
  border: "none", borderRadius: 8, color: "#fff", fontFamily: "JetBrains Mono",
  fontSize: 13, fontWeight: 700, cursor: "pointer", display: "block",
};
const btnSecondary = {
  width: "100%", padding: "10px 0", background: "transparent",
  border: "1px solid #21262d", borderRadius: 8, color: "#8b949e",
  fontFamily: "JetBrains Mono", fontSize: 12, cursor: "pointer", display: "block",
};
