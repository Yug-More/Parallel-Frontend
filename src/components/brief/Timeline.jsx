import { useMemo } from "react";
import "./Timeline.css";

export default function Timeline({
  data = {},
  items,
  onComplete = () => {},
  onDelete = () => {},
  onRefresh = null,
}) {
  // Support both shapes: {1d,7d,28d} and {today,this_week,this_month}
  const timelineData = items || data || {};
  const timeframes = useMemo(
    () => [
      {
        key: "today",
        fallbacks: ["1d"],
        title: "Daily Goals",
        icon: "",
        empty: "No critical tasks today 🎉",
      },
      {
        key: "this_week",
        fallbacks: ["7d"],
        title: "Weekly Focus",
        icon: "",
        empty: "No tasks scheduled this week",
      },
      {
        key: "this_month",
        fallbacks: ["28d"],
        title: "Monthly Objectives",
        icon: "",
        empty: "No monthly goals set",
      },
    ],
    []
  );

  return (
    <div className="timeline-container">
      {timeframes.map((tf) => {
        const section =
          timelineData?.[tf.key] ||
          (tf.fallbacks || []).reduce(
            (acc, alt) => acc || timelineData?.[alt],
            null
          ) ||
          {};
        const count = getTotalTaskCount(section);
        return (
          <TimelineSection
            key={tf.key}
            title={tf.title}
            icon={tf.icon}
            count={count}
            items={section}
            emptyMessage={tf.empty}
            onComplete={onComplete}
            onDelete={onDelete}
            onRefresh={tf.key === "today" ? onRefresh : null}
          />
        );
      })}
    </div>
  );
}

function TimelineSection({
  title,
  icon,
  count,
  items,
  emptyMessage,
  onComplete,
  onDelete,
  onRefresh,
}) {
  return (
    <div className="timeline-section">
      <div className="section-header">
        <div className="section-title-wrap">
          <span className="section-icon">{icon}</span>
          <h2>{title}</h2>
          <span className="task-count-badge">
            {count} {count === 1 ? "task" : "tasks"}
          </span>
        </div>
      </div>

      <div className="section-content">
        {count === 0 ? (
          <div className="empty-timeline-section">
            <p className="empty-message">{emptyMessage}</p>
            {onRefresh && (
              <button className="refresh-timeline-btn" onClick={onRefresh}>
                🔄 Refresh Timeline
              </button>
            )}
          </div>
        ) : (
          ["critical", "high", "normal"].map(
            (priority) =>
              Array.isArray(items?.[priority]) &&
              items[priority].map((task) => (
                <TaskCard
                  key={task.signature || task.id || task.title}
                  task={task}
                  priority={priority}
                  onComplete={onComplete}
                  onDelete={onDelete}
                />
              ))
          )
        )}
      </div>
    </div>
  );
}

function TaskCard({ task = {}, priority = "normal", onComplete, onDelete }) {
  const signature = task.signature || task.id || task.title;
  const priorityBorder = {
    critical: "border-red-500",
    high: "border-yellow-500",
    normal: "border-gray-300",
  }[priority];
  const deadlineText = formatDeadline(task.deadline || task.date);

  return (
    <div className={`task-card ${priorityBorder}`}>
      <div className="task-top">
        <div className="task-titles">
          <h3>{task.title || "Task"}</h3>
          {task.detail || task.description ? <p>{task.detail || task.description}</p> : null}
          {deadlineText && (
            <span className="task-deadline">
              <span role="img" aria-label="deadline">
                ⏰
              </span>{" "}
              {deadlineText}
            </span>
          )}
        </div>
        <div className="task-actions">
          <button onClick={() => onComplete({ ...task, signature })} title="Complete">
            ✓
          </button>
          <button onClick={() => onDelete({ ...task, signature })} title="Delete">
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}

// Helpers
function getTotalTaskCount(data) {
  if (!data) return 0;
  return ["critical", "high", "normal"].reduce((sum, key) => sum + ((data[key] || []).length || 0), 0);
}

function formatDeadline(deadline) {
  if (!deadline) return "";
  const date = new Date(deadline);
  const now = new Date();
  const diffHours = (date - now) / (1000 * 60 * 60);
  if (diffHours < 0) return date.toLocaleString();
  if (diffHours < 1) return `Due in ${Math.round(diffHours * 60)} minutes`;
  if (diffHours < 24) return `Due in ${Math.round(diffHours)} hours`;
  return date.toLocaleDateString();
}
