export default function TrustBadge({ score, label, color, factors, compact }) {
  if (compact) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{
          width: 10, height: 10, borderRadius: "50%",
          background: color || "#4ade80", boxShadow: `0 0 6px ${color || "#4ade80"}`,
        }} />
        <span style={{ fontFamily: "JetBrains Mono", fontSize: 13, color: color || "#4ade80" }}>
          {label || "—"} {score !== undefined ? `(${(score * 100).toFixed(0)}%)` : ""}
        </span>
      </div>
    );
  }

  const pct = Math.round((score || 0) * 100);

  return (
    <div style={{ background: "#0d1117", border: "1px solid #21262d", borderRadius: 12, padding: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <span style={{ fontSize: 11, color: "#8b949e", fontFamily: "JetBrains Mono", letterSpacing: "0.08em" }}>
          TRUST SCORE
        </span>
        <span style={{ fontFamily: "JetBrains Mono", fontSize: 22, fontWeight: 700, color: color || "#4ade80" }}>
          {pct}%
        </span>
      </div>

      {/* Progress bar */}
      <div style={{ height: 6, background: "#161b22", borderRadius: 99, marginBottom: 8, overflow: "hidden" }}>
        <div style={{
          height: "100%", width: `${pct}%`,
          background: `linear-gradient(90deg, ${color || "#4ade80"}, ${color || "#4ade80"}aa)`,
          borderRadius: 99, transition: "width 0.8s ease",
        }} />
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: factors?.length ? 16 : 0 }}>
        <span style={{ fontSize: 12, color: color || "#4ade80", fontFamily: "JetBrains Mono", fontWeight: 600 }}>
          {label} TRUST
        </span>
        <span style={{ fontSize: 11, color: "#484f58" }}>
          {pct >= 80 ? "Full access available" : pct >= 60 ? "Standard access" : pct >= 40 ? "Limited access" : "Restricted"}
        </span>
      </div>

      {factors?.length > 0 && (
        <div>
          <div style={{ fontSize: 10, color: "#484f58", fontFamily: "JetBrains Mono", marginBottom: 8 }}>
            CONTRIBUTING FACTORS
          </div>
          {factors.map((f, i) => (
            <div key={i} style={{ fontSize: 11, color: f.includes("+") ? "#4ade80" : "#f87171", marginBottom: 3 }}>
              {f.includes("+") ? "▲" : "▼"} {f}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
