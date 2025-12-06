import { useMemo, useState, useEffect, useCallback } from "react";
import "./ChatPanel.css";
import ChatBubble from "./ChatBubble";
import { API_BASE_URL } from "../config";
import { getUserAgent } from "../lib/tasksApi";

export default function ChatPanel({
  user,
  roomId,
  chatId,
  initialMessages = [],
  onMessagesUpdate = null,
}) {
  const greeting = useMemo(
    () => ({
      sender: "ai",
      text: `Hey ${user?.name || "there"} — how can I help today?`,
    }),
    [user?.name]
  );
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [status, setStatus] = useState("");
  const [roomError, setRoomError] = useState("");
  const [agentId, setAgentId] = useState(null);

  const setMessagesAndNotify = useCallback(
    (updater, notify = true) => {
      setMessages((prev) => {
        const nextValue = typeof updater === "function" ? updater(prev) : updater;
        const next = nextValue ?? [];
        if (notify && typeof onMessagesUpdate === "function") {
          onMessagesUpdate(next);
        }
        return next;
      });
    },
    [onMessagesUpdate]
  );

  // Fetch user's agent ID on mount
  useEffect(() => {
    if (!user?.id) return;
    
    let cancelled = false;
    const loadAgent = async () => {
      try {
        console.log("[ChatPanel] Fetching agent for user:", user.id);
        const data = await getUserAgent(user.id);
        if (cancelled) return;
        
        const nextAgentId = data?.agent_id || data?.id;
        console.log("[ChatPanel] Resolved agent_id:", nextAgentId);
        setAgentId(nextAgentId);
      } catch (err) {
        if (!cancelled) {
          console.error("[ChatPanel] Failed to load agent", err);
        }
      }
    };

    loadAgent();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Replace history when chat changes
  useEffect(() => {
    console.log(
      "[ChatPanel] Chat/messages changed - chatId:",
      chatId,
      "initialMessages:",
      initialMessages?.length || 0,
      "agentId:",
      agentId
    );

    // ALWAYS clear / reset when chatId changes
    if (!chatId) {
      console.log("[ChatPanel] No chat selected, showing greeting");
      setMessagesAndNotify([greeting], false);
      return;
    }

    if (Array.isArray(initialMessages) && initialMessages.length > 0) {
      console.log("[ChatPanel] Received", initialMessages.length, "messages from backend");
      
      // Filter to only current user's messages
      const filtered = initialMessages.filter((m) => {
        // USER MESSAGES: Check if sent by current user
        if (m.role === 'user') {
          // Option 1: Backend added user_id field
          if (m.user_id) {
            const matches = m.user_id === user?.id;
            console.log(`[ChatPanel] User msg: user_id=${m.user_id}, match=${matches}`);
            return matches;
          }
          
          // Option 2: Parse sender_id
          const sender = m.sender_id || '';
          const senderUserId = sender.startsWith('user:') ? sender.replace('user:', '') : null;
          const matches = senderUserId === user?.id;
          console.log(`[ChatPanel] User msg: sender_id=${sender}, match=${matches}`);
          return matches;
        }
        
        // ASSISTANT MESSAGES: Check if from current user's agent
        if (m.role === 'assistant' || m.role === 'system') {
          // Option 1: Backend added user_id field (preferred)
          if (m.user_id) {
            const matches = m.user_id === user?.id;
            console.log(`[ChatPanel] Assistant msg: user_id=${m.user_id}, match=${matches}`);
            return matches;
          }
          
          // Option 2: Check if sender_id matches user's agent
          if (agentId) {
            const sender = m.sender_id || '';
            const matches = sender === `agent:${agentId}` || sender === agentId || sender === 'system';
            console.log(`[ChatPanel] Assistant msg: sender_id=${sender}, agentId=${agentId}, match=${matches}`);
            return matches;
          }
          
          // If we don't have agentId yet, temporarily show all assistant messages
          // (This handles the race condition where messages load before agent)
          console.log(`[ChatPanel] Assistant msg: No agentId yet, showing temporarily`);
          return true;
        }
        
        return false;
      });
      
      console.log("[ChatPanel] Filtered to", filtered.length, "messages for user", user?.id);
      
      if (filtered.length === 0 && initialMessages.length > 0) {
        console.warn("[ChatPanel] No messages passed filter!");
        console.log("[ChatPanel] Sample message:", initialMessages[0]);
        console.log("[ChatPanel] Current user.id:", user?.id);
        console.log("[ChatPanel] Current agentId:", agentId);
      }

      // Map server format to UI format
      const mapped = filtered.map((m) => ({
        sender: m.role === "user" ? "user" : "ai",
        text: m.content || m.text || "",
        role: m.role,
      }));

      setMessagesAndNotify(mapped, false);
    } else {
      // Chat selected but no messages yet
      console.log("[ChatPanel] No messages or waiting for messages, clearing");
      setMessagesAndNotify([], false);
    }
  }, [chatId, initialMessages, greeting, user?.id, agentId, setMessagesAndNotify]);

  // If user isn't loaded yet, just show a placeholder
  if (!user) {
    return (
      <div className="chat-wrapper">
        <div className="status-bubble">Loading your workspace…</div>
      </div>
    );
  }

  async function send() {
    if (!input.trim()) return;

    if (!chatId && !roomId) {
      setRoomError("No chat is available yet. Try again in a moment.");
      setStatus("Waiting for chat to be ready…");
      return;
    }

    const userMessage = { sender: "user", text: input };
    setMessagesAndNotify((prev) => [...prev, userMessage]);
    setInput("");
    setTyping(true);

    try {
      setStatus("Sending to backend...");
      const target = chatId
        ? `${API_BASE_URL}/api/chats/${chatId}/ask`
        : `${API_BASE_URL}/api/rooms/${roomId}/ask`;
      const res = await fetch(target, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          user_id: user.id,
          user_name: user.name,
          content: userMessage.text,
          chat_id: chatId || undefined,
          room_id: roomId || undefined,
          mode: "team",
        }),
      });

      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        const msg = detail?.detail || `Request failed (${res.status})`;
        console.error("Ask failed", res.status, msg);
        throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
      }

      const data = await res.json();
      
      // Backend returns the full conversation including user message + assistant response
      // We've already added the user message optimistically, so just add the assistant response
      const serverMessages = (data.messages || []).filter(m => m.role === 'assistant');
      
      if (serverMessages.length > 0) {
        // Just take the last assistant message
        const lastAssistant = serverMessages[serverMessages.length - 1];
        const assistantMsg = { sender: "ai", text: lastAssistant.content, role: "assistant" };
        
        setMessagesAndNotify((prev) => [...prev, assistantMsg], true); // <-- notify=true updates Dashboard
      } else {
        // Fallback
        setMessagesAndNotify((prev) => [
          ...prev,
          { sender: "ai", text: "Okay, noted.", role: "assistant" },
        ], true);
      }
      
      setStatus("");
    } catch (err) {
      setStatus(`Error: ${err?.message || "Request failed"}`);
      setMessagesAndNotify((prev) => [
        ...prev,
        { sender: "ai", text: "Something went wrong. Try again." },
      ]);
    } finally {
      setTyping(false);
    }
  }

  const formatStatus = useMemo(
    () => ({
      ask_received: ({ meta }) => `Ask received (${meta?.mode || "team"})`,
      routing_agent: ({ meta }) => `Routing to ${meta?.agent || "agent"}`,
      agent_reply: ({ meta }) => `Reply from ${meta?.agent || "agent"}`,
      team_fanout_start: () => "Querying teammates...",
      synthesizing: () => "Synthesizing responses...",
      synthesis_complete: () => "Synthesis complete",
    }),
    []
  );

  useEffect(() => {
    if ((!roomId && !chatId) || !user?.id) return;

    const params = new URLSearchParams();
    if (chatId) params.set("chat_id", chatId);
    if (roomId) params.set("room_id", roomId);
    params.set("user_id", user.id);

    const url = `${API_BASE_URL}/api/events?${params.toString()}`;

    const source = new EventSource(url);

    source.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "status") {
          const formatter = formatStatus[data.step];
          const text = formatter ? formatter(data) : data.step;
          setStatus(text);
        } else if (data.type === "error") {
          setStatus(`Error: ${data.message}`);
        }
      } catch (err) {
        console.error("Error parsing event", err);
      }
    };

    source.onerror = () => {
      setStatus("Disconnected from backend");
    };

    return () => source.close();
  }, [formatStatus, roomId, chatId, user.id]);

  const handleSubmit = (e) => {
    e.preventDefault();
    send();
  };

  return (
    <div className="chat-wrapper">
      <div className="chat-scroll">
        {messages.map((m, i) => (
          <ChatBubble key={i} sender={m.sender} text={m.text} />
        ))}
        {roomError && (
          <div className="status-bubble error">
            <span>{roomError}</span>
          </div>
        )}
        {status && (
          <div className="status-bubble">
            <span>{status}</span>
            <span className="status-dots">
              <span></span>
              <span></span>
              <span></span>
            </span>
          </div>
        )}
      </div>

      <form className="input-container" onSubmit={handleSubmit}>
        <input
          className="chat-input"
          placeholder="Ask Parallel OS..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!chatId && !roomId}
        />
        <button type="submit" className="chat-send" disabled={!chatId && !roomId}>
          Send
        </button>
      </form>
    </div>
  );
}
