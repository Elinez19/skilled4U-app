import {
  chatApi,
  subscribeToChatStream,
  type ChatStreamConnectionStatus,
  type SendMessagePayload,
  type StartConversationPayload,
} from "@/api/chat.api";
import { queryKeys } from "@/api/queryKeys";
import type {
  ApiChatConversationsResponse,
  ApiChatMessage,
  ApiChatMessagesResponse,
} from "@/types/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

export function useChatConversations(enabled = true) {
  return useQuery({
    queryKey: queryKeys.chat.conversations(),
    queryFn: () => chatApi.listConversations({ limit: 80 }),
    enabled,
    staleTime: 1000 * 15,
  });
}

export function useUnreadChatCount(enabled = true): number {
  const { data } = useChatConversations(enabled);
  return data?.totalUnreadCount ?? 0;
}

export function useChatMessages(
  conversationId: string | null | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.chat.messages(conversationId || ""),
    queryFn: () => chatApi.listMessages(conversationId!, { limit: 100 }),
    enabled: Boolean(conversationId) && enabled,
    staleTime: 1000 * 10,
  });
}

export function useStartConversationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: StartConversationPayload) =>
      chatApi.createOrGetConversation(payload),
    onSuccess: (created) => {
      queryClient.setQueryData<ApiChatConversationsResponse>(
        queryKeys.chat.conversations(),
        (prev) => {
          if (!prev) {
            return { data: [created], totalUnreadCount: created.unreadCount };
          }
          const rest = prev.data.filter((c) => c.id !== created.id);
          return {
            ...prev,
            data: [created, ...rest],
          };
        }
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.chat.conversations(),
      });
    },
  });
}

export function useMarkConversationReadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (conversationId: string) => chatApi.markRead(conversationId),
    onSuccess: (_res, conversationId) => {
      queryClient.setQueryData<ApiChatConversationsResponse>(
        queryKeys.chat.conversations(),
        (prev) => {
          if (!prev) return prev;
          let removedUnread = 0;
          const nextList = prev.data.map((c) => {
            if (c.id === conversationId) {
              removedUnread = c.unreadCount || 0;
              return { ...c, unreadCount: 0 };
            }
            return c;
          });
          return {
            data: nextList,
            totalUnreadCount: Math.max(0, prev.totalUnreadCount - removedUnread),
          };
        }
      );
    },
  });
}

export function useUploadChatPhotoMutation() {
  return useMutation({
    mutationFn: (payload: {
      dataUri: string;
      captureSource?: "camera" | "gallery";
    }) => chatApi.uploadPhotoAttachment(payload),
  });
}

