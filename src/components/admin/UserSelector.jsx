import React, { useEffect, useState } from "react";
import { getAdminUsers, formatAdminError } from "../../api/adminApi";

const UserSelector = ({ value, onChange, placeholder = "Select user..." }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAdminUsers();
      setUsers(data.users || []);
    } catch (err) {
      console.error("Failed to fetch users:", err);
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  if (error) {
    const bodyText = error?.body ? JSON.stringify(error.body, null, 2) : null;
    return (
      <div className="user-selector-error">
        <div style={{ fontWeight: 600, marginBottom: 4 }}>Failed to load users</div>
        <div className="error-meta">
          {error.status ? `Status: ${error.status}` : "Status: unknown"}{" "}
          {error.status === 500 ? "(Backend error - check Admin Logs tab)" : ""}
        </div>
        <div style={{ marginTop: 4, fontSize: 12 }}>
          Message: {error.message || "Unknown error"}
        </div>
        <div style={{ marginTop: 4, fontSize: 12 }}>{formatAdminError(error)}</div>
        {bodyText && (
          <pre className="error-body" style={{ marginTop: 8 }}>
            {bodyText}
          </pre>
        )}
        <button onClick={fetchUsers} className="retry-btn">
          Retry
        </button>
      </div>
    );
  }

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="user-selector"
      disabled={loading}
    >
      <option value="">{loading ? "Loading users..." : placeholder}</option>
      {users.map((user) => (
        <option key={user.email || user.id} value={user.email}>
          {user.name || user.email}
        </option>
      ))}
    </select>
  );
};

export default UserSelector;
