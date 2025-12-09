import { useState, useMemo, useEffect, useRef } from "react";
import "./Timeline.css";

export default function Timeline({ data = {}, onComplete = () => {}, onDelete = () => {}, completingItem = null, showApprovedBadge = false }) {
  const [expanded, setExpanded] = useState("1d"); // default expand today
  useEffect(() => {
    console.log("[Timeline] Timeline data:", data);
    console.log("[Timeline] 1D items:", data?.["1d"]);
  }, [data]);

  const timeframes = useMemo(
    () => [
      { key: "1d", label: "1D", description: "Today's Critical Path", icon: "🔥" },
      { key: "7d", label: "7D", description: "This Week", icon: "📅" },
      { key: "28d", label: "28D", description: "This Month", icon: "🌟" },
    ],
    []
  );

  const hasAnyData = timeframes.some((tf) => hasTasks(data[tf.key]));

  return (
    <div className="timeline-container">
      <div className="timeline-title-row">
        <h2 className="timeline-title">Timeline</h2>
        {!hasAnyData && <span className="timeline-empty">No timeline items yet.</span>}
      </div>

      {timeframes.map((tf) => (
        <TimeframeCard
          key={tf.key}
          timeframe={tf}
          data={data?.[tf.key] || {}}
          isExpanded={expanded === tf.key}
          onToggle={() => setExpanded(expanded === tf.key ? null : tf.key)}
          onComplete={onComplete}
          onDelete={onDelete}
          completingItem={completingItem}
        />
      ))}
    </div>
  );
}

function TimeframeCard({ timeframe, data, isExpanded, onToggle, onComplete, onDelete, completingItem, showApprovedBadge }) {
  const taskCount = getTotalTaskCount(data);
  const progress = calculateProgress(data);

  return (
    <div className={`timeframe-card ${isExpanded ? "expanded" : ""}`}>
      <button className="timeframe-header" onClick={onToggle}>
        <div className="timeframe-label">
          <span className="timeframe-key">
            {timeframe.icon} {timeframe.label}
          </span>
          <span className="timeframe-description">{timeframe.description}</span>
        </div>

        <div className="timeframe-progress">
          <ProgressBar completed={progress} />
          <span className="task-count">
            {taskCount} {taskCount === 1 ? "task" : "tasks"}
          </span>
        </div>

        <span className="expand-icon" aria-hidden="true">
          {isExpanded ? "▼" : "▶"}
        </span>
      </button>

      {isExpanded && (
        <div className="timeframe-content">
          {timeframe.key === "1d" && (
            <OneDayView data={data} onComplete={onComplete} onDelete={onDelete} completingItem={completingItem} showApprovedBadge={showApprovedBadge} />
          )}
          {timeframe.key === "7d" && (
            <SevenDayView data={data} onComplete={onComplete} onDelete={onDelete} completingItem={completingItem} showApprovedBadge={showApprovedBadge} />
          )}
          {timeframe.key === "28d" && (
            <TwentyEightDayView data={data} onComplete={onComplete} onDelete={onDelete} completingItem={completingItem} showApprovedBadge={showApprovedBadge} />
          )}
        </div>
      )}
    </div>
  );
}

function OneDayView({ data, onComplete, onDelete, completingItem, showApprovedBadge }) {
  return (
    <div className="day-view">
      {data.critical?.length > 0 && (
        <TaskSection title="🔥 CRITICAL" items={data.critical} tone="critical" onComplete={onComplete} onDelete={onDelete} completingItem={completingItem} showApprovedBadge={showApprovedBadge} />
      )}
      {data.high_priority?.length > 0 && (
        <TaskSection title="⚡ HIGH PRIORITY" items={data.high_priority} tone="high" onComplete={onComplete} onDelete={onDelete} completingItem={completingItem} showApprovedBadge={showApprovedBadge} />
      )}
      {!hasTasks(data) && <div className="timeline-empty">No critical tasks today ✨</div>}
    </div>
  );
}

function SevenDayView({ data, onComplete, onDelete, completingItem, showApprovedBadge }) {
  return (
    <div className="week-view">
      {data.milestones?.length > 0 && (
        <TaskSection title="🎯 MILESTONES" items={data.milestones} tone="milestone" onComplete={onComplete} onDelete={onDelete} completingItem={completingItem} showApprovedBadge={showApprovedBadge} />
      )}
      {data.upcoming?.length > 0 && (
        <TaskSection title="📅 UPCOMING" items={data.upcoming} tone="upcoming" onComplete={onComplete} onDelete={onDelete} completingItem={completingItem} showApprovedBadge={showApprovedBadge} />
      )}
      {!hasTasks(data) && <div className="timeline-empty">Nothing scheduled for this week.</div>}
    </div>
  );
}

