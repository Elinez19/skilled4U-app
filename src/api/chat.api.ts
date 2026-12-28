import {
  apiClient,
  getApiBaseUrl,
  getStoredSessionToken,
} from "@/lib/apiClient";
import type {
  ApiChatConversation,
  ApiChatConversationsResponse,
  ApiChatMessage,
  ApiChatMessagesResponse,
} from "@/types/api";

export interface StartConversationPayload {
  type: "booking" | "direct" | "support";
  bookingId?: string;
  supportTicketId?: string;
  artisanId?: string;
  artisanUserId?: string;
  targetUserId?: string;
  title?: string;
}

export interface SendMessagePayload {
  body?: string;
  attachmentUrl?: string | null;
  messageType?: "text" | "image";
  clientTempId?: string;
}

export type ChatStreamConnectionStatus =
  | "connecting"
  | "live"
  | "reconnecting"
  | "closed";

export interface ParsedSseEvent {
  event: string;
  data: unknown;
  id?: string;
}

export const chatApi = {
  listConversations: async (params?: {
    type?: "booking" | "direct" | "support";
    limit?: number;
  }): Promise<ApiChatConversationsResponse> => {
    const qs = new URLSearchParams();
    if (params?.type) qs.set("type", params.type);
    if (params?.limit) qs.set("limit", String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiClient.get<ApiChatConversationsResponse>(
      `/chat/conversations${suffix}`,
      { rawResponse: true }
    );
  },

  createOrGetConversation: async (
    payload: StartConversationPayload
  ): Promise<ApiChatConversation> => {
    return apiClient.post<ApiChatConversation>("/chat/conversations", payload);
  },

  listMessages: async (
    conversationId: string,
    params?: { after?: string; limit?: number }
  ): Promise<ApiChatMessagesResponse> => {
    const qs = new URLSearchParams();
    if (params?.after) qs.set("after", params.after);
    if (params?.limit) qs.set("limit", String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiClient.get<ApiChatMessagesResponse>(
      `/chat/conversations/${encodeURIComponent(conversationId)}/messages${suffix}`,
      { rawResponse: true }
    );
  },

  sendMessage: async (
    conversationId: string,
    payload: SendMessagePayload
  ): Promise<ApiChatMessage> => {
    return apiClient.post<ApiChatMessage>(
      `/chat/conversations/${encodeURIComponent(conversationId)}/messages`,
      payload
    );
  },

  markRead: async (
    conversationId: string
  ): Promise<{
    conversationId: string;
    lastReadMessageId: string | null;
    lastReadAt: string;
  }> => {
    return apiClient.patch(
      `/chat/conversations/${encodeURIComponent(conversationId)}/read`,
      {}
    );
  },

  uploadPhotoAttachment: async (payload: {
    dataUri: string;
    captureSource?: "camera" | "gallery";
  }): Promise<{ id: string; url: string }> => {
    return apiClient.post<{ id: string; url: string }>("/uploads/kyc", {
      documentType: "chat_attachment",
      dataUri: payload.dataUri,
      captureSource: payload.captureSource,
    });
  },
};

/**
 * Native React Native + Web SSE client using XMLHttpRequest progressive `onprogress` streaming.
 * Supports `Authorization: Bearer <token>` headers without any external libraries and
 * reconnects automatically with exponential backoff + cursor resume.
 */
export function subscribeToChatStream(options: {
  conversationId?: string | null;
  after?: string | null;
  onEvent: (event: ParsedSseEvent) => void;
  onStatusChange?: (status: ChatStreamConnectionStatus) => void;
}): () => void {
  let disposed = false;
  let activeXhr: XMLHttpRequest | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let retryDelay = 1200;
  let cursor = options.after || new Date().toISOString();

  const scheduleReconnect = (immediate = false) => {
    if (disposed) return;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    options.onStatusChange?.("reconnecting");
    const delay = immediate ? 450 : retryDelay;
    if (!immediate) {
      retryDelay = Math.min(Math.round(retryDelay * 1.6), 12000);
    }
    reconnectTimer = setTimeout(() => {
      void connect();
    }, delay);
  };

  const connect = async () => {
    if (disposed) return;

    const token = await getStoredSessionToken().catch(() => null);
    if (!token || disposed) {
      options.onStatusChange?.("closed");
      return;
    }

    let baseUrl: string;
    try {
      baseUrl = getApiBaseUrl();
    } catch {
      options.onStatusChange?.("closed");
      return;
    }

    const qs = new URLSearchParams();
    if (options.conversationId) {
      qs.set("conversationId", options.conversationId);
    }
    if (cursor) {
      qs.set("after", cursor);
    }
    const streamUrl = `${baseUrl}/chat/stream?${qs.toString()}`;

    options.onStatusChange?.(retryDelay > 1200 ? "reconnecting" : "connecting");

    const xhr = new XMLHttpRequest();
    activeXhr = xhr;
    let processedLength = 0;
    let buffer = "";

    const flushBuffer = () => {
      const normalized = buffer.replace(/\r\n/g, "\n");
      const blocks = normalized.split("\n\n");
      buffer = blocks.pop() ?? "";

      for (const block of blocks) {
        const lines = block.split("\n");
        let eventName = "message";
        let eventId: string | undefined;
        const dataLines: string[] = [];

        for (const rawLine of lines) {
          if (!rawLine || rawLine.startsWith(":")) continue;
          if (rawLine.startsWith("event:")) {
            eventName = rawLine.slice(6).trim();
          } else if (rawLine.startsWith("id:")) {
            eventId = rawLine.slice(3).trim();
          } else if (rawLine.startsWith("data:")) {
            dataLines.push(rawLine.slice(5).trimStart());
          }
        }

        if (dataLines.length === 0) continue;
        const rawData = dataLines.join("\n");
        let parsed: unknown = rawData;
        try {
          parsed = JSON.parse(rawData);
        } catch {
          // Keep raw string
        }

        if (eventId) {
          cursor = eventId;
        }
        if (eventName === "connected") {
          retryDelay = 1200;
          options.onStatusChange?.("live");
        } else if (eventName === "reconnect") {
          if (
            parsed &&
            typeof parsed === "object" &&
            "after" in parsed &&
            typeof (parsed as { after?: string }).after === "string"
          ) {
            cursor = (parsed as { after: string }).after;
          }
          xhr.abort();
          scheduleReconnect(true);
          return;
        }

        options.onEvent({ event: eventName, data: parsed, id: eventId });
      }
    };

    xhr.open("GET", streamUrl, true);
    xhr.setRequestHeader("Accept", "text/event-stream");
    xhr.setRequestHeader("Cache-Control", "no-cache");
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("X-Skilled4U-Client", "mobile");

    xhr.onprogress = () => {
      if (disposed) return;
      const text = xhr.responseText || "";
      if (text.length > processedLength) {
        buffer += text.slice(processedLength);
        processedLength = text.length;
        flushBuffer();
      }
    };

    xhr.onreadystatechange = () => {
      if (disposed) return;
      if (xhr.readyState === XMLHttpRequest.HEADERS_RECEIVED) {
        if (xhr.status >= 200 && xhr.status < 300) {
          retryDelay = 1200;
          options.onStatusChange?.("live");
        } else if (xhr.status === 401 || xhr.status === 403) {
          xhr.abort();
          options.onStatusChange?.("closed");
        }
      } else if (xhr.readyState === XMLHttpRequest.DONE) {
        if (!disposed && xhr.status !== 401 && xhr.status !== 403) {
          scheduleReconnect(false);
        }
      }
    };

    xhr.onerror = () => {
      if (!disposed) {
        scheduleReconnect(false);
      }
    };

    xhr.send();
  };

  void connect();

  return () => {
    disposed = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (activeXhr) {
      try {
        activeXhr.abort();
      } catch {
        // ignore abort error
      }
      activeXhr = null;
    }
    options.onStatusChange?.("closed");
  };
}
