import { useEffect, useState } from "react";
import { createOrganization, listOrganizations } from "../../../lib/tasksApi";
import './OrganizationManagement.css';

const OrganizationManagement = () => {
  const [orgs, setOrgs] = useState([]);
  const [status, setStatus] = useState("");
  const [creating, setCreating] = useState(false);
  const [createName, setCreateName] = useState("");
  const [copiedOrgId, setCopiedOrgId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrgs();
  }, []);

  const loadOrgs = async () => {
    setLoading(true);
    try {
      const data = await listOrganizations();
      setOrgs(data || []);
    } catch (err) {
      console.error("Failed to load orgs", err);
      setStatus("Could not load organizations.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!createName.trim()) {
      setStatus("Enter an organization name.");
      return;
    }
    setCreating(true);
    setStatus("");
    try {
      const created = await createOrganization(createName.trim());
      setOrgs((prev) => [created, ...prev]);
      setCreateName("");
      setStatus("Organization created successfully.");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      console.error("Create org failed", err);
      setStatus(err?.message || "Could not create organization.");
    } finally {
      setCreating(false);
    }
  };

  const copyCode = async (orgId, code) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedOrgId(orgId);
      setTimeout(() => setCopiedOrgId(null), 1500);
    } catch (err) {
      console.error("Copy failed", err);
      setStatus("Copy failed. Please copy manually.");
    }
  };

  return (
    <div className="org-management">
      <div className="org-management-header">
        <div>
          <h2>Organization Management</h2>
          <p className="org-subtitle">Create and manage organizations and invite codes</p>
        </div>
        <div className="create-org-controls">
          <input
            className="org-input"
            placeholder="Organization name"
            value={createName}
            onChange={(e) => setCreateName(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleCreate()}
          />
          <button
            className="create-org-btn"
            onClick={handleCreate}
            disabled={creating}
          >
            {creating ? "Creating…" : "Create Organization"}
          </button>
        </div>
      </div>

      {status && (
        <div className={`org-status ${status.includes('success') ? 'success' : 'error'}`}>
          {status}
        </div>
      )}

      {loading ? (
        <div className="org-loading">Loading organizations...</div>
      ) : (
        <div className="org-table-container">
          {orgs.length === 0 ? (
            <div className="org-empty">No organizations yet. Create one to get started.</div>
          ) : (
            <table className="org-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Owner Email</th>
                  <th>Invite Code</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orgs.map((org) => {
                  const code = org.invite_code || org.code || "";
                  const created =
                    org.created_at &&
                    new Date(org.created_at).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    });
                  return (
                    <tr key={org.org_id || org.id}>
                      <td className="org-name">{org.name || "—"}</td>
                      <td>{org.owner_email || "—"}</td>
                      <td className="org-code">{code || "—"}</td>
                      <td className="org-date">{created || "—"}</td>
                      <td>
                        <button
                          className="copy-code-btn"
                          onClick={() => copyCode(org.org_id || org.id, code)}
                          disabled={!code}
                        >
                          {copiedOrgId === (org.org_id || org.id) ? "✓ Copied!" : "Copy code"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div className="org-info">
        <h3>How Invite Codes Work</h3>
        <ul>
          <li>Each organization has a unique invite code</li>
          <li>Share the code with users to invite them to join the organization</li>
          <li>Users enter the code during signup or in their settings</li>
          <li>Once joined, users can collaborate in shared rooms and channels</li>
        </ul>
      </div>
    </div>
  );
};

export default OrganizationManagement;
