import { API_BASE_URL } from "../config";

/**
 * Fetch notifications for the current user
 * @param {Object} options - Query options
 * @param {boolean} options.unreadOnly - Only fetch unread notifications
 * @param {number} options.limit - Max number of notifications to fetch
 * @returns {Promise<Object>} Notification data with counts and items
 */
export async function getNotifications({ unreadOnly = true, limit = 50 } = {}) {
  const params = new URLSearchParams();
  if (unreadOnly) params.append("unread_only", "true");
  params.append("limit", limit.toString());

  const response = await fetch(
    `${API_BASE_URL}/api/notifications?${params}`,
    {
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to fetch notifications: ${response.status}`);
  }

  return response.json();
}

/**
 * Mark a notification as read
 * @param {string} notificationId - ID of the notification to mark as read
 * @returns {Promise<Object>} Updated notification
 */
export async function markNotificationRead(notificationId) {
  const response = await fetch(
    `${API_BASE_URL}/api/notifications/${notificationId}/read`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to mark notification as read: ${response.status}`);
  }

  return response.json();
}

/**
 * Mark all notifications as read
 * @returns {Promise<Object>} Result with count of updated notifications
 */
export async function markAllNotificationsRead() {
  const response = await fetch(
    `${API_BASE_URL}/api/notifications/mark-all-read`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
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
  const data = await getNotifications({ unreadOnly: true, limit: 100 });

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
