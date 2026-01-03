const AIProcessingPanel = ({ data, timeline }) => {
  return (
    <div className="dashboard-stub">
      <h2>AI Processing</h2>
      <p>Coming soon...</p>
      {data && (
        <div style={{ textAlign: 'left', fontSize: '12px', color: '#6b7280', marginTop: '16px' }}>
          <p>Items sent: {data.items_sent || 0}</p>
          <p>Items returned: {data.items_returned || 0}</p>
        </div>
      )}
    </div>
  );
};

export default AIProcessingPanel;
