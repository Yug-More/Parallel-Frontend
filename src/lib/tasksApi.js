// Simple API adapter for tasks + team info
import { API_BASE_URL } from "../config";

// Always use backend (manager features)
async function j(path, opts = {}) {
  const res = await fetch(`${API_BASE_URL}/api${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  if (!res.ok) throw new Error(await res.text().catch(() => res.statusText));
  return res.status === 204 ? null : res.json();
}

// ---- Team ----
export async function fetchTeam() {
  // Try backend; fall back to mock list
  try {
    // Example backend ideas:
    // - GET /team  -> [{id, name, roles: ['Coordinator'], status:'active'}]
    // - or GET /users
    const data = await j(`/team`);
    return data?.members || [];
  } catch {
    // Mock so UI runs immediately
    return [
      { id: "u1", name: "You", roles: ["Coordinator"], status: "active" },
      { id: "u2", name: "Researcher", roles: ["Analysis"], status: "idle" },
      { id: "u3", name: "Engineer", roles: ["Implementation"], status: "active" },
    ];
  }
}

// ---- Tasks ----
export async function listTasks() {
  try {
    // Example: GET /tasks -> [{id, title, description, assignee_id, status}]
    const data = await j(`/tasks`);
    return data || [];
  } catch {
    return [];
  }
}

export async function listRooms() {
  try {
    return await j(`/rooms`);
  } catch {
    return [];
  }
}

export async function createTask({ title, description, assignee_id }) {
  try {
    // Example: POST /tasks
    // body: {title, description, assignee_id}
    return await j(`/tasks`, {
      method: "POST",
      body: JSON.stringify({ title, description, assignee_id }),
    });
  } catch {
    // Fallback: pretend created
    return {
      id: String(Date.now()),
      title,
      description,
      assignee_id,
      status: "new",
      created_at: new Date().toISOString(),
    };
  }
}

export async function updateTaskStatus(taskId, status) {
  try {
    // Example: PATCH /tasks/{id} body:{status}
    return await j(`/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  } catch {
    return { id: taskId, status };
  }
}

export async function updateUserRole(userId, role) {
  return j(`/users/${userId}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

// ---- Notifications (assignee inbox) ----
export async function listMyNotifications(userId) {
  try {
    // Example: GET /users/{id}/notifications
    const data = await j(`/users/${userId}/notifications`);
    return data || [];
  } catch {
    return [];
  }
}

export async function pushTaskNotification({ assignee_id, task }) {
  try {
    // Example: POST /users/{id}/notifications
    await j(`/users/${assignee_id}/notifications`, {
      method: "POST",
      body: JSON.stringify({
        type: "task_assigned",
        task_id: task.id,
        title: task.title,
        message: task.description,
      }),
    });
  } catch {
    // no-op if backend not ready
  }
}

// ---- Room membership + permissions helpers ----

export async function getUserRooms(userId) {
  const res = await fetch(`${API_BASE_URL}/api/users/${userId}/rooms`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error(await res.text().catch(() => res.statusText));
  return res.json();
}

export async function updateUserRooms(userId, roomIds) {
  const res = await fetch(`${API_BASE_URL}/api/users/${userId}/rooms`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(roomIds),
  });
  if (!res.ok) throw new Error(await res.text().catch(() => res.statusText));
  return res.json();
}

export async function addRoomMember(roomId, userId, roleInRoom = null) {
  const res = await fetch(`${API_BASE_URL}/api/rooms/${roomId}/members`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      room_id: roomId,
      user_id: userId,
      role_in_room: roleInRoom,
    }),
  });
  if (!res.ok) throw new Error(await res.text().catch(() => res.statusText));
  return res.json();
}

export async function removeRoomMember(roomId, userId) {
  const res = await fetch(
    `${API_BASE_URL}/api/rooms/${roomId}/members/${userId}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  );
  if (!res.ok) throw new Error(await res.text().catch(() => res.statusText));
}

export async function getRoomMembers(roomId) {
  const res = await fetch(`${API_BASE_URL}/api/rooms/${roomId}/members`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error(await res.text().catch(() => res.statusText));
  return res.json();
}

export async function listRooms() {
  try {
    const data = await j(`/rooms`);
    return data || [];
  } catch (err) {
    console.error("Failed to list rooms:", err);
    return [];
  }
}

export async function createRoom(roomName) {
  try {
    const data = await j(`/rooms`, {
      method: "POST",
      body: JSON.stringify({ room_name: roomName }),
    });
    return data;
  } catch (err) {
    console.error("Failed to create room:", err);
    throw err;
  }
}

export async function deleteRoom(roomId) {
  try {
    await j(`/rooms/${roomId}`, {
      method: "DELETE",
    });
    return true;
  } catch (err) {
    console.error("Failed to delete room:", err);
    throw err;
  }
}

export async function getRoomDetails(roomId) {
  try {
    const data = await j(`/rooms/${roomId}`);
    return data;
  } catch (err) {
    console.error("Failed to get room details:", err);
    throw err;
  }
}
