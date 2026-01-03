import { useState, useEffect } from 'react';
import { getAdminUsers, formatAdminError } from '../../api/adminApi';

const MultiUserSelector = ({ selected, onChange, max = 4, placeholder = "Select users..." }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    console.log('👥 [ADMIN/MultiUserSelector] Fetching users...');
    setLoading(true);
    setError(null);

    try {
      const data = await getAdminUsers();
      console.log('👥 [ADMIN/MultiUserSelector] Fetched users:', data.users?.length || 0, 'users');
      setUsers(data.users || []);
    } catch (err) {
      console.error('❌ [ADMIN/MultiUserSelector] Failed to fetch users:', err);
      setError(err);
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
        background: '#fee2e2',
        border: '1px solid #ef4444',
        borderRadius: '6px',
        color: '#991b1b',
        fontSize: '13px'
      }}>
        <div style={{ fontWeight: 600 }}>Failed to load users</div>
        <div style={{ marginTop: '4px', fontSize: '12px' }}>{formatAdminError(error)}</div>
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
