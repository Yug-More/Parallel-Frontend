import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./Dashboard.css";
import Sidebar from "../components/Sidebar";
import ChatPanel from "../components/ChatPanel";
import SummaryPanel from "../components/SummaryPanel";
import TeamPanel from "../components/TeamPanel";
import { GitTextEditorPanel } from "../features/ide/GitTextEditorPanel";
import Manager from "./Manager";
import NotificationsPanel from "../components/NotificationsPanel";
import { fetchTeam, updateInboxTask } from "../lib/tasksApi";
import { API_BASE_URL } from "../config";
import Intelligence from "./Intelligence";
import SettingsPage from "./SettingsPage";

// ----- Small helper views -----

function TeamView({ user, statuses, liveLog }) {
  const summarize = (text) => {
    if (!text) return "thinking…";
    const cleaned = text.replace(/\s+/g, " ").trim();
    if (cleaned.length <= 100) return cleaned;
    return cleaned.slice(0, 97) + "…";
  };

  return (
    <div className="chat-wrapper glass">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Live work</p>
          <h2>Team activity</h2>
        </div>
      </div>

      {/* chips */}
      <TeamPanel user={user} statuses={statuses} />

      {/* small hint */}
      <p className="subhead">Updates stream here when Team is selected.</p>

      {/* NEW: live log */}
      <div className="team-live-log">
        <div className="team-live-log-header">
          <p className="eyebrow">Live log</p>
          {/* optional: small timestamp, etc. */}
        </div>

        {(!liveLog || liveLog.length === 0) && (
          <p className="subhead">No recent teammate messages yet.</p>
        )}

        {liveLog && liveLog.length > 0 && (
          <ul className="team-live-log-list">
            {liveLog.map((entry) => (
              <li key={entry.id} className="team-live-log-row">
                <span className="team-live-log-name">{entry.name}</span>
                <span className="team-live-log-text">
                  is working on: {summarize(entry.content)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function InboxView({ inbox, onTogglePin }) {
  return (
    <div className="chat-wrapper glass">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Inbox</p>
          <h2>Captured tasks</h2>
        </div>
      </div>
      {inbox.length === 0 && <p className="subhead">No tasks yet.</p>}
      <div className="inbox-list">
        {inbox.map((task) => (
          <div className={`inbox-item ${task.status === "done" ? "done" : ""}`} key={task.id}>
            <div className="inbox-title">
              {task.content}
              {task.pinned && (
                <span className="status-pill subtle" style={{ marginLeft: 8 }}>
                  Pinned
                </span>
              )}
              {Array.isArray(task.tags) && task.tags.includes("auto") && (
                <span className="status-pill subtle" style={{ marginLeft: 8 }}>
                  Auto
                </span>
              )}
              {Array.isArray(task.tags) && task.tags.includes("self-reminder") && (
                <span className="status-pill subtle" style={{ marginLeft: 8 }}>
                  Self reminder
                </span>
              )}
              {task.room_name && (
                <span className="status-pill subtle" style={{ marginLeft: 8 }}>
                  From {task.room_name}
                </span>
              )}
            </div>
            <div className="inbox-meta">
              <span>{task.status}</span>
              {task.priority && <span>{task.priority}</span>}
              <div style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
                <button
                  className="btn"
                  style={{ padding: "4px 8px" }}
                  onClick={() => onTogglePin(task)}
                >
                  {task.pinned ? "Unpin" : "Pin"}
                </button>
                {task.status !== "done" && (
                  <button
                    className="btn"
                    style={{ padding: "4px 8px" }}
                    onClick={() => onTogglePin(task, true)}
                  >
                    Mark done
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function IdeView() {
  return <GitTextEditorPanel />;
}

// ----- Main dashboard -----

export default function Dashboard() {
  const navigate = useNavigate();
  const [liveLog, setLiveLog] = useState([]);

  // User / auth
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [userError, setUserError] = useState("");

  // Room
  const [roomId, setRoomId] = useState(null);
  const [roomData, setRoomData] = useState(null);
  const [roomError, setRoomError] = useState("");
  const [loadingRoom, setLoadingRoom] = useState(true);

  // UI state
  const [activeTool, setActiveTool] = useState("Team");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => JSON.parse(localStorage.getItem("sidebarCollapsed") || "false")
  );
  const [rightRatio, setRightRatio] = useState(0.35); // fraction for right panel
  const containerRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  // Activity / team / inbox
  const [activityLog, setActivityLog] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);   // raw org users
  const [teamStatuses, setTeamStatuses] = useState([]); // what TeamPanel consumes
  const [inbox, setInbox] = useState([]);

  const [selectedRoomId, setSelectedRoomId] = useState(null);

  useEffect(() => {
    if (!roomData || !Array.isArray(roomData.messages)) {
      setLiveLog([]);
      return;
    }
  
    const latestBySender = {};
  
    for (const msg of roomData.messages) {
      // only treat human messages as "activity"
      if (msg.role !== "user") continue;
  
      const key = msg.sender_id || msg.sender_name || "unknown";
      if (
        !latestBySender[key] ||
        new Date(msg.created_at) > new Date(latestBySender[key].created_at)
      ) {
        latestBySender[key] = msg;
      }
    }
  
    const entries = Object.values(latestBySender)
      .map((msg) => ({
        id: msg.id,
        name: msg.sender_name || "Teammate",
        content: msg.content || "",
        at: msg.created_at,
      }))
      .sort((a, b) => new Date(b.at) - new Date(a.at)); // newest first
  
    setLiveLog(entries);
  }, [roomData]);

  // --- Fetch current user ---
  useEffect(() => {
    const fetchMe = async () => {
      try {
        setLoadingUser(true);
        const res = await fetch(`${API_BASE_URL}/api/me`, {
          credentials: "include",
        });
        if (res.ok) {
          const data = await res.json();
          console.log("🔍 /api/me response:", data); // DEBUG - you can remove this later
          setUser({
            id: data.id,
            name: data.name || data.email || "You",
            email: data.email,
            role: data.role,
            is_platform_admin: data.is_platform_admin,  // ✅ ADD THIS
          });
          setUserError("");
        } else {
          const text = await res.text();
          console.error("Failed /me", res.status, text);
          setUser(null);
          setUserError("Not logged in.");
        }
      } catch (err) {
        console.error("Error fetching /me", err);
        setUserError("Failed to reach server.");
      } finally {
        setLoadingUser(false);
      }
    };

    fetchMe();
  }, []);

  // --- Resolve canonical Team room once user is known ---
  useEffect(() => {
    if (!user || !user.id || roomId) return;

    const resolveRoom = async () => {
      try {
        setLoadingRoom(true);
        const res = await fetch(`${API_BASE_URL}/api/rooms/team/team`, {
          credentials: "include",
        });
        if (!res.ok) {
          const text = await res.text();
          console.error("Failed to resolve team room", res.status, text);
          setRoomError("Could not resolve team room.");
          return;
        }
        const data = await res.json();
        // RoomResponse has `room_id`
        setRoomId(data.room_id);
        setRoomData(data);
        setRoomError("");
      } catch (err) {
        console.error("Error resolving team room", err);
        setRoomError("Could not resolve team room.");
      } finally {
        setLoadingRoom(false);
      }
    };

    resolveRoom();
  }, [user, roomId]);

  // --- Load team members (all users in org) for Manager + activity view ---
  useEffect(() => {
    if (!user) return;

    const loadTeam = async () => {
      try {
        const members = (await fetchTeam()) || [];
        setTeamMembers(members);
      } catch (err) {
        console.error("Failed to load team for activity view", err);
      }
    };

    loadTeam();
    const id = setInterval(loadTeam, 10000); // simple polling for now
    return () => clearInterval(id);
  }, [user]);

  // --- Activity / status log + per-user statuses ---
  useEffect(() => {
    if (!user) return;

    const label =
      activeTool === "IDE"
        ? "Development"
        : activeTool === "Inbox"
        ? "Inbox review"
        : activeTool === "Team"
        ? "Team activity"
        : "In chat";

    // Local activity log entry for the current user
    const entry = {
      id: `${Date.now()}`,
      state: label,
      detail: `Switched to ${activeTool}`,
      at: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      name: user.name || "You",
    };
    setActivityLog((prev) => [entry, ...prev].slice(0, 6));

    // Build statuses for ALL teammates in org
    const baseMembers = teamMembers.length ? teamMembers : [user];

    const statuses = baseMembers.map((m) => {
      const isSelf = m.id === user.id;
      const displayName = m.name || m.email || "Teammate";
      const primaryRole =
        (Array.isArray(m.roles) && m.roles[0]) || m.role || "Teammate";

      return {
        name: displayName,
        role: isSelf ? label : primaryRole,
        state: isSelf ? "active" : "online",
      };
    });

    setTeamStatuses(statuses);
  }, [activeTool, user, teamMembers]);

  // --- Fetch room details (poll) ---
  useEffect(() => {
    if (!roomId) return;

    const fetchRoom = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/rooms/${roomId}`, {
          credentials: "include",
        });
        if (res.ok) {
          const data = await res.json();
          setRoomData(data);
        }
      } catch {
        // ignore transient errors
      }
    };

    fetchRoom();
    const id = setInterval(fetchRoom, 5000);
    return () => clearInterval(id);
  }, [roomId]);

  useEffect(() => {
    if (!user || !user.id) return;
  
    const resolveRoom = async () => {
      try {
        setLoadingRoom(true);
        
        // If we have a selected room, use it
        if (selectedRoomId) {
          const res = await fetch(`${API_BASE_URL}/api/rooms/${selectedRoomId}`, {
            credentials: "include",
          });
          if (res.ok) {
            const data = await res.json();
            setRoomId(selectedRoomId);
            setRoomData(data);
            setRoomError("");
          }
          return;
        }
        
        // Otherwise, resolve team room as default
        const res = await fetch(`${API_BASE_URL}/api/rooms/team/team`, {
          credentials: "include",
        });
        if (!res.ok) {
          const text = await res.text();
          console.error("Failed to resolve team room", res.status, text);
          setRoomError("Could not resolve team room.");
          return;
        }
        const data = await res.json();
        setRoomId(data.room_id);
        setRoomData(data);
        setSelectedRoomId(data.room_id); // Set as selected
        setRoomError("");
      } catch (err) {
        console.error("Error resolving room", err);
        setRoomError("Could not resolve room.");
      } finally {
        setLoadingRoom(false);
      }
    };
  
    resolveRoom();
  }, [user, selectedRoomId]); // Note: added selectedRoomId to dependencies

  const handleLogout = async () => {
    try {
      await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // ignore
    } finally {
      window.location.reload();
    }
  };

  const togglePin = async (task, markDone = false) => {
    if (!user?.id || !task?.id) return;
    try {
      const payload = markDone
        ? { status: "done" }
        : { pinned: !task.pinned };
      const updated = await updateInboxTask(user.id, task.id, payload);
      setInbox((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? {
                ...t,
                pinned:
                  updated?.pinned ?? (markDone ? t.pinned : !task.pinned),
                status: updated?.status || (markDone ? "done" : t.status),
              }
            : t
        )
      );
    } catch (err) {
      console.error("Failed to toggle pin", err);
    }
  };

  // --- Right-hand panel routing ---
  const renderRight = () => {
    if (activeTool === "Manager") return <Manager currentUser={user} />;

    if (activeTool === "Team")
      return (
        <>
          <TeamView user={user} statuses={teamStatuses} liveLog={liveLog} />
          <NotificationsPanel user={user} />
        </>
      );

    if (activeTool === "Inbox")
      return <InboxView inbox={inbox} onTogglePin={togglePin} />;

    if (activeTool === "IDE") return <IdeView />;

    return (
      <SummaryPanel
        user={user}
        activeTool={activeTool}
        activityLog={activityLog}
        roomData={roomData}
      />
    );
  };

  useEffect(() => {
    localStorage.setItem("sidebarCollapsed", JSON.stringify(sidebarCollapsed));
  }, [sidebarCollapsed]);

  const location = useLocation();
  const isIntelligence = location.pathname.startsWith("/app/intelligence");
  const isSettings = location.pathname.startsWith("/app/settings");

  useEffect(() => {
    if (isIntelligence || isSettings) {
      setActiveTool("");
    }
  }, [isIntelligence, isSettings]);

  useEffect(() => {
    const move = (e) => {
      if (!dragging || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const sidebarWidth = sidebarCollapsed ? 80 : 260;
      const usable = rect.width - sidebarWidth;
      const x = e.clientX - rect.left - sidebarWidth;
      const ratio = Math.min(Math.max(x / usable, 0.2), 0.6);
      setRightRatio(1 - ratio);
    };
    const up = () => setDragging(false);
    if (dragging) {
      window.addEventListener("mousemove", move);
      window.addEventListener("mouseup", up);
    }
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
  }, [dragging, sidebarCollapsed]);

  const handleNavSelect = (label) => {
    setActiveTool(label);
    if (isIntelligence || isSettings) {
      navigate("/app");
    }
  };

  const sidebarWidth = sidebarCollapsed ? "80px" : "260px";
  const chatFraction = 1 - rightRatio;
  const containerStyle = {
    gridTemplateColumns: `${sidebarWidth} ${chatFraction}fr ${rightRatio}fr`,
  };
  const containerClass = sidebarCollapsed
    ? "dashboard-container collapsed"
    : "dashboard-container";

  // ----- Top-level loading / error guards -----

  if (loadingUser) {
    return <div className="dashboard-loading">Loading your workspace…</div>;
  }

  if (!user) {
    return (
      <div className="dashboard-loading">
        {userError || "You’re not logged in."}
      </div>
    );
  }

  if (loadingRoom && !roomId && !roomError) {
    return (
      <div className="dashboard-loading">
        Setting up your team room…
      </div>
    );
  }

  if (roomError && !roomId) {
    return (
      <div className="dashboard-loading">
        {roomError || "Could not load your team room."}
      </div>
    );
  }

  // ----- Main layout -----

  return (
    <div className={containerClass} style={containerStyle} ref={containerRef}>
      <Sidebar
        active={activeTool}
        onSelect={handleNavSelect}
        onToggle={() => setSidebarCollapsed((c) => !c)}
        onLogout={handleLogout}
        currentRoomId={roomId}
        onRoomSelect={setSelectedRoomId}
        currentUser={user}
        collapsed={sidebarCollapsed}
        onCollapseToggle={(next) =>
          setSidebarCollapsed((c) =>
            typeof next === "boolean" ? next : !c
          )
        }
      />

      {isIntelligence ? (
        <div style={{ gridColumn: "span 2", width: "100%", padding: 12 }}>
          <Intelligence />
        </div>
      ) : isSettings ? (
        <div style={{ gridColumn: "span 2", width: "100%", padding: 12 }}>
          <SettingsPage />
        </div>
      ) : activeTool === "Manager" ? (
        <div style={{ gridColumn: "span 2", width: "100%" }}>
          <Manager currentUser={user} />
        </div>
      ) : (
        <>
          <ChatPanel user={user} roomId={roomId} />
          {!isIntelligence && !isSettings && (
            <div
              className="split-resizer"
              onMouseDown={() => setDragging(true)}
              title="Drag to resize"
            />
          )}
          {!isIntelligence && !isSettings && renderRight()}
        </>
      )}
    </div>
  );
}
