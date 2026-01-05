/**
 * Admin API Wrapper
 *
 * Centralized API client for all admin dashboard endpoints.
 *
 * Features:
 * - Automatic credentials: "include" for cookie-based auth
 * - Normalized error handling with { status, message, body }
 * - Consistent response parsing
 * - Better debugging visibility
 *
 * All functions throw errors with structured data for UI display.
 */

import { API_BASE_URL } from "../config";

/**
 * Internal fetch wrapper that handles errors consistently
 * @param {string} url - Full URL to fetch
 * @param {object} options - Fetch options
 * @returns {Promise<any>} - Parsed JSON response
 * @throws {AdminApiError} - Structured error with status, message, body
 */
async function adminFetch(url, options = {}) {
  const config = {
    credentials: "include", // Always send cookies
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    ...options,
  };

  let response;
  try {
    response = await fetch(url, config);
  } catch (networkError) {
    // Network failure (no response from server)
    throw {
      status: 0,
      message: "Network error - cannot reach backend",
      body: { error: networkError.message },
      originalError: networkError,
    };
  }

  // Parse response body (could be JSON or text)
  let body;
  const contentType = response.headers.get("content-type");
  try {
    if (contentType && contentType.includes("application/json")) {
      body = await response.json();
    } else {
      const text = await response.text();
      body = { rawResponse: text };
    }
  } catch (parseError) {
    body = { error: "Failed to parse response body" };
  }

  // If response is not OK, throw structured error
  if (!response.ok) {
    const errorMessage =
      body?.error ||
      body?.message ||
      body?.detail ||
      response.statusText ||
      `HTTP ${response.status}`;

    throw {
      status: response.status,
      message: errorMessage,
      body: body,
      url: url,
    };
  }

  return body;
}

/**
 * Test admin connectivity and permissions
 * @returns {Promise<{success: boolean, message: string}>}
 */
export async function adminPing() {
  const url = `${API_BASE_URL}/api/admin/_ping`;
  return adminFetch(url, { method: "GET" });
}

/**
 * Get list of all users (admin only)
 * @returns {Promise<{users: Array}>}
 */
export async function getAdminUsers() {
  const url = `${API_BASE_URL}/api/admin/users`;
  return adminFetch(url, { method: "GET" });
}

/**
 * Get timeline debug data for a specific user
 * @param {string} userEmail - User email to debug
 * @returns {Promise<object>} - Timeline debug data
 */
export async function getTimelineDebug(userEmail) {
  if (!userEmail) {
    throw {
      status: 400,
      message: "User email is required",
      body: { error: "Missing userEmail parameter" },
    };
  }
  const url = `${API_BASE_URL}/api/admin/timeline-debug/${encodeURIComponent(userEmail)}`;
  return adminFetch(url, { method: "GET" });
}

/**
 * Trigger timeline refresh for a specific user
 * @param {string} userEmail - User email to refresh
 * @returns {Promise<object>} - Refresh status
 */
export async function triggerTimelineRefresh(userEmail) {
  if (!userEmail) {
    throw {
      status: 400,
      message: "User email is required",
      body: { error: "Missing userEmail parameter" },
    };
  }
  const url = `${API_BASE_URL}/api/admin/timeline-debug/${encodeURIComponent(userEmail)}/refresh`;
  return adminFetch(url, { method: "POST" });
}

/**
 * Get VSCode debug data for a specific user
 * @param {string} userEmail - User email to debug
 * @param {string} startDate - Start date (YYYY-MM-DD)
 * @param {string} endDate - End date (YYYY-MM-DD)
 * @returns {Promise<object>} - VSCode debug data
 */
export async function getVSCodeDebug(userEmail, startDate, endDate) {
  if (!userEmail) {
    throw {
      status: 400,
      message: "User email is required",
      body: { error: "Missing userEmail parameter" },
    };
  }

  const params = new URLSearchParams();
  if (startDate) params.append("start_date", startDate);
  if (endDate) params.append("end_date", endDate);

  const url = `${API_BASE_URL}/api/admin/vscode-debug/${encodeURIComponent(userEmail)}?${params.toString()}`;
  return adminFetch(url, { method: "GET" });
}

/**
 * Get collaboration debug data for multiple users
 * @param {string[]} userEmails - Array of user emails (1-4)
 * @param {number} days - Number of days to analyze
 * @returns {Promise<object>} - Collaboration debug data
 */
export async function getCollaborationDebug(userEmails, days = 7) {
  if (!userEmails || userEmails.length === 0) {
    throw {
      status: 400,
      message: "At least one user email is required",
      body: { error: "Missing userEmails parameter" },
    };
  }

  const params = new URLSearchParams();
  userEmails.forEach(email => params.append("users", email));
  params.append("days", days.toString());

  const url = `${API_BASE_URL}/api/admin/collaboration-debug?${params.toString()}`;
  return adminFetch(url, { method: "GET" });
}

/**
 * Get system overview data
 * @param {number} days - Number of days to analyze
 * @returns {Promise<object>} - System overview data
 */
export async function getSystemOverview(days = 7) {
  const params = new URLSearchParams();
  params.append("days", days.toString());

  const url = `${API_BASE_URL}/api/admin/system-overview?${params.toString()}`;
  return adminFetch(url, { method: "GET" });
}

/**
 * Get admin settings
 * @returns {Promise<object>} - Settings object
 */
export async function getAdminSettings() {
  const url = `${API_BASE_URL}/api/admin/settings`;
  return adminFetch(url, { method: "GET" });
}

/**
 * Update admin settings
 * @param {object} settings - Settings payload
 * @returns {Promise<object>} - Updated settings
 */
