import { useState, useEffect } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import "./Auth.css";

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

  return (
    <div className="auth-container">
      <div
        className="auth-card glass"
        style={{ width: "100%", maxWidth: 980, textAlign: "left" }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <h2 className="auth-title">Intelligence</h2>
            <p className="auth-subtitle">
              Personal, organization, and outbound insights.
            </p>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 8,
            marginTop: 12,
            borderBottom: "1px solid var(--border)",
            paddingBottom: 8,
          }}
        >
          {tabs.map((t) => (
            <NavLink
              key={t.id}
              to={t.to}
              className={({ isActive }) =>
                `btn ${isActive || active === t.id ? "active" : ""}`
              }
              onClick={() => setActive(t.id)}
              style={{
                background:
                  active === t.id ? "var(--panel-glass)" : "var(--code-bg)",
              }}
            >
              {t.label}
            </NavLink>
          ))}
        </div>

        <div style={{ marginTop: 12 }}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
