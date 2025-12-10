import { useEffect, useRef, useState, useCallback } from "react";
import "./Intelligence.css";
import ChatPanel from "../components/ChatPanel";
import DailyBrief from "./DailyBrief";
import { fetchBriefHistory } from "../lib/tasksApi";
import HistoryPanel from "../components/history/HistoryPanel";
import { API_BASE_URL } from "../config";

export default function Intelligence() {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [personalChatId, setPersonalChatId] = useState(null);
  const [personalRoomId, setPersonalRoomId] = useState(null);
  const [loadingChat, setLoadingChat] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [completedItems, setCompletedItems] = useState([]);
  const [messagesByChat, setMessagesByChat] = useState({});
  const [currentMessages, setCurrentMessages] = useState([]);
  const [lastSeenAssistantMessageId, setLastSeenAssistantMessageId] = useState(null);
  const [hasNewAssistantMessages, setHasNewAssistantMessages] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(null);
  const [sidebarTab, setSidebarTab] = useState("history");

  const reloadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const data = await fetchBriefHistory();
      setHistoryItems(data?.items || data || []);
      setHistoryError(null);
    } catch (err) {
      console.error("Failed to load history:", err);
      setHistoryError("Failed to load history");
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    const loadMe = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/me`, { credentials: "include" });
        if (!res.ok) throw new Error("Not authenticated");
        const data = await res.json();
        setUser({ id: data.id, name: data.name || data.email || "You" });
      } catch (err) {
        console.error("Failed to load user", err);
      } finally {
        setLoadingUser(false);
      }
    };
    loadMe();
  }, []);

  useEffect(() => {
    const fetchPersonalAssistantChat = async () => {
      try {
        const response = await fetch("https://api.parallelos.ai/api/assistant/chat", {
          credentials: "include",
        });
        const data = await response.json();
        setPersonalRoomId(data.room_id);
        setPersonalChatId(data.chat_id);
      } catch (err) {
        console.error("Failed to fetch personal assistant chat:", err);
      } finally {
        setLoadingChat(false);
      }
    };
    fetchPersonalAssistantChat();
  }, []);

  useEffect(() => {
    if (personalChatId) {
      loadChatMessages();
    }
  }, [personalChatId]);

  useEffect(() => {
    reloadHistory();
  }, [reloadHistory]);

  const loadChatMessages = async () => {
    if (!personalChatId) return;
    try {
      const res = await fetch(
        `https://api.parallelos.ai/api/chats/${personalChatId}/messages`,
        { credentials: "include" }
      );
      const msgs = await res.json();
      const normalizedMsgs = Array.isArray(msgs) ? msgs : [];
      setMessagesByChat((prev) => ({
        ...prev,
        [personalChatId]: normalizedMsgs,
      }));
      setCurrentMessages(normalizedMsgs);
      if (normalizedMsgs.length > 0 && !lastSeenAssistantMessageId) {
        const lastId = normalizedMsgs[normalizedMsgs.length - 1]?.id;
        setLastSeenAssistantMessageId(lastId || null);
        setHasNewAssistantMessages(false);
      }
    } catch (err) {
      console.error("Failed to load assistant messages:", err);
    }
  };

  if (loadingUser || loadingChat) {
    return <div className="intelligence-loading">Loading your assistant…</div>;
  }

  return (
    <div className="intelligence-container">
      <div className="intelligence-layout">
        <div className="assistant-panel">
          <div className="assistant-header">
            <span className="assistant-icon">⭐</span>
            <div className="assistant-title">
              <h2>Parallel</h2>
              <p>Your AI Chief of Staff</p>
            </div>
            {hasNewAssistantMessages && <span className="assistant-unread-dot" />}
          </div>
          <div className="assistant-chat-wrap">
            <ChatPanel
              user={user}
              roomId={personalRoomId}
              chatId={personalChatId}
              initialMessages={currentMessages}
              onMessagesUpdate={(msgs) => {
                setMessagesByChat((prev) => ({
                  ...prev,
                  [personalChatId]: msgs || [],
                }));
                setCurrentMessages(msgs || []);
                if (Array.isArray(msgs) && msgs.length > 0) {
                  const lastMsg = msgs[msgs.length - 1];
                  const lastId = lastMsg?.id;
                  const isAssistant = lastMsg?.role === "assistant";
                  const isProactive = lastMsg?.metadata?.type === "proactive";
                  if (lastId && lastId !== lastSeenAssistantMessageId && (isAssistant || isProactive)) {
                    setHasNewAssistantMessages(true);
                    if (
                      isProactive &&
                      (lastMsg?.metadata?.trigger === "urgent_email" ||
                        lastMsg?.metadata?.trigger === "approaching_deadline")
                    ) {
                      if (toastTimer.current) clearTimeout(toastTimer.current);
                      setToast({ id: lastId, text: "New urgent assistant update" });
                      toastTimer.current = setTimeout(() => setToast(null), 3500);
                    }
                  }
                }
              }}
            />
          </div>
        </div>

        <div className="brief-panel">
          <DailyBrief onHistoryChange={reloadHistory} />
        </div>
      </div>

      <div
        className={`completed-sidebar ${sidebarOpen ? "open" : ""}`}
        onWheel={(e) => {
          const tabs = ["completed", "history"];
          const currentIdx = tabs.indexOf(sidebarTab);
          if (currentIdx === -1) return;
          const dir = e.deltaY > 0 ? 1 : -1;
          const nextIdx = Math.min(tabs.length - 1, Math.max(0, currentIdx + dir));
          if (nextIdx !== currentIdx) {
            setSidebarTab(tabs[nextIdx]);
          }
        }}
      >
        <div className="sidebar-header" style={{ alignItems: "center" }}>
          <div className="history-tabs">
            <button
              className={`history-tab ${sidebarTab === "completed" ? "active" : ""}`}
              onClick={() => setSidebarTab("completed")}
            >
              Completed
              <span className="history-count">{completedItems.length}</span>
            </button>
            <button
              className={`history-tab ${sidebarTab === "history" ? "active" : ""}`}
              onClick={() => setSidebarTab("history")}
            >
              History
            </button>
          </div>
          <button className="sidebar-close-btn" onClick={() => setSidebarOpen(false)}>
            ×
          </button>
        </div>

        {sidebarTab === "completed" ? (
          <div className="completed-list">
            {completedItems.length === 0 ? (
              <p className="empty-state">No completed items yet</p>
            ) : (
              completedItems.map((item, i) => (
                <div key={i} className="completed-item">
                  <div className="item-title completed">{item.title || "Item"}</div>
                  <button
                    className="undo-btn"
                    onClick={() =>
                      setCompletedItems((prev) => prev.filter((c) => c !== item))
                    }
                  >
                    ↶ Undo
                  </button>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="history-panel-wrapper">
            {historyLoading && <div className="history-loading">Loading history…</div>}
            {historyError && <div className="history-error">{historyError}</div>}
            {!historyLoading && !historyError && <HistoryPanel />}
          </div>
        )}
      </div>

      {!sidebarOpen && (
        <div
          style={{
            position: "fixed",
            right: 20,
            top: 90,
            display: "flex",
            flexDirection: "column",
            gap: 8,
            zIndex: 120,
          }}
        >
          {completedItems.length > 0 && (
            <button
              className="completed-toggle"
              onClick={() => {
                setSidebarTab("completed");
                setSidebarOpen(true);
              }}
            >
              ✓ {completedItems.length} Completed
            </button>
          )}
          <button
            className="history-toggle"
            onClick={() => {
              setSidebarTab("history");
              setSidebarOpen(true);
            }}
          >
            📜 History
          </button>
        </div>
      )}
      {toast && <div className="intelligence-toast">{toast.text}</div>}
    </div>
  );
}
