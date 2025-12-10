import { useEffect, useRef, useState, useCallback } from "react";
import "./Intelligence.css";
import ChatPanel from "../components/ChatPanel";
import DailyBrief from "./DailyBrief";
import CompletedSidebar from "../components/brief/CompletedSidebar";
import HistorySidebar from "../components/brief/HistorySidebar";
import { fetchBriefHistory } from "../lib/tasksApi";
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
  const [historyOpen, setHistoryOpen] = useState(false);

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
      <div className={`intelligence-layout ${historyOpen ? "" : "history-collapsed"}`}>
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
                    if (isProactive && (lastMsg?.metadata?.trigger === "urgent_email" || lastMsg?.metadata?.trigger === "approaching_deadline")) {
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

        {historyOpen && (
          <div className="history-panel">
            <HistorySidebar
              inline
              isOpen
              showClose
              items={historyItems}
              loading={historyLoading}
              error={historyError}
              onClose={() => setHistoryOpen(false)}
            />
          </div>
        )}
      </div>

      <CompletedSidebar
        items={completedItems}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen((o) => !o)}
        onUndo={(item) =>
          setCompletedItems((prev) => prev.filter((c) => c !== item))
        }
      />
      {!sidebarOpen && completedItems.length > 0 && (
        <button className="completed-toggle" onClick={() => setSidebarOpen(true)}>
          ✓ {completedItems.length} Completed
        </button>
      )}
      {!historyOpen && (
        <button className="history-toggle" onClick={() => setHistoryOpen(true)}>
          📜 History
        </button>
      )}
      {toast && (
        <div className="intelligence-toast">
          {toast.text}
        </div>
      )}
    </div>
  );
}
