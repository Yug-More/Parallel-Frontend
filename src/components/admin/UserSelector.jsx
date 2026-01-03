import React, { useEffect, useState } from "react";
import { getAdminUsers, formatAdminError } from "../../api/adminApi";

const UserSelector = ({ value, onChange, placeholder = "Select user..." }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const data = await getAdminUsers();
        setUsers(data.users || []);
        setError(null);
      } catch (err) {
        console.error("Failed to fetch users:", err);
        setError(err);
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, []);

  if (error) {
    return (
      <div
        style={{
          padding: "10px 14px",
          background: "#fee2e2",
          border: "1px solid #ef4444",
          borderRadius: "6px",
          color: "#991b1b",
          fontSize: "13px",
        }}
      >
        <div style={{ fontWeight: 600 }}>Failed to load users</div>
        <div style={{ marginTop: "4px", fontSize: "12px" }}>{formatAdminError(error)}</div>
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
