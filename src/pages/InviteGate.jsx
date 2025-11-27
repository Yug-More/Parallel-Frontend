import { useState } from "react";

export default function InviteGate({ user }) {
  const apiBase = import.meta.env.VITE_API_BASE || "/api";
  const [inviteCode, setInviteCode] = useState("");
  const [role, setRole] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch(`${apiBase}/activate`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invite_code: inviteCode, role }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.detail || "Invalid invite code");
        setSubmitting(false);
        return;
      }
      // success → reload and let /me put us into "ready"
      window.location.reload();
    } catch (err) {
      setError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="invite-gate">
      <div className="invite-card">
        <h1>Enter your invite code</h1>
        <p>
          Hi {user?.name || user?.email}, Parallel is currently invite-only.
          Enter your access code to activate your workspace.
        </p>

        <form onSubmit={onSubmit}>
          <label>
            Invite code
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              required
            />
          </label>

          <label>
            Your role
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">Select your role</option>
              <option value="Product">Product</option>
              <option value="Engineering">Engineering</option>
              <option value="Design">Design</option>
              <option value="Data">Data</option>
              <option value="Ops">Ops</option>
              <option value="Other">Other</option>
            </select>
          </label>

          {error && <div className="error-msg">{error}</div>}

          <button type="submit" disabled={submitting}>
            {submitting ? "Activating…" : "Activate workspace"}
          </button>
        </form>

        <p className="invite-help">
          Don&apos;t have a code? Email{" "}
          <a href="mailto:founder@parallelos.ai">founder@parallelos.ai</a>.
        </p>
      </div>
    </div>
  );
}
