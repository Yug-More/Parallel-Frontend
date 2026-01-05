import { useState, useEffect } from 'react';
import { getWaitlistSubmissions, formatAdminError } from '../../../api/adminApi';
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

    try {
      const data = await getWaitlistSubmissions();
      console.log('🎯 [ADMIN/Waitlist] Submissions loaded:', data?.submissions?.length || 0);
      setSubmissions(data?.submissions || []);
    } catch (err) {
      console.error('❌ [ADMIN/Waitlist] Failed to load submissions:', err);
      setError(err);
    } finally {
      setLoading(false);
    }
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
        <div style={{ fontWeight: 600, marginBottom: '8px' }}>Failed to load waitlist submissions</div>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: '12px', fontFamily: 'monospace', margin: 0 }}>
          {formatAdminError(error)}
        </pre>
        {error.status && (
          <details style={{ marginTop: '12px', fontSize: '12px' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 500 }}>
              Error Details (HTTP {error.status})
            </summary>
            <pre style={{ marginTop: '8px', padding: '12px', background: 'rgba(0,0,0,0.05)', borderRadius: '4px', overflow: 'auto' }}>
              {JSON.stringify(error, null, 2)}
            </pre>
          </details>
        )}
        <button onClick={fetchSubmissions} style={{ marginTop: '12px', padding: '8px 16px', background: '#dc2626', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px' }}>
          Retry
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
