import { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../config';

const UserSelector = ({ value, onChange, placeholder = "Select user..." }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/users`, {
        credentials: 'include'
      });
      const data = await response.json();
      setUsers(data.users || []);
    } catch (error) {
      console.error('Failed to fetch users:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="user-selector"
      disabled={loading}
    >
      <option value="">{loading ? 'Loading users...' : placeholder}</option>
      {users.map(user => (
        <option key={user.email} value={user.email}>
          {user.name || user.email}
        </option>
      ))}
    </select>
  );
};

export default UserSelector;
