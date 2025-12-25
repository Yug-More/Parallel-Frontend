import { API_BASE_URL } from "../../config";

const BASE = `${API_BASE_URL}/api/v1/integrations/vscode`;

type RequestOptions = {
  method?: string;
  body?: any;
  signal?: AbortSignal;
};

async function request(path: string, options: RequestOptions = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method: options.method || "GET",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    signal: options.signal,
    body:
      options.body && typeof options.body === "string"
        ? options.body
        : options.body
        ? JSON.stringify(options.body)
        : undefined,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    const error = new Error(text || "Request failed");
    // @ts-expect-error augment for runtime inspection
    error.status = res.status;
    throw error;
  }

  if (res.status === 204) return null;

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return res.json();
  }

  return res.text();
}

export function getStatus(signal?: AbortSignal) {
  return request("/status", { signal });
}

export function startConnect() {
  return request("/connect/start", { method: "POST" });
}

export function createToken() {
  return request("/tokens", { method: "POST" });
}

export function listSessions() {
  return request("/sessions");
}

export function revokeSession(id: string) {
  return request(`/sessions/${id}/revoke`, { method: "POST" });
}

export function disconnectAll() {
  return request("/disconnect", { method: "POST" }).catch(async (err: any) => {
    if (err?.status === 404) {
      try {
        return await request("/sessions/revoke-all", { method: "POST" });
      } catch (fallbackErr: any) {
        const combinedMessage =
          fallbackErr?.message ||
          `Disconnect failed via both endpoints (primary ${err?.status || "error"})`;
        const error = new Error(combinedMessage);
        // @ts-expect-error enrich error object for runtime checks
        error.status = fallbackErr?.status || err?.status;
        throw error;
      }
    }
    throw err;
  });
}

export function savePreferences(payload: Record<string, any>) {
  return request("/preferences", { method: "POST", body: payload });
}
