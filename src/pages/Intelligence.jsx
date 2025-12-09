import { useEffect, useState } from "react";
import "./Intelligence.css";
import ChatPanel from "../components/ChatPanel";
import DailyBrief from "./DailyBrief";
import CompletedSidebar from "../components/brief/CompletedSidebar";
import { API_BASE_URL } from "../config";

export default function Intelligence() {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [personalChatId, setPersonalChatId] = useState(null);
  const [personalRoomId, setPersonalRoomId] = useState(null);
  const [loadingChat, setLoadingChat] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [completedItems, setCompletedItems] = useState([]);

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

  if (loadingUser || loadingChat) {
    return <div className="intelligence-loading">Loading your assistant…</div>;
  }

  return (
    <div className="intelligence-container">
      <div className="intelligence-split">
        <div className="assistant-panel">
          <div className="assistant-header">
            <span className="assistant-icon">⭐</span>
            <div className="assistant-title">
              <h2>Parallel</h2>
              <p>Your AI Chief of Staff</p>
            </div>
          </div>
          <div className="assistant-chat-wrap">
            <ChatPanel user={user} roomId={personalRoomId} chatId={personalChatId} />
          </div>
        </div>

        <div className="brief-panel">
          <DailyBrief />
        </div>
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
    </div>
  );
}