function TwentyEightDayView({ data, onComplete, onDelete, completingItem, showApprovedBadge }) {
  return (
    <div className="month-view">
      {data.goals?.length > 0 && (
        <TaskSection title="🌟 BIG GOALS" items={data.goals} tone="goal" onComplete={onComplete} onDelete={onDelete} completingItem={completingItem} showApprovedBadge={showApprovedBadge} />
      )}
      {data.progress && <ProgressSection progress={data.progress} />}
      {!hasTasks(data) && !data.progress && (
        <div className="timeline-empty">No goals set for this month.</div>
      )}
    </div>
  );
}

const isSameItem = (a, b) => {
  if (!a || !b) return false;
  if (a.source_id && b.source_id && a.source_id === b.source_id) return true;
  return a.title === b.title && a.source_type === b.source_type;
};

function useLongPress(callback, ms = 800) {
  const [start, setStart] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    if (start) {
      timerRef.current = setTimeout(callback, ms);
    } else {
      clearTimeout(timerRef.current);
    }
    return () => clearTimeout(timerRef.current);
  }, [start, callback, ms]);

  return {
    onMouseDown: () => setStart(true),
    onMouseUp: () => setStart(false),
    onMouseLeave: () => setStart(false),
    onTouchStart: () => setStart(true),
    onTouchEnd: () => setStart(false),
  };
}

function TaskSection({ title, items, tone, onComplete, onDelete, completingItem, showApprovedBadge }) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return (
    <div className="task-section">
      <h4 className={`section-title ${tone || ""}`}>{title}</h4>
      <div className="task-list">
        {items.map((item, idx) => (
          <TaskCard
            key={idx}
            item={item}
            variant={tone}
            onComplete={onComplete}
            onDelete={onDelete}
            isCompleting={isSameItem(item, completingItem)}
            showApprovedBadge={showApprovedBadge}
          />
        ))}
      </div>
    </div>
  );
}

function TaskCard({ item = {}, variant, onComplete = () => {}, onDelete = () => {}, isCompleting, showApprovedBadge = false }) {
  const getItemLink = (it) => it.link || it.source?.link || null;
  const link = getItemLink(item);
  const handleClick = () => {
    if (link) {
      window.open(link, "_blank");
    }
  };
  const longPressProps = useLongPress(() => onComplete(item));

  return (
    <div
      className={`task-card task-${variant || ""} ${
        link ? "clickable" : ""
      } ${isCompleting ? "completing" : ""}`}
      onClick={(e) => {
        if (e.target.closest(".delete-btn")) return;
        handleClick();
      }}
      style={{ cursor: link ? "pointer" : "default" }}
      {...longPressProps}
    >
      {isCompleting && <div className="completion-overlay" />}
      <button
        className="delete-btn"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(item);
        }}
        title="Delete without completing"
      >
        ×
      </button>
      <div className="task-title">{item.title || "Task"}</div>
      {item.detail && <div className="task-detail">{item.detail}</div>}
      {item.deadline && <div className="task-deadline">⏰ {item.deadline}</div>}
      {item.date && <div className="task-deadline">📅 {item.date}</div>}
      {showApprovedBadge && <span className="approved-badge approved-task">✓ Approved</span>}
      {link && (
        <div className="task-source-icon">
          {item.source?.type === "email" ? "📧" : "📅"}
        </div>
      )}
    </div>
  );
}

function ProgressBar({ completed }) {
  return (
    <div className="progress-bar">
      <div className="progress-fill" style={{ width: `${completed}%` }} />
    </div>
  );
}

function ProgressSection({ progress }) {
  const entries = progress && typeof progress === "object" ? Object.entries(progress) : [];
  if (!entries.length) return null;
  return (
    <div className="progress-section">
      <h4 className="section-title goal">📊 PROGRESS</h4>
      {entries.map(([key, value]) => (
        <div key={key} className="progress-item">
          <span className="progress-label">{formatLabel(key)}</span>
          <span className="progress-value">{String(value)}</span>
        </div>
      ))}
    </div>
  );
}

// Helper functions
function hasTasks(data) {
  if (!data) return false;
  return Object.values(data).some((section) => Array.isArray(section) && section.length > 0);
}

function getTotalTaskCount(data) {
  if (!data) return 0;
  let count = 0;
  Object.values(data).forEach((section) => {
    if (Array.isArray(section)) count += section.length;
  });
  return count;
}

function calculateProgress(data) {
  const total = getTotalTaskCount(data);
  if (total === 0) return 0;
  // Simple heuristic: 10% per item, capped at 100%
  return Math.min(total * 10, 100);
}

function formatLabel(key) {
  return key.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}
