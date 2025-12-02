import { useState, useEffect, useMemo } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import "./Auth.css";
import "./Intelligence.css";
import DailyBrief from "./DailyBrief";
import OrgMap from "./OrgMap";
import Outbound from "./Outbound";

const tabs = [
  { id: "personal", label: "Personal", to: "personal" },
  { id: "org", label: "Organization", to: "org" },
  { id: "outbound", label: "Outbound", to: "outbound" },
];

export default function Intelligence() {
  const location = useLocation();
  const navigate = useNavigate();
  const [active, setActive] = useState("personal");

  useEffect(() => {
    const parts = location.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1];
    if (tabs.find((t) => t.id === last)) {
      setActive(last);
    }
  }, [location.pathname]);

  const content = useMemo(() => {
    if (active === "org") return <OrgMap />;
    if (active === "outbound") return <Outbound />;
    return <DailyBrief />;
  }, [active]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <h2>Intelligence</h2>
          <p className="subhead">
            Personal, organization, and outbound insights.
          </p>
        </div>
      </div>

      <div className="int-tabs">
        {tabs.map((t) => (
          <NavLink
            key={t.id}
            to={t.to}
            className={({ isActive }) =>
              `int-tab ${isActive || active === t.id ? "active" : ""}`
            }
            onClick={() => {
              setActive(t.id);
              navigate(t.to, { replace: true });
            }}
          >
            {t.label}
          </NavLink>
        ))}
      </div>

      <div style={{ marginTop: 8 }}>{content}</div>
    </div>
  );
}
