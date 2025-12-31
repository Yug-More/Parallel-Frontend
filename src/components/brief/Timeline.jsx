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
        empty: "No urgent tasks today 🎉",
      },
      {
        key: "this_week",
        fallbacks: ["7d"],
        title: "Weekly Focus",
        icon: "",
        empty: "Week is clear - great planning!",
      },
      {
        key: "this_month",
        fallbacks: ["28d"],
        title: "Monthly Objectives",
        icon: "",
        empty: "No monthly milestones set yet",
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
          ["urgent", "normal"].map(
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
    urgent: "border-urgent",
    normal: "border-normal",
  }[priority];

  // Extract deadline from multiple sources, including from detail field if missing
  let deadline = task.deadline || task.date;
  const description = task.detail || task.description;

  // If no deadline but description contains ISO timestamp, extract it
  if (!deadline && description) {
    const isoMatch = description.match(/\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}/i);
    if (isoMatch) {
      deadline = isoMatch[0].replace(' ', 'T'); // Normalize space to T
    }
  }

  const deadlineText = formatDeadline(deadline);
  const relativeTime = formatRelativeTime(deadline);
  const isRecurring = task.is_recurring === true;

  // Filter out raw ISO timestamp patterns from description (both T and space separators, case insensitive)
  const cleanDescription = description
    ? description.replace(/Scheduled for \d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}\.?/gi, '')
                 .replace(/Tasks at \d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}\.?/gi, '')
                 .trim()
    : '';

  return (
    <div className={`task-card ${priorityBorder} ${isRecurring ? 'recurring' : ''}`}>
      <div className="task-top">
        <div className="task-titles">
          <div className="task-title-row">
            <h3>{task.title || "Task"}</h3>
            {isRecurring && (
              <span className="recurrence-badge" title={task.recurrence_description || "Recurring event"}>
                🔁 {task.recurrence_description || "Recurring"}
              </span>
            )}
          </div>
          {cleanDescription ? <p>{cleanDescription}</p> : null}
          {isRecurring && task.instance_count > 1 && (
            <div className="recurrence-info">
              <span className="instance-count">
                {task.instance_count} upcoming occurrence{task.instance_count !== 1 ? 's' : ''}
              </span>
              {task.next_occurrence && (
                <span className="next-occurrence">
                  Next: {formatDeadline(task.next_occurrence)}
                </span>
              )}
            </div>
          )}
          {deadlineText && !isRecurring && (
            <div className="task-deadline-container">
              <span className="task-deadline-date">
                <span role="img" aria-label="deadline">⏰</span> {deadlineText}
              </span>
              {relativeTime && (
                <span className="task-deadline-relative">({relativeTime})</span>
              )}
            </div>
          )}
        </div>
        <div className="task-actions">
          <button onClick={() => onComplete({ ...task, signature })} title="Complete">
            ✓
          </button>
          <button
            onClick={() => onDelete({ ...task, signature })}
            title={isRecurring && task.instance_count > 1
              ? `Delete all ${task.instance_count} occurrences`
              : "Delete"}
          >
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
  return ["urgent", "normal"].reduce((sum, key) => sum + ((data[key] || []).length || 0), 0);
}

function formatDeadline(deadline) {
  if (!deadline) return "";

  const date = new Date(deadline);
  const now = new Date();

  // Compare calendar dates (ignoring time)
  const deadlineDate = date.toDateString();
  const todayDate = now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowDate = tomorrow.toDateString();

  // Format time
  const timeStr = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });

  // Determine day label
  let dayLabel;
  if (deadlineDate === todayDate) {
    dayLabel = "today";
  } else if (deadlineDate === tomorrowDate) {
    dayLabel = "tomorrow";
  } else {
    const options = { weekday: 'long', month: 'short', day: 'numeric' };
    dayLabel = date.toLocaleDateString('en-US', options);
  }

  return `${dayLabel} at ${timeStr}`;
}

function formatRelativeTime(deadline) {
  if (!deadline) return "";
  const date = new Date(deadline);
  const now = new Date();
  const diffHours = (date - now) / (1000 * 60 * 60);

  if (diffHours < 0) return "Overdue";
  if (diffHours < 1) return `in ${Math.round(diffHours * 60)} min`;
  if (diffHours < 24) return `in ${Math.round(diffHours)} hrs`;
  const diffDays = Math.round(diffHours / 24);
  return `in ${diffDays} day${diffDays > 1 ? 's' : ''}`;
}
