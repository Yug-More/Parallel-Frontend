import { API_BASE_URL } from "../config";

export async function getNotifications(unreadOnly = false, limit = 50) {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/notifications?unread_only=${unreadOnly}&limit=${limit}`,
    { credentials: "include" }
  );

  if (!response.ok) {
    throw new Error(`Failed to fetch notifications: ${response.status}`);
  }

  return response.json();
}

export async function markNotificationRead(notificationId) {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/notifications/${notificationId}/read`,
    {
      method: "PATCH",
      credentials: "include",
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to mark notification as read: ${response.status}`);
  }

  return response.json();
}

export async function markAllNotificationsRead() {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/notifications/mark-all-read`,
    {
      method: "PATCH",
      credentials: "include",
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to mark all notifications as read: ${response.status}`);
  }

  return response.json();
}

/**
 * Get notification summary for LLM context
 * Groups notifications by type and urgency
 * @returns {Promise<Object>} Summarized notification data
 */
export async function getNotificationSummary() {
  const data = await getNotifications(true, 100);

  // Parse data from backend
  // Expected format from backend:
  // {
  //   notifications: [...],
  //   total: 10,
  //   urgent_count: 3
  // }

  const notifications = data.notifications || [];
  const total = data.total || notifications.length;

  // Count urgent notifications
  // Urgent if: severity='urgent' OR type contains 'conflict'
  const urgentCount = notifications.filter(n =>
    n.severity === 'urgent' ||
    (n.data?.severity === 'urgent') ||
    n.type?.includes('conflict')
  ).length;

  // Group by type for summary
  const byType = notifications.reduce((acc, notif) => {
    const type = notif.type || 'general';
    if (!acc[type]) acc[type] = [];
    acc[type].push(notif);
    return acc;
  }, {});

  return {
    total,
    urgentCount,
    notifications,
    byType,
  };
}
