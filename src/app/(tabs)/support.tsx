import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { ModalSelector } from "../../components/ModalSelector";
import { BaseBottomSheet } from "../../components/modals/common/BaseBottomSheet";
import { GlossyBackdrop, GlossyButton, GlossyCard } from "../../components/motion";
import { SelectField } from "../../components/SelectField";
import { colors, gradients, shadows } from "../../constants/theme";
import { useMarketplace } from "../../context/MarketplaceContext";
import {
  useChatConversations,
  useStartConversationMutation,
} from "../../hooks/useChat";
import {
  useCreateDisputeMutation,
  useCreateSupportTicketMutation,
  useDisputes,
  useSupportTickets,
} from "../../hooks/useSupportTickets";
import { resolveMediaUrl } from "../../lib/apiClient";
import { formatNaira } from "../../lib/mappers";
import {
  disputeSchema,
  extractZodErrors,
  supportTicketSchema,
} from "../../lib/validators/auth";
import { useDynamicIsland } from "../../motion/DynamicIslandContext";
import { triggerLightHaptic, triggerSelectionHaptic } from "../../motion/haptics";

type SupportSurfaceTab = "messages" | "tickets" | "disputes";

function formatRelativeTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diffMs = Date.now() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SU";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getStatusBadgeColors(status: string) {
  switch (status) {
    case "completed":
    case "resolved":
      return { bg: "#ECFDF5", text: "#059669", label: "Resolved" };
    case "in_progress":
    case "held":
      return {
        bg: "#EFF6FF",
        text: colors.brand.royal,
        label: status === "held" ? "Payment Held" : "In Progress",
      };
    case "disputed":
      return { bg: "#FEF2F2", text: "#DC2626", label: "Disputed" };
    default:
      return { bg: "#FFFBEB", text: "#D97706", label: "Open" };
  }
}

