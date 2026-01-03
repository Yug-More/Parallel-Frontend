import { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../config';

const MultiUserSelector = ({ selected, onChange, max = 4, placeholder = "Select users..." }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    console.log('👥 [ADMIN/MultiUserSelector] Fetching users from:', `${API_BASE_URL}/api/admin/users`);
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/users`, {
        credentials: 'include'
      });

      console.log('👥 [ADMIN/MultiUserSelector] Response status:', response.status);

      if (!response.ok) {
        if (response.status === 404) {
          const errorMsg = 'Backend endpoint not implemented yet';
          console.warn('⚠️ [ADMIN/MultiUserSelector] 404 Error:', errorMsg);
          console.info('💡 [ADMIN/MultiUserSelector] Need to implement: GET /api/admin/users');
          setError(errorMsg);
          setUsers([]);
          return;
        }
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      console.log('👥 [ADMIN/MultiUserSelector] Fetched users:', data.users?.length || 0, 'users');
      setUsers(data.users || []);
    } catch (error) {
      console.error('❌ [ADMIN/MultiUserSelector] Failed to fetch users:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = (userEmail) => {
    console.log('👥 [ADMIN/MultiUserSelector] Toggling user:', userEmail);
    if (selected.includes(userEmail)) {
      console.log('👥 [ADMIN/MultiUserSelector] Removing user from selection');
      onChange(selected.filter(u => u !== userEmail));
    } else {
      if (selected.length < max) {
        console.log('👥 [ADMIN/MultiUserSelector] Adding user to selection');
        onChange([...selected, userEmail]);
      } else {
        console.warn('⚠️ [ADMIN/MultiUserSelector] Max users reached:', max);
      }
    }
  };

  if (error) {
    return (
      <div className="multi-user-selector-error" style={{
        padding: '10px 14px',
        background: '#FEF2F2',
        border: '1px solid #FCA5A5',
        borderRadius: '6px',
        color: '#991B1B',
        fontSize: '14px'
      }}>
        ⚠️ {error} - Need to implement: GET /api/admin/users
      </div>
    );
  }

  return (
    <div className="multi-user-selector">
      <div className="selected-users">
        {selected.map(userEmail => {
          const user = users.find(u => u.email === userEmail);
          return (
            <span key={userEmail} className="selected-user-badge">
              {user?.name || userEmail}
              <button onClick={() => handleToggle(userEmail)} className="remove-btn">✕</button>
            </span>
          );
        })}
        {selected.length === 0 && (
          <span className="placeholder-text">{placeholder}</span>
        )}
      </div>

      <div className="users-dropdown">
        {loading ? (
          <div className="loading-text">Loading users...</div>
        ) : (
          <select
            onChange={(e) => {
              if (e.target.value) {
                handleToggle(e.target.value);
                e.target.value = '';
              }
            }}
            value=""
            disabled={selected.length >= max}
            className="user-select"
          >
            <option value="">
              {selected.length >= max ? `Max ${max} users selected` : 'Add user...'}
            </option>
            {users
              .filter(u => !selected.includes(u.email))
              .map(user => (
                <option key={user.email} value={user.email}>
                  {user.name || user.email}
                </option>
              ))}
          </select>
        )}
      </div>
    </div>
  );
};

export default MultiUserSelector;
