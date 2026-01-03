import React from "react";

const StageDetailsPanel = ({ stage, data }) => {
  if (!stage) {
    return (
      <div className="dashboard-stub">
        <h2>Stage Details</h2>
        <p>Select a stage to see inputs/outputs.</p>
      </div>
    );
  }

  const removedItems = data?.removed_items || data?.removed || [];

  return (
    <div className="dashboard-stub">
      <h2>Stage Details</h2>
      <p className="subhead">{stage}</p>
      <div className="stage-details-grid">
        <div>
          <strong>Items In:</strong> {data?.items_in ?? data?.input ?? data?.total_items ?? "?"}
        </div>
        <div>
          <strong>Items Out:</strong> {data?.items_out ?? data?.output ?? "?"}
        </div>
        {typeof data?.removed_count === "number" && (
          <div>
            <strong>Removed:</strong> {data.removed_count}
          </div>
        )}
      </div>
      {removedItems?.length > 0 && (
        <div className="removed-items">
          <strong>Items Removed:</strong>
          <ul>
            {removedItems.slice(0, 10).map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
            {removedItems.length > 10 && <li>...and {removedItems.length - 10} more</li>}
          </ul>
        </div>
      )}
    </div>
  );
};

export default StageDetailsPanel;