export function useSendChatMessageMutation(
  conversationId: string,
  sender: {
    userId: string;
    name: string;
    role: "client" | "artisan" | "admin";
  }
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SendMessagePayload) =>
      chatApi.sendMessage(conversationId, payload),
    onMutate: async (payload) => {
      await queryClient.cancelQueries({
        queryKey: queryKeys.chat.messages(conversationId),
      });

      const previous = queryClient.getQueryData<ApiChatMessagesResponse>(
        queryKeys.chat.messages(conversationId)
      );

      const clientTempId =
        payload.clientTempId ||
        `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      payload.clientTempId = clientTempId;

      const optimisticMsg: ApiChatMessage = {
        id: clientTempId,
        conversationId,
        senderUserId: sender.userId,
        senderName: sender.name,
        senderRole: sender.role,
        body: (payload.body || "").trim(),
        messageType: payload.attachmentUrl ? "image" : "text",
        attachmentUrl: payload.attachmentUrl ?? null,
        clientTempId,
        createdAt: new Date().toISOString(),
      };

      queryClient.setQueryData<ApiChatMessagesResponse>(
        queryKeys.chat.messages(conversationId),
        (prev) => {
          if (!prev) {
            return {
              data: [optimisticMsg],
              conversation: null,
              counterpartyLastReadAt: null,
            };
          }
          return {
            ...prev,
            data: [...prev.data, optimisticMsg],
          };
        }
      );

      return { previous, clientTempId };
    },
    onError: (_err, _payload, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          queryKeys.chat.messages(conversationId),
          context.previous
        );
      }
    },
    onSuccess: (persisted, _payload, context) => {
      queryClient.setQueryData<ApiChatMessagesResponse>(
        queryKeys.chat.messages(conversationId),
        (prev) => {
          if (!prev) return prev;
          const exists = prev.data.some(
            (m) =>
              m.id === persisted.id ||
              (context?.clientTempId && m.clientTempId === context.clientTempId)
          );
          if (!exists) {
            return { ...prev, data: [...prev.data, persisted] };
          }
          return {
            ...prev,
            data: prev.data.map((m) =>
              m.id === persisted.id ||
              (context?.clientTempId && m.clientTempId === context.clientTempId)
                ? persisted
                : m
            ),
          };
        }
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.chat.conversations(),
      });
    },
  });
}

/**
 * Real-time SSE stream subscription hook for either a specific conversation thread
 * OR the user's entire chat inbox. Automatically updates React Query caches and resyncs
 * when returning from background.
 */
export function useChatRealtimeStream(options: {
  enabled: boolean;
  conversationId?: string | null;
  onIncomingMessage?: (msg: ApiChatMessage) => void;
}) {
  const { enabled, conversationId = null, onIncomingMessage } = options;
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<ChatStreamConnectionStatus>("closed");

  useEffect(() => {
    if (!enabled) {
      setStatus("closed");
      return;
    }

    const unsubscribe = subscribeToChatStream({
      conversationId,
      onStatusChange: setStatus,
      onEvent: (ev) => {
        if (ev.event === "message.created" && conversationId) {
          const incoming = ev.data as ApiChatMessage;
          if (!incoming?.id) return;

          queryClient.setQueryData<ApiChatMessagesResponse>(
            queryKeys.chat.messages(conversationId),
            (prev) => {
              if (!prev) return prev;
              const matchIdx = prev.data.findIndex(
                (m) =>
                  m.id === incoming.id ||
                  (incoming.clientTempId &&
                    m.clientTempId === incoming.clientTempId)
              );
              if (matchIdx >= 0) {
                const updated = [...prev.data];
                updated[matchIdx] = incoming;
                return { ...prev, data: updated };
              }
              return { ...prev, data: [...prev.data, incoming] };
            }
          );

          onIncomingMessage?.(incoming);
          void queryClient.invalidateQueries({
            queryKey: queryKeys.chat.conversations(),
          });
          return;
        }

        if (ev.event === "conversation.read" && conversationId) {
          const payload = ev.data as { lastReadAt?: string };
          if (payload?.lastReadAt) {
            queryClient.setQueryData<ApiChatMessagesResponse>(
              queryKeys.chat.messages(conversationId),
              (prev) =>
                prev
                  ? { ...prev, counterpartyLastReadAt: payload.lastReadAt! }
                  : prev
            );
          }
          return;
        }

        if (
          ev.event === "inbox.sync" &&
          ev.data &&
          typeof ev.data === "object" &&
          "conversations" in ev.data
        ) {
          const payload = ev.data as {
            conversations: ApiChatConversationsResponse["data"];
            totalUnreadCount: number;
          };
          queryClient.setQueryData<ApiChatConversationsResponse>(
            queryKeys.chat.conversations(),
            {
              data: payload.conversations,
              totalUnreadCount: payload.totalUnreadCount,
            }
          );
          return;
        }

        if (
          ev.event === "conversation.updated" ||
          ev.event === "inbox.message"
        ) {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.chat.conversations(),
          });
        }
      },
    });

    const appSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.chat.conversations(),
        });
        if (conversationId) {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.chat.messages(conversationId),
          });
        }
      }
    });

    return () => {
      unsubscribe();
      appSub.remove();
    };
  }, [conversationId, enabled, onIncomingMessage, queryClient]);

  return { status };
}