export async function updateAdminSettings(settings = {}) {
  const url = `${API_BASE_URL}/api/admin/settings`;
  return adminFetch(url, {
    method: "POST",
    body: JSON.stringify(settings),
  });
}

/**
 * Get admin logs
 * @param {string} source - Log source (timeline|admin|auth|etc)
 * @param {number} limit - Max log entries to fetch
 * @returns {Promise<object>} - Logs payload
 */
export async function getAdminLogs(source = "timeline", limit = 200, options = {}) {
  const params = new URLSearchParams();
  if (source) params.append("source", source);
  if (limit) params.append("limit", limit.toString());

  const url = `${API_BASE_URL}/api/admin/logs?${params.toString()}`;
  return adminFetch(url, { method: "GET", ...options });
}

/**
 * Write a test log entry
 * @returns {Promise<object>}
 */
export async function writeTestLog() {
  const url = `${API_BASE_URL}/api/admin/logs/test`;
  return adminFetch(url, { method: "POST" });
}

/**
 * Get admin events (activity graph)
 * @param {number} days
 * @param {string[]} users
 * @param {string[]} types
 * @returns {Promise<object>}
 */
export async function getAdminEvents(days = 7, users = [], types = []) {
  const params = new URLSearchParams();
  if (days) params.append("days", days.toString());
  users.forEach((u) => params.append("users", u));
  types.forEach((t) => params.append("types", t));

  const url = `${API_BASE_URL}/api/admin/events?${params.toString()}`;
  return adminFetch(url, { method: "GET" });
}

/**
 * Get detailed stage data
 * @param {string} userEmail
 * @param {string} stageKey
 * @param {number} limit
 * @param {number} page
 * @returns {Promise<object>}
 */
export async function getTimelineStageDetails(userEmail, stageKey, limit = 50, page = 1) {
  if (!userEmail || !stageKey) {
    throw {
      status: 400,
      message: "User email and stage key are required",
      body: { error: "Missing params" },
    };
  }

  const params = new URLSearchParams();
  if (limit) params.append("limit", limit.toString());
  if (page) params.append("page", page.toString());

  const url = `${API_BASE_URL}/api/admin/timeline-debug/${encodeURIComponent(
    userEmail
  )}/stage/${encodeURIComponent(stageKey)}?${params.toString()}`;
  return adminFetch(url, { method: "GET" });
}

/**
 * Get collaboration messages for a user
 * @param {string} userEmail
 * @param {number} limit
 * @returns {Promise<object>}
 */
export async function getCollaborationMessages(userEmail, limit = 20) {
  if (!userEmail) {
    throw { status: 400, message: "User email is required", body: { error: "Missing user email" } };
  }
  const params = new URLSearchParams();
  params.append("user_email", userEmail);
  if (limit) params.append("limit", limit.toString());
  const url = `${API_BASE_URL}/api/admin/collaboration/messages?${params.toString()}`;
  return adminFetch(url, { method: "GET" });
}

/**
 * Get list of all organizations (admin only)
 * @returns {Promise<Array>} - Array of organization objects
 */
export async function getOrganizations() {
  const url = `${API_BASE_URL}/api/admin/orgs`;
  return adminFetch(url, { method: "GET" });
}

/**
 * Create a new organization (admin only)
 * @param {string} name - Organization name
 * @returns {Promise<object>} - Created organization with invite code
 */
export async function createOrganization(name) {
  if (!name || !name.trim()) {
    throw {
      status: 400,
      message: "Organization name is required",
      body: { error: "Missing name parameter" },
    };
  }

  const url = `${API_BASE_URL}/api/admin/orgs/create`;
  return adminFetch(url, {
    method: "POST",
    body: JSON.stringify({ name: name.trim() }),
  });
}

/**
 * Get all waitlist submissions (admin only)
 * @returns {Promise<{submissions: Array}>} - List of waitlist submissions
 */
export async function getWaitlistSubmissions() {
  const url = `${API_BASE_URL}/api/waitlist`;
  return adminFetch(url, { method: "GET" });
}

/**
 * Helper to format error for display
 * @param {object} error - Error object from adminFetch
 * @returns {string} - Formatted error message for display
 */
export function formatAdminError(error) {
  if (!error) return "Unknown error";

  // If it's a structured admin error
  if (error.status !== undefined) {
    const statusText = getStatusText(error.status);
    let message = `Admin API Error (${error.status})`;
    if (statusText) message += ` - ${statusText}`;
    message += `\n${error.message}`;

    // Add helpful context for common errors
    if (error.status === 401) {
      message += "\n\nYou are not authenticated. Please log in.";
    } else if (error.status === 403) {
      message += "\n\nYou are authenticated but not a platform admin.";
    } else if (error.status === 404) {
      message += "\n\nEndpoint not found. Backend may not be implemented yet.";
    } else if (error.status === 500) {
      message += "\n\nBackend server error. Check backend logs.";
    } else if (error.status === 0) {
      message += "\n\nCannot connect to backend. Is it running?";
    }

    return message;
  }

  // Fallback for other error types
  return error.message || error.toString();
}

/**
 * Get human-readable status text
 * @param {number} status - HTTP status code
 * @returns {string} - Status text
 */
function getStatusText(status) {
  const statusTexts = {
    0: "Network Error",
    400: "Bad Request",
    401: "Unauthorized",
    403: "Forbidden",
    404: "Not Found",
    500: "Internal Server Error",
    502: "Bad Gateway",
    503: "Service Unavailable",
  };
  return statusTexts[status] || "";
}
