import { GlossyBackdrop } from "@/components/motion";
import { colors, gradients, shadows } from "@/constants/theme";
import { useMarketplace } from "@/context/MarketplaceContext";
import {
  useChatMessages,
  useChatRealtimeStream,
  useMarkConversationReadMutation,
  useSendChatMessageMutation,
  useUploadChatPhotoMutation,
} from "@/hooks/useChat";
import { resolveMediaUrl } from "@/lib/apiClient";
import { useDynamicIsland } from "@/motion/DynamicIslandContext";
import { triggerLightHaptic } from "@/motion/haptics";
import { playMotionSound } from "@/motion/sounds";
import type { ApiChatMessage } from "@/types/api";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

function formatBubbleTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SU";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function LiveChatThreadScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const conversationId = typeof id === "string" ? id : "";
  const { showIsland } = useDynamicIsland();
  const { isAuthenticated, authUser, role, userName } = useMarketplace();

  const listRef = useRef<FlatList<ApiChatMessage>>(null);
  const [inputText, setInputText] = useState("");
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  const messagesQuery = useChatMessages(
    conversationId,
    isAuthenticated && Boolean(conversationId)
  );
  const markReadMutation = useMarkConversationReadMutation();
  const uploadPhotoMutation = useUploadChatPhotoMutation();

  const senderRole: "client" | "artisan" | "admin" =
    authUser?.role === "admin"
      ? "admin"
      : authUser?.role === "artisan" || role === "artisan"
        ? "artisan"
        : "client";

  const sendMessageMutation = useSendChatMessageMutation(conversationId, {
    userId: authUser?.id || "",
    name: authUser?.name || userName || "Skilled4U User",
    role: senderRole,
  });

  const handleIncoming = useCallback(
    (incoming: ApiChatMessage) => {
      if (incoming.senderUserId && incoming.senderUserId !== authUser?.id) {
        markReadMutation.mutate(conversationId);
        playMotionSound("tick");
      }
    },
    [authUser?.id, conversationId, markReadMutation]
  );

  const { status: streamStatus } = useChatRealtimeStream({
    enabled: isAuthenticated && Boolean(conversationId),
    conversationId,
    onIncomingMessage: handleIncoming,
  });

  const conversation = messagesQuery.data?.conversation ?? null;
  const messages = useMemo(
    () => messagesQuery.data?.data ?? [],
    [messagesQuery.data?.data]
  );
  const counterpartyLastReadAt =
    messagesQuery.data?.counterpartyLastReadAt ?? null;

  // Mark thread read on initial load
  useEffect(() => {
    if (isAuthenticated && conversationId && messagesQuery.isSuccess) {
      markReadMutation.mutate(conversationId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, isAuthenticated, messagesQuery.isSuccess]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (messages.length === 0) return;
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(timer);
  }, [messages.length]);

  const handleSendText = async () => {
    const trimmed = inputText.trim();
    if (!trimmed || !conversationId || sendMessageMutation.isPending) return;

    triggerLightHaptic();
    playMotionSound("tap");
    setInputText("");

    try {
      await sendMessageMutation.mutateAsync({
        body: trimmed,
        messageType: "text",
      });
    } catch (err) {
      setInputText(trimmed);
      Toast.show({
        type: "error",
        text1: "Message Not Sent",
        text2:
          err instanceof Error ? err.message : "Please check your connection.",
      });
    }
  };

  const handleAttachPhoto = async () => {
    if (!conversationId || isUploadingPhoto) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.5,
        base64: true,
      });

      if (result.canceled || !result.assets?.[0]?.base64) return;
      const asset = result.assets[0];
      const mime = asset.mimeType || "image/jpeg";
      const dataUri = `data:${mime};base64,${asset.base64}`;

      setIsUploadingPhoto(true);
      const uploaded = await uploadPhotoMutation.mutateAsync({
        dataUri,
        captureSource: "gallery",
      });

      await sendMessageMutation.mutateAsync({
        body: inputText.trim(),
        attachmentUrl: uploaded.url,
        messageType: "image",
      });
      setInputText("");
      playMotionSound("pop");
    } catch (err) {
      Toast.show({
        type: "error",
        text1: "Photo Upload Failed",
        text2:
          err instanceof Error ? err.message : "Could not attach photo right now.",
      });
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const counterpartyName =
    conversation?.counterparty.name || "Live Conversation";
  const counterpartyRole =
    conversation?.counterparty.roleLabel ||
    (conversation?.type === "support" ? "Skilled4U Support Team" : "Verified User");
  const counterpartyAvatar = resolveMediaUrl(
    conversation?.counterparty.avatarUrl
  );

  const renderMessage = ({ item }: { item: ApiChatMessage }) => {
    const isMe = Boolean(authUser?.id && item.senderUserId === authUser.id);
    const attachmentUri = resolveMediaUrl(item.attachmentUrl);
    const isReadByCounterparty =
      isMe &&
      Boolean(counterpartyLastReadAt) &&
      new Date(item.createdAt) <= new Date(counterpartyLastReadAt!);

    if (isMe) {
      return (
        <View style={styles.sentRow}>
          <LinearGradient
            colors={[...gradients.glossyBlue]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.sentBubble}
          >
            {attachmentUri ? (
              <Pressable
                onPress={() => setPreviewUri(attachmentUri)}
                style={styles.attachmentWrap}
              >
                <Image
                  source={{ uri: attachmentUri }}
                  style={styles.attachmentImage}
                  resizeMode="cover"
                />
              </Pressable>
            ) : null}

            {item.body ? <Text style={styles.sentText}>{item.body}</Text> : null}

            <View style={styles.metaRowEnd}>
              <Text style={styles.sentTime}>
                {formatBubbleTime(item.createdAt)}
              </Text>
              <Ionicons
                name={isReadByCounterparty ? "checkmark-done" : "checkmark"}
                size={13}
                color={isReadByCounterparty ? "#7CE8FF" : "rgba(255,255,255,0.85)"}
              />
            </View>
          </LinearGradient>
        </View>
      );
    }

    return (
      <View style={styles.receivedRow}>
        <View style={styles.msgAvatarCircle}>
          {counterpartyAvatar ? (
            <Image
              source={{ uri: counterpartyAvatar }}
              style={styles.fullImg}
              resizeMode="cover"
            />
          ) : (
            <Text style={styles.msgAvatarText}>
              {getInitials(item.senderName || counterpartyName)}
            </Text>
          )}
        </View>

        <View style={styles.receivedBubble}>
          {item.senderRole === "admin" ? (
            <Text style={styles.senderTag}>Skilled4U Support</Text>
          ) : null}

          {attachmentUri ? (
            <Pressable
              onPress={() => setPreviewUri(attachmentUri)}
              style={styles.attachmentWrap}
            >
              <Image
                source={{ uri: attachmentUri }}
                style={styles.attachmentImage}
                resizeMode="cover"
              />
            </Pressable>
          ) : null}

          {item.body ? <Text style={styles.receivedText}>{item.body}</Text> : null}

          <Text style={styles.receivedTime}>
            {formatBubbleTime(item.createdAt)}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GlossyBackdrop variant="app" />

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        {/* Top Chat Header */}
        <View style={styles.chatHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to chats"
            onPress={() => {
              triggerLightHaptic();
              router.back();
            }}
            style={styles.backCircle}
          >
            <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
          </Pressable>

          <View style={styles.headerAvatarWrap}>
            {counterpartyAvatar ? (
              <Image
                source={{ uri: counterpartyAvatar }}
                style={styles.fullImg}
                resizeMode="cover"
              />
            ) : (
              <Text style={styles.headerAvatarInitials}>
                {getInitials(counterpartyName)}
              </Text>
            )}
          </View>

          <View style={styles.headerTextCol}>
            <Text style={styles.chatName} numberOfLines={1}>
              {counterpartyName}
            </Text>
            <View style={styles.statusSubRow}>
              <View
                style={[
                  styles.liveStatusDot,
                  {
                    backgroundColor:
                      streamStatus === "live"
                        ? "#10B981"
                        : streamStatus === "connecting" ||
                            streamStatus === "reconnecting"
                          ? "#F59E0B"
                          : colors.brand.muted,
                  },
                ]}
              />
              <Text style={styles.chatRole} numberOfLines={1}>
                {streamStatus === "live"
                  ? `${counterpartyRole} • Live`
                  : streamStatus === "reconnecting"
                    ? "Reconnecting..."
                    : counterpartyRole}
              </Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Call contact"
            onPress={() =>
              showIsland({
                title: `Calling ${counterpartyName}...`,
                subtitle: "In-app protected relay",
                icon: "call",
                tone: "info",
              })
            }
            style={styles.callCircle}
          >
            <Ionicons name="call" size={18} color={colors.brand.royal} />
          </Pressable>
        </View>

        {/* Conversation Context Strip */}
        {conversation?.bookingCode || conversation?.ticketCode ? (
          <View style={styles.contextStrip}>
            <Ionicons
              name={
                conversation.bookingCode
                  ? "briefcase-outline"
                  : "help-buoy-outline"
              }
              size={13}
              color={colors.brand.royal}
            />
            <Text style={styles.contextStripText} numberOfLines={1}>
              {conversation.title}
            </Text>
          </View>
        ) : null}

        {/* Messages Feed */}
        {messagesQuery.isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.brand.royal} />
            <Text style={styles.centerStateText}>Connecting to live chat...</Text>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.chatScrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() =>
              listRef.current?.scrollToEnd({ animated: false })
            }
            ListEmptyComponent={
              <View style={styles.emptyThreadCard}>
                <View style={styles.emptyThreadIcon}>
                  <Ionicons
                    name="chatbubble-ellipses-outline"
                    size={26}
                    color={colors.brand.royal}
                  />
                </View>
                <Text style={styles.emptyThreadTitle}>
                  Start the conversation
                </Text>
                <Text style={styles.emptyThreadSub}>
                  Messages sync in real time between mobile and Skilled4U
                  support.
                </Text>
              </View>
            }
          />
        )}

        {/* Safe-Area Pinned Composer (zero tab bar collision) */}
        <View
          style={[
            styles.composerWrap,
            { paddingBottom: Math.max(insets.bottom + 8, 14) },
          ]}
        >
          <TouchableOpacity
            disabled={isUploadingPhoto}
            onPress={handleAttachPhoto}
            accessibilityRole="button"
            accessibilityLabel="Attach photo"
            style={styles.attachBtn}
          >
            {isUploadingPhoto ? (
              <ActivityIndicator size="small" color={colors.brand.royal} />
            ) : (
              <Ionicons name="image-outline" size={21} color={colors.brand.royal} />
            )}
          </TouchableOpacity>

          <View style={styles.inputPill}>
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder="Type a message..."
              placeholderTextColor="#89A3C4"
              onSubmitEditing={handleSendText}
              returnKeyType="send"
              multiline
              maxLength={2000}
              style={styles.composerInput}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send message"
            disabled={!inputText.trim() || sendMessageMutation.isPending}
            onPress={handleSendText}
            style={[
              styles.sendCircle,
              (!inputText.trim() || sendMessageMutation.isPending) && {
                opacity: 0.55,
              },
            ]}
          >
            <LinearGradient
              colors={[...gradients.glossyBlue]}
              style={StyleSheet.absoluteFill}
            />
            {sendMessageMutation.isPending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="paper-plane" size={17} color="#FFFFFF" />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Fullscreen Image Preview */}
      <Modal
        visible={Boolean(previewUri)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUri(null)}
      >
        <View style={styles.lightbox}>
          <Pressable
            onPress={() => setPreviewUri(null)}
            style={[
              styles.lightboxClose,
              { top: Math.max(insets.top + 12, 42) },
            ]}
          >
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </Pressable>
          {previewUri ? (
            <Image
              source={{ uri: previewUri }}
              style={styles.lightboxImg}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  flexOne: {
    flex: 1,
  },
  fullImg: {
    width: "100%",
    height: "100%",
  },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderBottomWidth: 1,
    borderBottomColor: colors.brand.iceBorder,
  },
  backCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  headerAvatarWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    overflow: "hidden",
    backgroundColor: colors.brand.royal,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
  },
  headerAvatarInitials: {
    fontFamily: "Poppins-Bold",
    fontSize: 13.5,
    color: "#FFFFFF",
  },
  headerTextCol: {
    flex: 1,
    marginLeft: 11,
    marginRight: 10,
    minWidth: 0,
  },
  chatName: {
    fontFamily: "Poppins-Bold",
    fontSize: 15.5,
    color: colors.brand.ink,
  },
  statusSubRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 1,
  },
  liveStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 5,
  },
  chatRole: {
    fontFamily: "Poppins-Medium",
    fontSize: 11.5,
    color: colors.brand.slate,
    flexShrink: 1,
  },
  callCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  contextStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 7,
    backgroundColor: "#F2F7FF",
    borderBottomWidth: 1,
    borderBottomColor: colors.brand.iceBorder,
  },
  contextStripText: {
    flex: 1,
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.royal,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  centerStateText: {
    fontFamily: "Poppins-Medium",
    fontSize: 13,
    color: colors.brand.slate,
  },
  chatScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 18,
    flexGrow: 1,
  },
  emptyThreadCard: {
    alignItems: "center",
    marginTop: 48,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 24,
  },
  emptyThreadIcon: {
    width: 54,
    height: 54,
    borderRadius: 20,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  emptyThreadTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 15.5,
    color: colors.brand.ink,
  },
  emptyThreadSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
    textAlign: "center",
    marginTop: 4,
    lineHeight: 19,
  },
  sentRow: {
    alignItems: "flex-end",
    marginBottom: 12,
  },
  sentBubble: {
    borderRadius: 22,
    borderTopRightRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: "80%",
    ...shadows.blueGlow,
  },
  sentText: {
    fontFamily: "Poppins-Regular",
    fontSize: 13.5,
    color: "#FFFFFF",
    lineHeight: 20,
  },
  metaRowEnd: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginTop: 4,
    gap: 4,
  },
  sentTime: {
    fontFamily: "Poppins-Regular",
    fontSize: 10,
    color: "rgba(255,255,255,0.85)",
  },
  receivedRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  msgAvatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
    marginTop: 2,
  },
  msgAvatarText: {
    fontFamily: "Poppins-Bold",
    fontSize: 11,
    color: colors.brand.royal,
  },
  receivedBubble: {
    backgroundColor: "rgba(255,255,255,0.97)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    borderRadius: 22,
    borderTopLeftRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: "78%",
    ...shadows.card,
  },
  senderTag: {
    fontFamily: "Poppins-Bold",
    fontSize: 10.5,
    color: colors.brand.royal,
    marginBottom: 2,
  },
  receivedText: {
    fontFamily: "Poppins-Regular",
    fontSize: 13.5,
    color: colors.brand.ink,
    lineHeight: 20,
  },
  receivedTime: {
    fontFamily: "Poppins-Regular",
    fontSize: 10,
    color: colors.brand.muted,
    marginTop: 4,
  },
  attachmentWrap: {
    borderRadius: 14,
    overflow: "hidden",
    marginBottom: 6,
  },
  attachmentImage: {
    width: 210,
    height: 150,
    borderRadius: 14,
  },
  composerWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 14,
    paddingTop: 10,
    backgroundColor: "rgba(255,255,255,0.97)",
    borderTopWidth: 1,
    borderTopColor: colors.brand.iceBorder,
    gap: 8,
  },
  attachBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  inputPill: {
    flex: 1,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    borderRadius: 22,
    paddingHorizontal: 15,
    paddingVertical: Platform.OS === "ios" ? 10 : 6,
    minHeight: 44,
    maxHeight: 112,
    justifyContent: "center",
  },
  composerInput: {
    fontFamily: "Poppins-Regular",
    fontSize: 13.5,
    color: colors.brand.ink,
    maxHeight: 92,
    paddingTop: 0,
    paddingBottom: 0,
  },
  sendCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    ...shadows.blueGlow,
  },
  lightbox: {
    flex: 1,
    backgroundColor: "rgba(4, 15, 36, 0.94)",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
  },
  lightboxClose: {
    position: "absolute",
    right: 20,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  lightboxImg: {
    width: "100%",
    height: "78%",
    borderRadius: 16,
  },
});
