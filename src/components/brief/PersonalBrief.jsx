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
        <div key={idx} className="brief-item">
          <div className="brief-item-title">
            {item.title || item.subject || "Item"}
          </div>
          {item.detail && <div className="brief-item-sub">{item.detail}</div>}
          {item.snippet && <div className="brief-item-sub">{item.snippet}</div>}
          {item.link && (
            <a
              href={item.link}
              target="_blank"
              rel="noreferrer"
              className="brief-link"
            >
              Open
            </a>
          )}
        </div>
      ))}
    </div>
  );
}
