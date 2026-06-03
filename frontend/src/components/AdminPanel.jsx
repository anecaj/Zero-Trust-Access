import { useState, useEffect } from "react";
import { adminSessions, adminAudit, adminPolicies, updatePolicy } from "../api";

function Sessions() {
  const [data, setData] = useState([]);
  useEffect(() => { adminSessions().then((r) => setData(r.data)).catch(() => {}); }, []);

  return (
    <div>
      <div style={sectionLabel}>ACTIVE SESSIONS ({data.length})</div>
      <div style={{ border: "1px solid #21262d", borderRadius: 8, overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 80px 100px", padding: "8px 14px", background: "#010409", borderBottom: "1px solid #21262d" }}>
          {["User", "Device", "Trust", "Since"].map((h) => (
            <span key={h} style={{ fontSize: 10, color: "#484f58", fontFamily: "JetBrains Mono" }}>{h}</span>
          ))}
        </div>
        {data.length === 0 && <div style={{ padding: "20px 14px", fontSize: 12, color: "#484f58" }}>No active sessions</div>}
        {data.map((s) => (
          <div key={s.session_id} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 80px 100px", padding: "10px 14px", borderBottom: "1px solid #21262d" }}>
            <span style={{ fontSize: 12, color: "#c9d1d9" }}>{s.username}</span>
            <span style={{ fontSize: 11, color: "#484f58", fontFamily: "JetBrains Mono" }}>{s.device_hash}</span>
            <span style={{ fontSize: 12, color: s.trust_score > 0.7 ? "#4ade80" : s.trust_score > 0.5 ? "#fbbf24" : "#f87171", fontFamily: "JetBrains Mono" }}>
              {Math.round(s.trust_score * 100)}%
            </span>
            <span style={{ fontSize: 11, color: "#484f58" }}>{new Date(s.created_at).toLocaleTimeString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AuditLog() {
  const [data, setData] = useState([]);
  useEffect(() => { adminAudit().then((r) => setData(r.data)).catch(() => {}); }, []);

  const decisionColor = (d) => d === "ALLOW" ? "#4ade80" : d === "DENY" ? "#f87171" : "#8b949e";

  return (
    <div>
      <div style={sectionLabel}>AUDIT LOG ({data.length} entries)</div>
      <div style={{ border: "1px solid #21262d", borderRadius: 8, overflow: "hidden", maxHeight: 400, overflowY: "auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 80px 100px", padding: "8px 14px", background: "#010409", borderBottom: "1px solid #21262d" }}>
          {["User", "Action", "Resource", "Decision", "Time"].map((h) => (
            <span key={h} style={{ fontSize: 10, color: "#484f58", fontFamily: "JetBrains Mono" }}>{h}</span>
          ))}
        </div>
        {data.map((log) => (
          <div key={log.log_id} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 80px 100px", padding: "9px 14px", borderBottom: "1px solid #161b22" }}>
            <span style={{ fontSize: 12, color: "#c9d1d9" }}>{log.username || "—"}</span>
            <span style={{ fontSize: 11, color: "#8b949e", fontFamily: "JetBrains Mono" }}>{log.action_type}</span>
            <span style={{ fontSize: 11, color: "#484f58" }}>{log.resource_name || "—"}</span>
            <span style={{ fontSize: 11, fontFamily: "JetBrains Mono", fontWeight: 600, color: decisionColor(log.decision) }}>
              {log.decision || "—"}
            </span>
            <span style={{ fontSize: 10, color: "#484f58" }}>{new Date(log.logged_at).toLocaleTimeString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PolicyEditor() {
  const [policies, setPolicies] = useState([]);
  const [saving, setSaving]     = useState(null);

  useEffect(() => { adminPolicies().then((r) => setPolicies(r.data)).catch(() => {}); }, []);

  async function save(policy) {
    setSaving(policy.policy_id);
    try {
      await updatePolicy(policy.policy_id, { min_trust_score: policy.min_trust_score, require_mfa: policy.require_mfa });
    } finally {
      setSaving(null);
    }
  }

  function updateLocal(id, key, val) {
    setPolicies((ps) => ps.map((p) => p.policy_id === id ? { ...p, [key]: val } : p));
  }

  return (
    <div>
      <div style={sectionLabel}>POLICY EDITOR</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {policies.map((p) => (
          <div key={p.policy_id} style={{ background: "#0d1117", border: "1px solid #21262d", borderRadius: 8, padding: "14px 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <div>
                <div style={{ fontSize: 13, color: "#f0f6fc", fontWeight: 500 }}>{p.policy_name}</div>
                <div style={{ fontSize: 11, color: "#484f58", fontFamily: "JetBrains Mono" }}>{p.resource_name}</div>
              </div>
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                <label style={{ fontSize: 11, color: "#8b949e", display: "flex", alignItems: "center", gap: 8 }}>
                  Min Trust
                  <select
                    value={p.min_trust_score}
                    onChange={(e) => updateLocal(p.policy_id, "min_trust_score", parseFloat(e.target.value))}
                    style={selectStyle}
                  >
                    {[0.2, 0.3, 0.4, 0.5, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9].map((v) => (
                      <option key={v} value={v}>{Math.round(v * 100)}%</option>
                    ))}
                  </select>
                </label>
                <label style={{ fontSize: 11, color: "#8b949e", display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={Boolean(p.require_mfa)}
                    onChange={(e) => updateLocal(p.policy_id, "require_mfa", e.target.checked ? 1 : 0)}
                  />
                  Require MFA
                </label>
                <button onClick={() => save(p)} disabled={saving === p.policy_id} style={{
                  padding: "5px 14px", background: "#238636", border: "none",
                  borderRadius: 6, color: "#fff", fontSize: 11,
                  fontFamily: "JetBrains Mono", cursor: "pointer",
                }}>
                  {saving === p.policy_id ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminPanel() {
  const [tab, setTab] = useState("sessions");
  const tabs = ["sessions", "audit", "policies"];

  return (
    <div>
      <div style={{ display: "flex", gap: 4, marginBottom: 20 }}>
        {tabs.map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: "6px 16px", border: "1px solid", borderRadius: 6,
            background: tab === t ? "#21262d" : "transparent",
            borderColor: tab === t ? "#30363d" : "#21262d",
            color: tab === t ? "#f0f6fc" : "#8b949e",
            fontFamily: "JetBrains Mono", fontSize: 11, cursor: "pointer",
            textTransform: "uppercase", letterSpacing: "0.05em",
          }}>
            {t}
          </button>
        ))}
      </div>
      {tab === "sessions" && <Sessions />}
      {tab === "audit"    && <AuditLog />}
      {tab === "policies" && <PolicyEditor />}
    </div>
  );
}

const sectionLabel = {
  fontSize: 11, color: "#8b949e", fontFamily: "JetBrains Mono",
  letterSpacing: "0.08em", marginBottom: 12,
};
const selectStyle = {
  background: "#010409", border: "1px solid #21262d", borderRadius: 4,
  color: "#c9d1d9", padding: "3px 6px", fontSize: 11, fontFamily: "JetBrains Mono",
};
