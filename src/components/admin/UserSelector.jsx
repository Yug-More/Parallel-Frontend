import React, { useEffect, useState } from "react";
import { API_BASE_URL } from "../../config";

const UserSelector = ({ value, onChange, placeholder = "Select user..." }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/admin/users`, {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to load users");
        const data = await res.json();
        setUsers(data.users || []);
      } catch (error) {
        console.error("Failed to fetch users:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, []);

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
