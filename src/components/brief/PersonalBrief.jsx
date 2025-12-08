import { useEffect } from "react";
import "./Brief.css";

// export default function PersonalBrief({ data = {} }) {
//   return (
//     <div className="brief-grid">
//       <BriefSection title="Top Priorities" items={data.priorities} />
//       <BriefSection title="Unread Email Summary" items={data.unread_emails} />
//       <BriefSection title="Upcoming Meetings" items={data.upcoming_meetings || data.calendar} />
//       <BriefSection title="Mentions & Follow-ups" items={data.mentions} />
//       <BriefSection title="Suggested Next Actions" items={data.actions} />
//     </div>
//   );
// }

export default function PersonalBrief({ data = {} }) {
  useEffect(() => {
    console.log("[PersonalBrief] Unread emails:", data?.unread_emails);
    console.log("[PersonalBrief] Sample email with link:", data?.unread_emails?.[0]);
  }, [data]);

  return (
    <div className="brief-grid">
      <BriefSection title="Top Priorities" items={data.priorities} />
      <BriefSection title="Unread Email Summary" items={data.unread_emails} />
      <BriefSection 
        title="Upcoming Meetings" 
        items={data.upcoming_meetings || data.calendar || []}  // ✅ Fallback
      />
      <BriefSection title="Mentions & Follow-ups" items={data.mentions || []} />
      <BriefSection title="Suggested Next Actions" items={data.actions} />
    </div>
  );
}

function BriefSection({ title, items }) {
  const list = Array.isArray(items) ? items : [];
  return (
    <div className="brief-card">
      <div className="brief-card-title">{title}</div>
      {list.length === 0 && <div className="brief-empty">No items.</div>}
      {list.map((item, idx) => (
        <BriefItem key={idx} item={item} />
      ))}
    </div>
  );
}

function BriefItem({ item = {} }) {
  const getItemLink = (it) => it.link || it.source?.link || null;
  const link = getItemLink(item);

  const handleClick = () => {
    if (link) {
      window.open(link, "_blank");
    }
  };

  return (
    <div
      className={`brief-item ${link ? "clickable" : ""}`}
      onClick={handleClick}
      style={{ cursor: link ? "pointer" : "default" }}
    >
      <div className="item-content">
        <div className="item-title">{item.title || item.subject || "Item"}</div>
        {item.detail && <div className="item-detail">{item.detail}</div>}
        {item.snippet && <div className="item-detail">{item.snippet}</div>}
        {item.deadline && <div className="item-deadline">⏰ {item.deadline}</div>}
        <span style={{ color: "red", fontSize: "10px" }}>
          {link ? "✓ has link" : "✗ no link"}
        </span>
      </div>
      {link && (
        <div className="item-action">
          {item.source_type === "email" || item.source?.type === "email" ? "📧" : "📅"}
        </div>
      )}
    </div>
  );
}
