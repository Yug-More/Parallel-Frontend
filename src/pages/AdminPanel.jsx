import { useEffect, useState } from "react";
import "./Auth.css";
import {
  createOrganization,
  listOrganizations,
} from "../lib/tasksApi";

export default function AdminPanel() {
  const [orgName, setOrgName] = useState("");
  const [orgs, setOrgs] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await listOrganizations();
        setOrgs(data || []);
      } catch (err) {
        console.error("Failed to load orgs", err);
        setStatus("Could not load organizations.");
      }
    };
    load();
  }, []);

  const handleCreate = async () => {
    if (!orgName.trim()) {
      setStatus("Enter an organization name.");
      return;
    }
    setLoading(true);
    setStatus("");
    try {
      const created = await createOrganization(orgName.trim());
      setStatus("Organization created.");
      setOrgs((prev) => [created, ...prev]);
      setOrgName("");
    } catch (err) {
      console.error("Create org failed", err);
      setStatus(err?.message || "Could not create organization.");
    } finally {
      setLoading(false);
    }
  };

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("Invite code copied.");
    } catch {
      setStatus("Copy failed. Copy manually.");
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card glass" style={{ width: "100%", maxWidth: 720 }}>
        <h2 className="auth-title">Admin Panel</h2>
        <p className="auth-subtitle">
          Platform admin: create organizations and share invite codes.
        </p>

        <div className="auth-status" style={{ display: status ? "block" : "none" }}>
          {status}
        </div>

        <div className="auth-input-group">
          <input
            className="auth-input"
            placeholder="Organization name"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
          />
          <button className="auth-button" onClick={handleCreate} disabled={loading}>
            {loading ? "Creating..." : "Create Organization"}
          </button>
        </div>

        <div style={{ marginTop: 16 }}>
          <div className="eyebrow">Organizations</div>
          {orgs.length === 0 && <div className="subhead">No organizations yet.</div>}
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
            {orgs.map((org) => (
              <div
                key={org.org_id || org.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: 10,
                  border: "1px dashed var(--border)",
                  borderRadius: "var(--radius-sm)",
                  background: "var(--panel-glass)",
                }}
              >
                <div>
                  <div className="eyebrow">{org.name}</div>
                  <div
                    style={{
                      fontFamily: "var(--font-mono, monospace)",
                      fontSize: 14,
                    }}
                  >
                    {org.invite_code || org.code || "—"}
                  </div>
                </div>
                {org.invite_code && (
                  <button
                    style={{
                      padding: "8px 12px",
                      borderRadius: "var(--radius-sm)",
                      border: "1px solid var(--border)",
                      background: "var(--panel-glass)",
                      cursor: "pointer",
                    }}
                    onClick={() => copyCode(org.invite_code)}
                  >
                    Copy
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