export default function MessagesAndSupportScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    tab?: string;
    bookingId?: string;
    artisanId?: string;
    artisanName?: string;
    chatBookingId?: string;
  }>();
  const { showIsland } = useDynamicIsland();
  const { isAuthenticated, authUser, userName, savedAddress, bookings } =
    useMarketplace();

  const [activeTab, setActiveTab] = useState<SupportSurfaceTab>(
    params.tab === "tickets" || params.tab === "disputes"
      ? params.tab
      : "messages"
  );

  // Live Chat, Support Tickets & Disputes queries/mutations
  const conversationsQuery = useChatConversations(isAuthenticated);
  const startConversationMutation = useStartConversationMutation();
  const ticketsQuery = useSupportTickets(isAuthenticated);
  const createTicketMutation = useCreateSupportTicketMutation();
  const disputesQuery = useDisputes(isAuthenticated);
  const createDisputeMutation = useCreateDisputeMutation();

  const [refreshing, setRefreshing] = useState(false);
  const handledAutoChatKey = useRef<string | null>(null);

  // Ticket modal state
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketCity, setTicketCity] = useState(
    authUser?.city || savedAddress.split(",").slice(-1)[0]?.trim() || "Abuja"
  );
  const [ticketPriority, setTicketPriority] = useState<"Normal" | "High">(
    "Normal"
  );
  const [ticketErrors, setTicketErrors] = useState<{
    subject?: string;
    city?: string;
  }>({});

  // Dispute modal state
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [showBookingPicker, setShowBookingPicker] = useState(false);
  const [disputeBookingId, setDisputeBookingId] = useState(
    params.bookingId || ""
  );
  const [disputeReason, setDisputeReason] = useState("");
  const [disputeErrors, setDisputeErrors] = useState<{
    bookingId?: string;
    reason?: string;
  }>({});

  useEffect(() => {
    if (
      params.tab === "tickets" ||
      params.tab === "disputes" ||
      params.tab === "messages"
    ) {
      setActiveTab(params.tab);
    }
    if (params.bookingId) {
      setDisputeBookingId(params.bookingId);
      setActiveTab("disputes");
      setShowDisputeModal(true);
    }
  }, [params.bookingId, params.tab]);

  // Auto-launch direct or booking chat when navigated with ?artisanId=... or ?chatBookingId=...
  useEffect(() => {
    if (!isAuthenticated) return;
    const key = params.chatBookingId
      ? `booking:${params.chatBookingId}`
      : params.artisanId
        ? `artisan:${params.artisanId}`
        : null;
    if (!key || handledAutoChatKey.current === key) return;
    handledAutoChatKey.current = key;

    const launch = async () => {
      try {
        const conv = params.chatBookingId
          ? await startConversationMutation.mutateAsync({
              type: "booking",
              bookingId: params.chatBookingId,
            })
          : await startConversationMutation.mutateAsync({
              type: "direct",
              artisanId: params.artisanId,
              title: params.artisanName
                ? `Chat with ${params.artisanName}`
                : undefined,
            });
        router.push(`/chat/${conv.id}` as any);
      } catch (err) {
        Toast.show({
          type: "info",
          text1: "Live Chat",
          text2:
            err instanceof Error
              ? err.message
              : "Tap Live Support to message our team directly.",
        });
      }
    };
    void launch();
  }, [
    isAuthenticated,
    params.artisanId,
    params.artisanName,
    params.chatBookingId,
    router,
    startConversationMutation,
  ]);

  const liveBookings = useMemo(
    () => bookings.filter((b) => b.isLiveApi),
    [bookings]
  );

  const bookingPickerOptions = useMemo(
    () =>
      liveBookings.map((b) => ({
        label: `${b.bookingCode || b.id.slice(0, 8)} • ${b.service}`,
        value: b.id,
        subLabel: `${b.artisanName} • ${b.price}`,
      })),
    [liveBookings]
  );

  const selectedDisputeBookingLabel = useMemo(() => {
    const found = liveBookings.find((b) => b.id === disputeBookingId);
    if (!found) return "";
    return `${found.bookingCode || found.id.slice(0, 8)} • ${found.service}`;
  }, [disputeBookingId, liveBookings]);

  const conversations = useMemo(
    () => conversationsQuery.data?.data ?? [],
    [conversationsQuery.data?.data]
  );

  const handleRefresh = useCallback(async () => {
    if (!isAuthenticated) return;
    setRefreshing(true);
    try {
      await Promise.all([
        conversationsQuery.refetch(),
        ticketsQuery.refetch(),
        disputesQuery.refetch(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [conversationsQuery, disputesQuery, isAuthenticated, ticketsQuery]);

  const handleStartSupportChat = async (ticketId?: string) => {
    if (!isAuthenticated) {
      router.push("/(auth)/sign-in");
      return;
    }
    triggerLightHaptic();
    try {
      const conv = await startConversationMutation.mutateAsync({
        type: "support",
        supportTicketId: ticketId,
      });
      router.push(`/chat/${conv.id}` as any);
    } catch (err) {
      Toast.show({
        type: "error",
        text1: "Could Not Open Support Chat",
        text2: err instanceof Error ? err.message : "Please try again.",
      });
    }
  };

  const handleCreateTicket = async () => {
    const parsed = supportTicketSchema.safeParse({
      subject: ticketSubject,
      city: ticketCity,
      priority: ticketPriority,
    });

    if (!parsed.success) {
      const { fieldErrors, firstMessage } = extractZodErrors<
        "subject" | "city"
      >(parsed.error);
      setTicketErrors(fieldErrors);
      Toast.show({
        type: "error",
        text1: "Check Ticket Details",
        text2: firstMessage,
      });
      return;
    }

    setTicketErrors({});
    try {
      const created = await createTicketMutation.mutateAsync({
        requesterName: authUser?.name || userName || "Skilled4U User",
        subject: parsed.data.subject,
        city: parsed.data.city,
        priority: parsed.data.priority,
      });
      setTicketSubject("");
      setTicketPriority("Normal");
      setShowTicketModal(false);
      Toast.show({
        type: "success",
        text1: `Ticket ${created.ticketCode} Created`,
        text2: "Our support team has received your request.",
      });
      showIsland({
        title: `Ticket ${created.ticketCode}`,
        subtitle: "Support team notified",
        tone: "success",
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not submit support ticket.";
      Toast.show({
        type: "error",
        text1: "Ticket Failed",
        text2: msg,
      });
    }
  };

  const handleCreateDispute = async () => {
    const parsed = disputeSchema.safeParse({
      bookingId: disputeBookingId,
      reason: disputeReason,
    });

    if (!parsed.success) {
      const { fieldErrors, firstMessage } = extractZodErrors<
        "bookingId" | "reason"
      >(parsed.error);
      setDisputeErrors(fieldErrors);
      Toast.show({
        type: "error",
        text1: "Check Dispute Details",
        text2: firstMessage,
      });
      return;
    }

    setDisputeErrors({});
    try {
      const created = await createDisputeMutation.mutateAsync({
        bookingId: parsed.data.bookingId,
        reason: parsed.data.reason,
      });
      setDisputeReason("");
      setDisputeBookingId("");
      setShowDisputeModal(false);
      Toast.show({
        type: "success",
        text1: `Dispute ${created.caseCode} Opened`,
        text2: "Your payment stays protected while Trust & Safety reviews.",
      });
      showIsland({
        title: `Case ${created.caseCode}`,
        subtitle: "Payment dispute opened",
        tone: "warning",
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not open dispute case.";
      Toast.show({
        type: "error",
        text1: "Dispute Failed",
        text2: msg,
      });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GlossyBackdrop variant="app" />

      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerTextCol}>
          <Text style={styles.eyebrow} numberOfLines={1}>
            Real-Time Chats &amp; Resolution
          </Text>
          <Text style={styles.pageTitle} numberOfLines={1}>
            {activeTab === "messages"
              ? "Messages"
              : activeTab === "tickets"
                ? "Support"
                : "Disputes"}
          </Text>
        </View>

        {activeTab === "messages" ? (
          <Pressable
            disabled={startConversationMutation.isPending}
            onPress={() => handleStartSupportChat()}
            style={styles.quickActionPillBlue}
          >
            {startConversationMutation.isPending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="headset-outline" size={14} color="#FFFFFF" />
            )}
            <Text style={styles.quickActionTextWhite} numberOfLines={1}>
              Live Support
            </Text>
          </Pressable>
        ) : activeTab === "tickets" ? (
          <Pressable
            onPress={() => setShowTicketModal(true)}
            style={styles.quickActionPillBlue}
          >
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.quickActionTextWhite} numberOfLines={1}>
              New Ticket
            </Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => setShowDisputeModal(true)}
            style={styles.quickActionPillBlue}
          >
            <Ionicons name="shield-outline" size={14} color="#FFFFFF" />
            <Text style={styles.quickActionTextWhite} numberOfLines={1}>
              Open Dispute
            </Text>
          </Pressable>
        )}
      </View>

      {/* Glossy 3-Tab Switcher: Messages | Support | Disputes */}
      <View className="px-5 mb-4">
        <View style={styles.segmentWrap}>
          {(
            [
              { id: "messages", label: "Messages", icon: "chatbubble-outline" },
              { id: "tickets", label: "Support", icon: "help-buoy-outline" },
              { id: "disputes", label: "Disputes", icon: "shield-outline" },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  triggerSelectionHaptic();
                  setActiveTab(tab.id);
                }}
                style={styles.segmentBtn}
              >
                {active ? (
                  <LinearGradient
                    colors={[...gradients.glossyBlue]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                ) : null}
                <Ionicons
                  name={tab.icon}
                  size={14}
                  color={active ? "#FFFFFF" : colors.brand.ink}
                  style={{ flexShrink: 0 }}
                />
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? "#FFFFFF" : colors.brand.ink },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                  maxFontSizeMultiplier={1.15}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.listScrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#1664F6"
            colors={["#1664F6"]}
          />
        }
      >
        {!isAuthenticated ? (
          <GlossyCard
            variant="white"
            borderRadius={24}
            contentStyle={styles.emptyBox}
          >
            <Ionicons
              name="lock-closed-outline"
              size={30}
              color={colors.brand.royal}
            />
            <Text style={styles.emptyTitle}>Sign In Required</Text>
            <Text style={styles.emptySub}>
              Sign in to chat in real time with artisans, clients, and Skilled4U
              live support.
            </Text>
            <View style={{ width: "100%", marginTop: 14 }}>
              <GlossyButton
                title="Sign In"
                variant="blue"
                size="md"
                onPress={() => router.push("/(auth)/sign-in")}
              />
            </View>
          </GlossyCard>
        ) : activeTab === "messages" ? (
          conversationsQuery.isLoading ? (
            <GlossyCard
              variant="white"
              borderRadius={24}
              contentStyle={styles.emptyBox}
            >
              <ActivityIndicator size="large" color={colors.brand.royal} />
              <Text style={[styles.emptySub, { marginTop: 10 }]}>
                Loading real-time conversations...
              </Text>
            </GlossyCard>
          ) : conversations.length > 0 ? (
            conversations.map((item, idx) => {
              const avatarUri = resolveMediaUrl(item.counterparty.avatarUrl);
              return (
                <Animated.View
                  key={item.id}
                  entering={FadeInUp.delay(idx * 35).duration(220)}
                >
                  <GlossyCard
                    variant="white"
                    borderRadius={22}
                    onPress={() => {
                      triggerLightHaptic();
                      router.push(`/chat/${item.id}` as any);
                    }}
                    style={{ marginBottom: 11 }}
                    contentStyle={styles.convRow}
                  >
                    <View style={styles.convAvatarWrap}>
                      {avatarUri ? (
                        <Image
                          source={{ uri: avatarUri }}
                          style={styles.fullImg}
                          resizeMode="cover"
                        />
                      ) : (
                        <LinearGradient
                          colors={[...gradients.glossyBlue]}
                          style={styles.convAvatarFallback}
                        >
                          {item.type === "support" ? (
                            <Ionicons name="headset" size={20} color="#FFFFFF" />
                          ) : (
                            <Text style={styles.convAvatarInitials}>
                              {getInitials(item.counterparty.name)}
                            </Text>
                          )}
                        </LinearGradient>
                      )}
                    </View>

                    <View className="flex-1 ml-3.5 pr-2">
                      <View className="flex-row items-center gap-1.5">
                        <Text style={styles.convName} numberOfLines={1}>
                          {item.counterparty.name}
                        </Text>
                        {item.type === "support" ? (
                          <View style={styles.supportPill}>
                            <Text style={styles.supportPillText}>Support</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.convSub} numberOfLines={1}>
                        {item.lastMessageText || item.title}
                      </Text>
                      <Text style={styles.convRoleMeta} numberOfLines={1}>
                        {item.bookingCode
                          ? `${item.bookingCode} • ${item.counterparty.roleLabel}`
                          : item.counterparty.roleLabel}
                      </Text>
                    </View>

                    <View className="items-end justify-between self-stretch py-0.5">
                      <Text style={styles.convTime}>
                        {formatRelativeTime(item.lastMessageAt)}
                      </Text>
                      {item.unreadCount > 0 ? (
                        <LinearGradient
                          colors={[...gradients.glossyBlue]}
                          style={styles.unreadDot}
                        >
                          <Text style={styles.unreadText}>
                            {item.unreadCount > 99 ? "99+" : item.unreadCount}
                          </Text>
                        </LinearGradient>
                      ) : (
                        <Ionicons
                          name="chevron-forward"
                          size={16}
                          color={colors.brand.muted}
                        />
                      )}
                    </View>
                  </GlossyCard>
                </Animated.View>
              );
            })
          ) : (
            <GlossyCard
              variant="white"
              borderRadius={24}
              contentStyle={styles.emptyBox}
            >
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={32}
                color={colors.brand.royal}
              />
              <Text style={styles.emptyTitle}>No Conversations Yet</Text>
              <Text style={styles.emptySub}>
                Message any artisan from their profile or booking, or start a
                live chat with Skilled4U Support right now.
              </Text>
              <View style={{ width: "100%", marginTop: 14 }}>
                <GlossyButton
                  title="Chat with Live Support"
                  variant="blue"
                  size="md"
                  leftIcon="headset-outline"
                  loading={startConversationMutation.isPending}
                  onPress={() => handleStartSupportChat()}
                />
              </View>
            </GlossyCard>
          )
        ) : activeTab === "tickets" ? (
          ticketsQuery.isLoading ? (
            <GlossyCard
              variant="white"
              borderRadius={24}
              contentStyle={styles.emptyBox}
            >
              <ActivityIndicator size="large" color={colors.brand.royal} />
              <Text style={[styles.emptySub, { marginTop: 10 }]}>
                Loading your support tickets...
              </Text>
            </GlossyCard>
          ) : ticketsQuery.data && ticketsQuery.data.length > 0 ? (
            ticketsQuery.data.map((ticket, idx) => {
              const badge = getStatusBadgeColors(ticket.status);
              return (
                <Animated.View
                  key={ticket.id}
                  entering={FadeInUp.delay(idx * 35).duration(220)}
                >
                  <GlossyCard
                    variant="white"
                    borderRadius={22}
                    style={{ marginBottom: 11 }}
                    contentStyle={{ padding: 15 }}
                  >
                    <View className="flex-row items-center justify-between mb-1.5">
                      <View className="flex-row items-center gap-2">
                        <Text style={styles.codeLabel}>{ticket.ticketCode}</Text>
                        <View
                          style={[
                            styles.priorityChip,
                            ticket.priority === "High" && {
                              backgroundColor: "#FEF2F2",
                              borderColor: "#FECACA",
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.priorityText,
                              ticket.priority === "High" && {
                                color: "#DC2626",
                              },
                            ]}
                          >
                            {ticket.priority}
                          </Text>
                        </View>
                      </View>

                      <View
                        style={[
                          styles.statusChip,
                          { backgroundColor: badge.bg },
                        ]}
                      >
                        <Text
                          style={[styles.statusChipText, { color: badge.text }]}
                        >
                          {badge.label}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.ticketSubject}>{ticket.subject}</Text>
                    <View className="flex-row items-center justify-between mt-2">
                      <Text style={styles.ticketMeta}>
                        {ticket.city} • Updated {ticket.updatedAt}
                      </Text>
                      <Pressable
                        onPress={() => handleStartSupportChat(ticket.id)}
                        style={styles.inlineChatBtn}
                      >
                        <Ionicons
                          name="chatbubble-ellipses-outline"
                          size={13}
                          color={colors.brand.royal}
                        />
                        <Text style={styles.inlineChatBtnText}>Live Chat</Text>
                      </Pressable>
                    </View>
                  </GlossyCard>
                </Animated.View>
              );
            })
          ) : (
            <GlossyCard
              variant="white"
              borderRadius={24}
              contentStyle={styles.emptyBox}
            >
              <Ionicons
                name="help-buoy-outline"
                size={30}
                color={colors.brand.royal}
              />
              <Text style={styles.emptyTitle}>No Support Tickets Yet</Text>
              <Text style={styles.emptySub}>
                Need help with a booking, verification, or payout? Open a ticket
                and our Abuja support team will reply quickly.
              </Text>
              <View style={{ width: "100%", marginTop: 14 }}>
                <GlossyButton
                  title="Create Support Ticket"
                  variant="blue"
                  size="md"
                  onPress={() => setShowTicketModal(true)}
                />
              </View>
            </GlossyCard>
          )
        ) : disputesQuery.isLoading ? (
          <GlossyCard
            variant="white"
            borderRadius={24}
            contentStyle={styles.emptyBox}
          >
            <ActivityIndicator size="large" color={colors.brand.royal} />
            <Text style={[styles.emptySub, { marginTop: 10 }]}>
              Loading your dispute cases...
            </Text>
          </GlossyCard>
        ) : disputesQuery.data && disputesQuery.data.length > 0 ? (
          disputesQuery.data.map((item, idx) => {
            const badge = getStatusBadgeColors(item.status);
            return (
              <Animated.View
                key={item.id}
                entering={FadeInUp.delay(idx * 35).duration(220)}
              >
                <GlossyCard
                  variant="white"
                  borderRadius={22}
                  style={{ marginBottom: 11 }}
                  contentStyle={{ padding: 15 }}
                >
                  <View className="flex-row items-center justify-between mb-1.5">
                    <Text style={styles.codeLabel}>
                      {item.caseCode} • {item.bookingCode}
                    </Text>
                    <View
                      style={[styles.statusChip, { backgroundColor: badge.bg }]}
                    >
                      <Text
                        style={[styles.statusChipText, { color: badge.text }]}
                      >
                        {badge.label}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.ticketSubject}>{item.serviceTitle}</Text>
                  <Text style={styles.disputeReason}>{item.reason}</Text>

                  <View className="flex-row items-center justify-between mt-2.5 pt-2.5 border-t border-[#EEF4FC]">
                    <Text style={styles.ticketMeta}>
                      Protected: {formatNaira(item.escrowAmount)}
                    </Text>
                    <Text style={styles.ticketMeta}>{item.createdAt}</Text>
                  </View>
                </GlossyCard>
              </Animated.View>
            );
          })
        ) : (
          <GlossyCard
            variant="white"
            borderRadius={24}
            contentStyle={styles.emptyBox}
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={30}
              color={colors.brand.royal}
            />
            <Text style={styles.emptyTitle}>No Active Disputes</Text>
            <Text style={styles.emptySub}>
              If something goes wrong with a booking, you can open a payment
              dispute so Trust &amp; Safety protects your funds.
            </Text>
            <View style={{ width: "100%", marginTop: 14 }}>
              <GlossyButton
                title="Open Booking Dispute"
                variant="blue"
                size="md"
                onPress={() => setShowDisputeModal(true)}
              />
            </View>
          </GlossyCard>
        )}
      </ScrollView>

      {/* New Support Ticket Bottom Sheet (with pinned footer CTA) */}
      <BaseBottomSheet
        visible={showTicketModal}
        onClose={() => setShowTicketModal(false)}
        title="New Support Ticket"
        subtitle="Direct line to Skilled4U Support"
        scrollable
        maxHeight="85%"
        footer={
          <GlossyButton
            title="Submit Ticket"
            variant="blue"
            size="md"
            rightIcon="paper-plane-outline"
            onPress={handleCreateTicket}
            loading={createTicketMutation.isPending}
          />
        }
      >
        <Text style={styles.sheetLabel}>Priority</Text>
        <View className="flex-row gap-2.5 mb-4">
          {(["Normal", "High"] as const).map((p) => {
            const active = ticketPriority === p;
            return (
              <Pressable
                key={p}
                onPress={() => setTicketPriority(p)}
                style={[
                  styles.priorityToggle,
                  active && styles.priorityToggleActive,
                ]}
              >
                <Text
                  style={[
                    styles.priorityToggleText,
                    active && { color: "#FFFFFF" },
                  ]}
                >
                  {p === "High" ? "High (Urgent)" : "Normal"}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sheetLabel}>City</Text>
        <View
          style={[
            styles.sheetInputBox,
            ticketErrors.city && {
              borderColor: "#DC2626",
              backgroundColor: "#FEF2F2",
            },
          ]}
        >
          <TextInput
            value={ticketCity}
            onChangeText={(val) => {
              setTicketCity(val);
              if (ticketErrors.city) {
                setTicketErrors((prev) => ({ ...prev, city: undefined }));
              }
            }}
            placeholder="e.g. Abuja, Lagos"
            placeholderTextColor="#89A3C4"
            style={styles.sheetInput}
          />
        </View>
        {ticketErrors.city ? (
          <Text style={styles.errorText}>{ticketErrors.city}</Text>
        ) : null}

        <Text style={[styles.sheetLabel, { marginTop: 12 }]}>
          How can we help?
        </Text>
        <View
          style={[
            styles.sheetTextAreaBox,
            ticketErrors.subject && {
              borderColor: "#DC2626",
              backgroundColor: "#FEF2F2",
            },
          ]}
        >
          <TextInput
            value={ticketSubject}
            onChangeText={(val) => {
              setTicketSubject(val);
              if (ticketErrors.subject) {
                setTicketErrors((prev) => ({ ...prev, subject: undefined }));
              }
            }}
            placeholder="Describe your issue clearly..."
            placeholderTextColor="#89A3C4"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            style={styles.sheetTextArea}
          />
        </View>
        {ticketErrors.subject ? (
          <Text style={styles.errorText}>{ticketErrors.subject}</Text>
        ) : null}
      </BaseBottomSheet>

      {/* Open Dispute Bottom Sheet (with pinned footer CTA) */}
      <BaseBottomSheet
        visible={showDisputeModal}
        onClose={() => setShowDisputeModal(false)}
        title="Report Payment Issue"
        subtitle="Freeze payout while Trust & Safety investigates"
        scrollable
        maxHeight="85%"
        footer={
          <GlossyButton
            title="Open Dispute Case"
            variant="blue"
            size="md"
            rightIcon="shield-outline"
            onPress={handleCreateDispute}
            loading={createDisputeMutation.isPending}
          />
        }
      >
        <SelectField
          label="Select Booking"
          placeholder={
            liveBookings.length > 0
              ? "Choose one of your bookings"
              : "No live bookings found yet"
          }
          value={selectedDisputeBookingLabel}
          onPress={() => {
            if (liveBookings.length === 0) {
              Toast.show({
                type: "info",
                text1: "No Live Bookings",
                text2: "Create a booking first before opening a dispute.",
              });
              return;
            }
            setShowBookingPicker(true);
          }}
          className="mb-1"
        />
        {disputeErrors.bookingId ? (
          <Text style={styles.errorText}>{disputeErrors.bookingId}</Text>
        ) : null}

        <Text style={[styles.sheetLabel, { marginTop: 12 }]}>
          Dispute Reason
        </Text>
        <View
          style={[
            styles.sheetTextAreaBox,
            disputeErrors.reason && {
              borderColor: "#DC2626",
              backgroundColor: "#FEF2F2",
            },
          ]}
        >
          <TextInput
            value={disputeReason}
            onChangeText={(val) => {
              setDisputeReason(val);
              if (disputeErrors.reason) {
                setDisputeErrors((prev) => ({ ...prev, reason: undefined }));
              }
            }}
            placeholder="Explain what went wrong (incomplete work, no-show, damage, billing issue)..."
            placeholderTextColor="#89A3C4"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            style={styles.sheetTextArea}
          />
        </View>
        {disputeErrors.reason ? (
          <Text style={styles.errorText}>{disputeErrors.reason}</Text>
        ) : null}
      </BaseBottomSheet>

      <ModalSelector
        visible={showBookingPicker}
        onClose={() => setShowBookingPicker(false)}
        title="Select Booking to Dispute"
        searchPlaceholder="Search booking code or service"
        options={bookingPickerOptions}
        onSelect={(val) => {
          setDisputeBookingId(val);
          if (disputeErrors.bookingId) {
            setDisputeErrors((prev) => ({ ...prev, bookingId: undefined }));
          }
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  fullImg: {
    width: "100%",
    height: "100%",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 10,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
  },
  eyebrow: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: colors.brand.slate,
  },
  pageTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 28,
    lineHeight: 34,
    color: colors.brand.ink,
  },
  quickActionPillBlue: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.brand.royal,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 5,
    flexShrink: 0,
    ...shadows.blueGlow,
  },
  quickActionTextWhite: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: "#FFFFFF",
    includeFontPadding: false,
  },
  segmentWrap: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 4,
    ...shadows.card,
  },
  segmentBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 999,
    overflow: "hidden",
    gap: 5,
  },
  segmentText: {
    flexShrink: 1,
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    includeFontPadding: false,
  },
  listScrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 118,
  },
  convRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
  },
  convAvatarWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: "#EDF5FF",
    borderWidth: 2,
    borderColor: "#D8E8FF",
  },
  convAvatarFallback: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  convAvatarInitials: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: "#FFFFFF",
  },
  convName: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
    flexShrink: 1,
  },
  supportPill: {
    backgroundColor: colors.brand.iceTint,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.iceBorderStrong,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
  },
  supportPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 9.5,
    color: colors.brand.royal,
  },
  convSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
    marginTop: 2,
  },
  convRoleMeta: {
    fontFamily: "Poppins-Medium",
    fontSize: 11,
    color: colors.brand.muted,
    marginTop: 1,
  },
  convTime: {
    fontFamily: "Poppins-Medium",
    fontSize: 11,
    color: colors.brand.muted,
  },
  unreadDot: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  unreadText: {
    fontFamily: "Poppins-Bold",
    fontSize: 10.5,
    color: "#FFFFFF",
    includeFontPadding: false,
  },
  codeLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: 12,
    color: colors.brand.royal,
  },
  priorityChip: {
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  priorityText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10.5,
    color: colors.brand.slate,
  },
  statusChip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  statusChipText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
  },
  ticketSubject: {
    fontFamily: "Poppins-Bold",
    fontSize: 14.5,
    color: colors.brand.ink,
    marginBottom: 3,
  },
  disputeReason: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.brand.slate,
  },
  ticketMeta: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.muted,
  },
  inlineChatBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.brand.iceTint,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.iceBorderStrong,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  inlineChatBtnText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: colors.brand.royal,
  },
  emptyBox: {
    alignItems: "center",
    padding: 26,
  },
  emptyTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: colors.brand.ink,
    marginTop: 10,
  },
  emptySub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
    textAlign: "center",
    marginTop: 4,
    lineHeight: 19,
  },
  sheetLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
    marginBottom: 6,
  },
  priorityToggle: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    backgroundColor: "#F6FAFF",
  },
  priorityToggleActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
  },
  priorityToggleText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.ink,
  },
  sheetInputBox: {
    backgroundColor: "#F6FAFF",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 46,
    justifyContent: "center",
  },
  sheetInput: {
    fontFamily: "Poppins-Regular",
    fontSize: 13.5,
    color: colors.brand.ink,
  },
  sheetTextAreaBox: {
    backgroundColor: "#F6FAFF",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    borderRadius: 16,
    padding: 13,
    minHeight: 100,
  },
  sheetTextArea: {
    fontFamily: "Poppins-Regular",
    fontSize: 13.5,
    color: colors.brand.ink,
    minHeight: 74,
  },
  errorText: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: "#DC2626",
    marginTop: 4,
    marginLeft: 4,
  },
});
