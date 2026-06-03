import { useState } from "react";
import { accessResource } from "../api";

const SENSITIVITY_COLOR = {
  LOW:      { bg: "#0f2215", text: "#4ade80", border: "#14532d" },
  MEDIUM:   { bg: "#2d250f", text: "#fbbf24", border: "#78400a" },
  HIGH:     { bg: "#2d1a0f", text: "#fb923c", border: "#7c2d12" },
  CRITICAL: { bg: "#2d0f0f", text: "#f87171", border: "#7f1d1d" },
};

function ResourceCard({ resource, onAccess }) {
  const sc = SENSITIVITY_COLOR[resource.sensitivity] || SENSITIVITY_COLOR.MEDIUM;
  const canAccess = resource.decision === "ALLOW";

  return (
    <div style={{
      background: "#0d1117", border: `1px solid ${canAccess ? "#21262d" : "#2d1a1a"}`,
      borderRadius: 10, padding: 18, position: "relative", overflow: "hidden",
    }}>
      {/* Sensitivity stripe */}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: sc.text }} />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#f0f6fc", marginBottom: 4 }}>
            {resource.resource_name}
          </div>
          <div style={{ fontSize: 11, color: "#8b949e", lineHeight: 1.4 }}>
            {resource.description}
          </div>
        </div>
        <span style={{
          fontSize: 10, padding: "3px 8px", borderRadius: 99,
          background: sc.bg, color: sc.text, border: `1px solid ${sc.border}`,
          fontFamily: "JetBrains Mono", fontWeight: 600, whiteSpace: "nowrap", marginLeft: 8,
        }}>
          {resource.sensitivity}
        </span>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        <span style={{ fontSize: 10, color: "#484f58", fontFamily: "JetBrains Mono" }}>
          Min trust: {Math.round((resource.min_trust_score || 0) * 100)}%
        </span>
        {resource.require_mfa && (
          <span style={{ fontSize: 10, color: "#7c3aed", fontFamily: "JetBrains Mono" }}>
            MFA required
          </span>
        )}
        <span style={{
          fontSize: 10, fontFamily: "JetBrains Mono", fontWeight: 600, marginLeft: "auto",
          color: canAccess ? "#4ade80" : "#f87171",
        }}>
          {canAccess ? "● ACCESSIBLE" : "✕ RESTRICTED"}
        </span>
      </div>

      {!canAccess && resource.denial_reason && (
        <div style={{ fontSize: 11, color: "#f87171", background: "rgba(248,113,113,0.06)", padding: "6px 10px", borderRadius: 6, marginBottom: 10 }}>
          {resource.denial_reason}
        </div>
      )}

      <button
        onClick={() => onAccess(resource)}
        style={{
          width: "100%", padding: "8px 0", border: "1px solid",
          borderColor: canAccess ? "#238636" : "#30363d",
          borderRadius: 6, background: canAccess ? "rgba(35,134,54,0.1)" : "transparent",
          color: canAccess ? "#4ade80" : "#484f58",
          fontFamily: "JetBrains Mono", fontSize: 11, cursor: "pointer",
          fontWeight: 600, letterSpacing: "0.04em",
        }}
      >
        {canAccess ? "REQUEST ACCESS →" : "VIEW DENIAL REASON →"}
      </button>
    </div>
  );
}

export default function ResourcePanel({ resources, trustScore }) {
  const [result, setResult]   = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleAccess(resource) {
    setLoading(true);
    try {
      const res = await accessResource(resource.resource_id);
      setResult({ ...res.data, resource_name: resource.resource_name });
    } catch (e) {
      setResult({ decision: "DENY", reason: e.response?.data?.error || "Access denied" });
    } finally {
      setLoading(false);
    }
  }

  const allowed = resources.filter((r) => r.decision === "ALLOW");
  const denied  = resources.filter((r) => r.decision === "DENY");

  return (
    <div>
      {/* Access Decision Modal */}
      {result && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100,
        }} onClick={() => setResult(null)}>
          <div style={{
            background: "#0d1117", border: `1px solid ${result.decision === "ALLOW" ? "#238636" : "#7f1d1d"}`,
            borderRadius: 14, padding: 28, width: 440, maxWidth: "90vw",
          }} onClick={(e) => e.stopPropagation()}>
            <div style={{ fontSize: 14, fontWeight: 700, fontFamily: "JetBrains Mono", marginBottom: 6, color: result.decision === "ALLOW" ? "#4ade80" : "#f87171" }}>
              {result.decision === "ALLOW" ? "✓ ACCESS GRANTED" : "✕ ACCESS DENIED"}
            </div>
            <div style={{ fontSize: 13, color: "#f0f6fc", marginBottom: 4 }}>{result.resource_name}</div>
            <div style={{ fontSize: 12, color: "#8b949e", marginBottom: 16 }}>{result.reason}</div>

            {result.trust_score !== undefined && (
              <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                <div style={{ flex: 1, background: "#010409", borderRadius: 8, padding: "10px 14px" }}>
                  <div style={{ fontSize: 10, color: "#484f58", marginBottom: 4 }}>TRUST SCORE</div>
                  <div style={{ fontFamily: "JetBrains Mono", fontSize: 18, fontWeight: 700, color: result.trust_color }}>
                    {Math.round(result.trust_score * 100)}%
                  </div>
                </div>
                <div style={{ flex: 1, background: "#010409", borderRadius: 8, padding: "10px 14px" }}>
                  <div style={{ fontSize: 10, color: "#484f58", marginBottom: 4 }}>REQUIRED</div>
                  <div style={{ fontFamily: "JetBrains Mono", fontSize: 18, fontWeight: 700, color: "#8b949e" }}>
                    {Math.round((result.min_trust_required || 0) * 100)}%
                  </div>
                </div>
              </div>
            )}

            {result.factors?.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 10, color: "#484f58", marginBottom: 8, fontFamily: "JetBrains Mono" }}>TRUST FACTORS</div>
                {result.factors.map((f, i) => (
                  <div key={i} style={{ fontSize: 11, color: f.includes("+") ? "#4ade80" : "#f87171", marginBottom: 3 }}>
                    {f.includes("+") ? "▲" : "▼"} {f}
                  </div>
                ))}
              </div>
            )}

            <button onClick={() => setResult(null)} style={{
              width: "100%", padding: "10px 0", background: "#21262d",
              border: "none", borderRadius: 8, color: "#c9d1d9",
              fontFamily: "JetBrains Mono", fontSize: 12, cursor: "pointer",
            }}>
              Close
            </button>
          </div>
        </div>
      )}

      {/* Accessible */}
      {allowed.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontSize: 11, color: "#4ade80", fontFamily: "JetBrains Mono", marginBottom: 12, letterSpacing: "0.08em" }}>
            ACCESSIBLE RESOURCES ({allowed.length})
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>
            {allowed.map((r) => <ResourceCard key={r.resource_id} resource={r} onAccess={handleAccess} />)}
          </div>
        </div>
      )}

      {/* Restricted */}
      {denied.length > 0 && (
        <div>
          <div style={{ fontSize: 11, color: "#f87171", fontFamily: "JetBrains Mono", marginBottom: 12, letterSpacing: "0.08em" }}>
            RESTRICTED RESOURCES ({denied.length})
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>
            {denied.map((r) => <ResourceCard key={r.resource_id} resource={r} onAccess={handleAccess} />)}
          </div>
        </div>
      )}
    </div>
  );
}
