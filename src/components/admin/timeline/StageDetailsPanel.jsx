const StageDetailsPanel = ({ stage, data }) => {
  return (
    <div className="dashboard-stub">
      <h2>Stage Details: {stage}</h2>
      <p>Coming soon...</p>
      {data && (
        <pre style={{ textAlign: 'left', fontSize: '12px', color: '#6b7280' }}>
          {JSON.stringify(data, null, 2)}
        </pre>
      )}
    </div>
  );
};

export default StageDetailsPanel;
