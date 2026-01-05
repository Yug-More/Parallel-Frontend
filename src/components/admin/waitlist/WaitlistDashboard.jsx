import { useState, useEffect } from 'react';
import { getWaitlistSubmissions } from '../../../api/adminApi';
import AdminDebugPanel from '../shared/AdminDebugPanel';
import './WaitlistDashboard.css';

const WaitlistDashboard = () => {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const fetchSubmissions = async () => {
    console.log('🎯 [ADMIN/Waitlist] Fetching waitlist submissions...');
    setLoading(true);
    setError(null);

    const response = await getWaitlistSubmissions();
    console.log('🎯 [ADMIN/Waitlist] Response:', response);

    if (response.success) {
      console.log('🎯 [ADMIN/Waitlist] Submissions loaded:', response.data?.submissions?.length || 0);
      setSubmissions(response.data?.submissions || []);
    } else {
      console.error('❌ [ADMIN/Waitlist] Failed to load submissions:', response.error);
      setError(response);
    }

    setLoading(false);
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return '—';
    return new Date(timestamp).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return <div className="waitlist-loading">Loading submissions...</div>;
  }

  if (error) {
    return (
      <div className="waitlist-error">
        <div style={{ fontWeight: 600, marginBottom: '8px' }}>
          Failed to load waitlist submissions
        </div>

        <AdminDebugPanel response={error} />

        <button
          onClick={fetchSubmissions}
          style={{
            marginTop: '16px',
            padding: '10px 18px',
            background: '#dc2626',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: 600
          }}
        >
          🔄 Retry
        </button>
      </div>
    );
  }

  return (
    <div className="waitlist-dashboard">
      <div className="waitlist-header">
        <div>
          <h2>Founding Partner Applications</h2>
          <p className="waitlist-subtitle">Review and manage incoming applications</p>
        </div>
        <div className="waitlist-actions">
          <div className="waitlist-count">
            Total: <strong>{submissions.length}</strong>
          </div>
          <button onClick={fetchSubmissions} className="refresh-btn">
            🔄 Refresh
          </button>
        </div>
      </div>

      {submissions.length === 0 ? (
        <div className="empty-state">
          No applications yet. Share the landing page to get started!
        </div>
      ) : (
        <div className="submissions-list">
          {submissions.map((sub, idx) => (
            <div key={idx} className="submission-card">
              <div className="submission-header">
                <h3>{sub.name || '—'}</h3>
                <span className="submission-date">
                  {formatDate(sub.timestamp)}
                </span>
              </div>

              <div className="submission-details">
                <div className="detail-row">
                  <span className="label">Email</span>
                  <a href={`mailto:${sub.email}`} className="detail-value">
                    {sub.email || '—'}
                  </a>
                </div>
                <div className="detail-row">
                  <span className="label">Company</span>
                  <span className="detail-value">{sub.company || '—'}</span>
                </div>
                <div className="detail-row">
                  <span className="label">Team Size</span>
                  <span className="detail-value">{sub.teamSize || '—'}</span>
                </div>
                <div className="detail-row">
                  <span className="label">Role</span>
                  <span className="detail-value">{sub.role || '—'}</span>
                </div>
              </div>

              {sub.problems && (
                <div className="submission-problems">
                  <span className="label">Problems to solve</span>
                  <p>{sub.problems}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default WaitlistDashboard;
