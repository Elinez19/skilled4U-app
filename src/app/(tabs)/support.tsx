import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ImageSourcePropType,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { ModalSelector } from "../../components/ModalSelector";
import { BaseBottomSheet } from "../../components/modals/common/BaseBottomSheet";
import { GlossyBackdrop, GlossyButton, GlossyCard } from "../../components/motion";
import { SelectField } from "../../components/SelectField";
import { images } from "../../constants/images";
import { colors, gradients, shadows } from "../../constants/theme";
import { useMarketplace } from "../../context/MarketplaceContext";
import {
  useCreateDisputeMutation,
  useCreateSupportTicketMutation,
  useDisputes,
  useSupportTickets,
} from "../../hooks/useSupportTickets";
import { formatNaira } from "../../lib/mappers";
import {
  disputeSchema,
  extractZodErrors,
  supportTicketSchema,
} from "../../lib/validators/auth";
import { useDynamicIsland } from "../../motion/DynamicIslandContext";
import { triggerLightHaptic, triggerSelectionHaptic } from "../../motion/haptics";

type SupportSurfaceTab = "messages" | "tickets" | "disputes";

interface ConversationItem {
  id: string;
  name: string;
  subtitle: string;
  roleLabel: string;
  timeAgo: string;
  avatar: ImageSourcePropType;
  unreadCount?: number;
}

interface ChatMessage {
  id: string;
  sender: "them" | "me";
  text?: string;
  image?: ImageSourcePropType;
  time: string;
}

const CONVERSATIONS: ConversationItem[] = [
  {
    id: "conv-emeka",
    name: "Emeka Okafor",
    subtitle: "All done! The leak has been fixed.",
    roleLabel: "Master Plumber",
    timeAgo: "Just now",
    avatar: images.artisanEmeka,
    unreadCount: 1,
  },
  {
    id: "conv-1",
    name: "Aisha Bello",
    subtitle: "Fix leaking kitchen sink",
    roleLabel: "Client • Home Service",
    timeAgo: "2h ago",
    avatar: images.onboardingCleaner,
  },
  {
    id: "conv-2",
    name: "John Musa",
    subtitle: "Install ceiling fan",
    roleLabel: "Client • Home Service",
    timeAgo: "1d ago",
    avatar: images.artisanTunde,
  },
  {
    id: "conv-3",
    name: "Grace Uche",
    subtitle: "Electrical wiring repair",
    roleLabel: "Client • Home Service",
    timeAgo: "2d ago",
    avatar: images.plumberWork2,
  },
  {
    id: "conv-4",
    name: "Tunde Bello",
    subtitle: "Bathroom tile repair",
    roleLabel: "Carpenter",
    timeAgo: "3d ago",
    avatar: images.artisanTunde,
  },
];

const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: "m-1",
    sender: "them",
    text: "Hi! I'm on my way to your location. I'll arrive in about 12 minutes.",
    time: "10:48 AM",
  },
  {
    id: "m-2",
    sender: "me",
    text: "Great! I'm at the front gate.",
    time: "10:50 AM",
  },
  {
    id: "m-3",
    sender: "them",
    text: "Perfect! See you soon.",
    time: "10:50 AM",
  },
  {
    id: "m-4",
    sender: "them",
    image: images.jobSinkRepair,
    time: "11:32 AM",
  },
  {
    id: "m-5",
    sender: "them",
    text: "All done! The leak has been fixed. Let me know if you need anything else.",
    time: "11:35 AM",
  },
  {
    id: "m-6",
    sender: "me",
    text: "Awesome! Thank you so much!",
    time: "11:36 AM",
  },
];

function getStatusBadgeColors(status: string) {
  switch (status) {
    case "completed":
    case "resolved":
      return { bg: "#ECFDF5", text: "#059669", label: status === "resolved" ? "Resolved" : "Resolved" };
    case "in_progress":
    case "held":
      return { bg: "#EFF6FF", text: colors.brand.royal, label: status === "held" ? "Escrow Held" : "In Progress" };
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
    artisanName?: string;
  }>();
  const { showIsland } = useDynamicIsland();
  const {
    isAuthenticated,
    authUser,
    role,
    userName,
    savedAddress,
    bookings,
  } = useMarketplace();

  const [activeTab, setActiveTab] = useState<SupportSurfaceTab>(
    params.tab === "tickets" || params.tab === "disputes"
      ? params.tab
      : "messages"
  );
  const [activeConversation, setActiveConversation] =
    useState<ConversationItem | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(
    INITIAL_CHAT_MESSAGES
  );
  const [inputText, setInputText] = useState("");

  // Live Support Tickets & Disputes queries/mutations
  const ticketsQuery = useSupportTickets(isAuthenticated);
  const createTicketMutation = useCreateSupportTicketMutation();
  const disputesQuery = useDisputes(isAuthenticated);
  const createDisputeMutation = useCreateDisputeMutation();

  const [refreshing, setRefreshing] = useState(false);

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
    if (params.tab === "tickets" || params.tab === "disputes" || params.tab === "messages") {
      setActiveTab(params.tab);
    }
    if (params.bookingId) {
      setDisputeBookingId(params.bookingId);
      setActiveTab("disputes");
      setShowDisputeModal(true);
    }
  }, [params.bookingId, params.tab]);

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

  const handleRefresh = useCallback(async () => {
    if (!isAuthenticated) return;
    setRefreshing(true);
    try {
      await Promise.all([ticketsQuery.refetch(), disputesQuery.refetch()]);
    } finally {
      setRefreshing(false);
    }
  }, [disputesQuery, isAuthenticated, ticketsQuery]);

  const handleSendMessage = () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;

    triggerLightHaptic();
    const newMsg: ChatMessage = {
      id: `m-${Date.now()}`,
      sender: "me",
      text: trimmed,
      time: "Now",
    };
    setMessages((prev) => [...prev, newMsg]);
    setInputText("");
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
        text2: "Escrow funds are protected while Trust & Safety reviews.",
      });
      showIsland({
        title: `Case ${created.caseCode}`,
        subtitle: "Escrow dispute opened",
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

  if (activeConversation) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <GlossyBackdrop variant="app" />

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {/* Glossy Chat Header */}
          <View style={styles.chatHeader}>
            <View className="flex-row items-center flex-1 mr-3">
              <Pressable
                onPress={() => setActiveConversation(null)}
                style={styles.backCircle}
              >
                <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
              </Pressable>

              <View className="w-11 h-11 rounded-full overflow-hidden bg-[#EDF5FF] border-2 border-white ml-2.5">
                <Image
                  source={activeConversation.avatar}
                  className="w-full h-full"
                  resizeMode="cover"
                />
              </View>

              <View className="ml-3 flex-1">
                <Text style={styles.chatName} numberOfLines={1}>
                  {activeConversation.name}
                </Text>
                <Text style={styles.chatRole}>{activeConversation.roleLabel}</Text>
              </View>
            </View>

            <Pressable
              onPress={() =>
                showIsland({
                  title: `Calling ${activeConversation.name}...`,
                  subtitle: "+234 812 345 6789",
                  icon: "call",
                  tone: "info",
                })
              }
              style={styles.callCircle}
            >
              <Ionicons name="call" size={18} color={colors.brand.royal} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.chatScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {messages.map((msg) => {
              const isMe = msg.sender === "me";

              if (msg.image) {
                return (
                  <Animated.View
                    key={msg.id}
                    entering={FadeInUp.duration(220)}
                    className="items-end mb-4"
                  >
                    <View style={styles.imageBubble}>
                      <Image
                        source={msg.image}
                        className="w-full h-full"
                        resizeMode="cover"
                      />
                      <View className="absolute bottom-2 right-2.5 bg-black/50 px-2 py-0.5 rounded-full flex-row items-center">
                        <Text
                          className="text-[10px] text-white mr-1"
                          style={{ fontFamily: "Poppins-Regular" }}
                        >
                          {msg.time}
                        </Text>
                        <Ionicons name="checkmark-done" size={12} color="#FFFFFF" />
                      </View>
                    </View>
                  </Animated.View>
                );
              }

              if (isMe) {
                return (
                  <Animated.View
                    key={msg.id}
                    entering={FadeInUp.duration(200)}
                    className="items-end mb-3.5"
                  >
                    <LinearGradient
                      colors={[...gradients.glossyBlue]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.sentBubble}
                    >
                      <Text style={styles.sentText}>{msg.text}</Text>
                      <View className="flex-row items-center justify-end mt-1">
                        <Text style={styles.sentTime}>{msg.time}</Text>
                        <Ionicons name="checkmark-done" size={12} color="#FFFFFF" />
                      </View>
                    </LinearGradient>
                  </Animated.View>
                );
              }

              return (
                <Animated.View
                  key={msg.id}
                  entering={FadeInUp.duration(200)}
                  className="flex-row items-start mb-3.5"
                >
                  <View className="w-8 h-8 rounded-full overflow-hidden bg-[#EDF5FF] mr-2.5 mt-1 border border-white">
                    <Image
                      source={activeConversation.avatar}
                      className="w-full h-full"
                      resizeMode="cover"
                    />
                  </View>
                  <View style={styles.receivedBubble}>
                    <Text style={styles.receivedText}>{msg.text}</Text>
                    <Text style={styles.receivedTime}>{msg.time}</Text>
                  </View>
                </Animated.View>
              );
            })}
          </ScrollView>

          <View style={styles.composerWrap}>
            <TouchableOpacity
              onPress={() =>
                showIsland({
                  title: "Attach Photo",
                  subtitle: "Share job photos directly in chat",
                  icon: "image",
                  tone: "info",
                })
              }
              style={styles.attachBtn}
            >
              <Ionicons name="attach" size={20} color={colors.brand.slate} />
            </TouchableOpacity>

            <View style={styles.inputPill}>
              <TextInput
                value={inputText}
                onChangeText={setInputText}
                placeholder="Type a message..."
                placeholderTextColor="#89A3C4"
                onSubmitEditing={handleSendMessage}
                returnKeyType="send"
                className="flex-1 text-[13.5px] text-[#071A38] h-full"
                style={{ fontFamily: "Poppins-Regular" }}
              />
            </View>

            <Pressable onPress={handleSendMessage} style={styles.sendCircle}>
              <LinearGradient
                colors={[...gradients.glossyBlue]}
                style={StyleSheet.absoluteFill}
              />
              <Ionicons name="paper-plane" size={17} color="#FFFFFF" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GlossyBackdrop variant="app" />

      {/* Header */}
      <View className="flex-row items-center justify-between px-5 pt-2 pb-3">
        <View>
          <Text style={styles.eyebrow}>Direct Chats & Resolution Center</Text>
          <Text style={styles.pageTitle}>
            {activeTab === "messages"
              ? "Messages"
              : activeTab === "tickets"
                ? "Support"
                : "Disputes"}
          </Text>
        </View>

        {activeTab === "messages" ? (
          <Pressable
            onPress={() => setActiveConversation(CONVERSATIONS[0])}
            style={styles.quickActionPill}
          >
            <Ionicons
              name="chatbubbles-outline"
              size={14}
              color={colors.brand.royal}
            />
            <Text style={styles.quickActionText}>Active Chat</Text>
          </Pressable>
        ) : activeTab === "tickets" ? (
          <Pressable
            onPress={() => setShowTicketModal(true)}
            style={styles.quickActionPillBlue}
          >
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.quickActionTextWhite}>New Ticket</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => setShowDisputeModal(true)}
            style={styles.quickActionPillBlue}
          >
            <Ionicons name="shield-outline" size={14} color="#FFFFFF" />
            <Text style={styles.quickActionTextWhite}>Open Dispute</Text>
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
                />
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? "#FFFFFF" : colors.brand.ink },
                  ]}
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
          activeTab !== "messages" ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#1664F6"
              colors={["#1664F6"]}
            />
          ) : undefined
        }
      >
        {activeTab === "messages" ? (
          (role === "artisan" ? CONVERSATIONS.slice(1) : CONVERSATIONS).map(
            (item, idx) => (
              <Animated.View
                key={item.id}
                entering={FadeInUp.delay(idx * 35).duration(220)}
              >
                <GlossyCard
                  variant="white"
                  borderRadius={22}
                  onPress={() => setActiveConversation(item)}
                  style={{ marginBottom: 11 }}
                  contentStyle={styles.convRow}
                >
                  <View className="w-14 h-14 rounded-full overflow-hidden bg-[#EDF5FF] border-2 border-[#D8E8FF]">
                    <Image
                      source={item.avatar}
                      className="w-full h-full"
                      resizeMode="cover"
                    />
                  </View>

                  <View className="flex-1 ml-3.5 pr-2">
                    <Text style={styles.convName}>{item.name}</Text>
                    <Text style={styles.convSub} numberOfLines={2}>
                      {item.subtitle}
                    </Text>
                  </View>

                  <View className="items-end justify-between self-stretch py-0.5">
                    <Text style={styles.convTime}>{item.timeAgo}</Text>
                    {item.unreadCount ? (
                      <LinearGradient
                        colors={[...gradients.glossyBlue]}
                        style={styles.unreadDot}
                      >
                        <Text style={styles.unreadText}>
                          {item.unreadCount}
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
            )
          )
        ) : !isAuthenticated ? (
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
              Sign in to view and submit live support tickets or escrow disputes.
            </Text>
            <GlossyButton
              title="Sign In"
              variant="blue"
              size="sm"
              onPress={() => router.push("/(auth)/sign-in")}
              style={{ marginTop: 14, width: 160 }}
            />
          </GlossyCard>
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
                    <Text style={styles.ticketMeta}>
                      {ticket.city} • Updated {ticket.updatedAt}
                    </Text>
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
              <GlossyButton
                title="Create Support Ticket"
                variant="blue"
                size="sm"
                onPress={() => setShowTicketModal(true)}
                style={{ marginTop: 14, width: 210 }}
              />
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
                      Escrow: {formatNaira(item.escrowAmount)}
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
              If something goes wrong with a booking, you can open an escrow
              dispute so Trust & Safety protects your funds.
            </Text>
            <GlossyButton
              title="Open Booking Dispute"
              variant="blue"
              size="sm"
              onPress={() => setShowDisputeModal(true)}
              style={{ marginTop: 14, width: 210 }}
            />
          </GlossyCard>
        )}
      </ScrollView>

      {/* New Support Ticket Bottom Sheet */}
      <BaseBottomSheet
        visible={showTicketModal}
        onClose={() => setShowTicketModal(false)}
        title="New Support Ticket"
        subtitle="Direct line to Skilled4U Support"
        scrollable
        maxHeight="85%"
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
            ticketErrors.city && { borderColor: "#DC2626", backgroundColor: "#FEF2F2" },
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

        <GlossyButton
          title="Submit Ticket"
          variant="blue"
          rightIcon="paper-plane-outline"
          onPress={handleCreateTicket}
          loading={createTicketMutation.isPending}
          style={{ marginTop: 18 }}
        />
      </BaseBottomSheet>

      {/* Open Dispute Bottom Sheet */}
      <BaseBottomSheet
        visible={showDisputeModal}
        onClose={() => setShowDisputeModal(false)}
        title="Open Escrow Dispute"
        subtitle="Freeze payout while Trust & Safety investigates"
        scrollable
        maxHeight="85%"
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

        <GlossyButton
          title="Open Dispute Case"
          variant="blue"
          rightIcon="shield-outline"
          onPress={handleCreateDispute}
          loading={createDisputeMutation.isPending}
          style={{ marginTop: 18 }}
        />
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
  quickActionPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.94)",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    ...shadows.card,
  },
  quickActionText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.ink,
    marginLeft: 5,
  },
  quickActionPillBlue: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand.royal,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
    ...shadows.blueGlow,
  },
  quickActionTextWhite: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: "#FFFFFF",
    marginLeft: 4,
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 999,
    overflow: "hidden",
    gap: 5,
  },
  segmentText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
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
  convName: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
    marginBottom: 2,
  },
  convSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
  },
  convTime: {
    fontFamily: "Poppins-Medium",
    fontSize: 11,
    color: colors.brand.muted,
  },
  unreadDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  unreadText: {
    fontFamily: "Poppins-Bold",
    fontSize: 10.5,
    color: "#FFFFFF",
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
  emptyBox: {
    alignItems: "center",
    padding: 28,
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
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderBottomWidth: 1,
    borderBottomColor: colors.brand.iceBorder,
  },
  backCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
  },
  chatName: {
    fontFamily: "Poppins-Bold",
    fontSize: 15.5,
    color: colors.brand.ink,
  },
  chatRole: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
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
  chatScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
  },
  imageBubble: {
    width: 240,
    height: 156,
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    ...shadows.card,
  },
  sentBubble: {
    borderRadius: 22,
    borderTopRightRadius: 6,
    paddingHorizontal: 15,
    paddingVertical: 11,
    maxWidth: "78%",
    ...shadows.blueGlow,
  },
  sentText: {
    fontFamily: "Poppins-Regular",
    fontSize: 13.5,
    color: "#FFFFFF",
    lineHeight: 20,
  },
  sentTime: {
    fontFamily: "Poppins-Regular",
    fontSize: 10,
    color: "rgba(255,255,255,0.85)",
    marginRight: 4,
  },
  receivedBubble: {
    backgroundColor: "rgba(255,255,255,0.96)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    borderRadius: 22,
    borderTopLeftRadius: 6,
    paddingHorizontal: 15,
    paddingVertical: 11,
    maxWidth: "76%",
    ...shadows.card,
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
  composerWrap: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 94,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderTopWidth: 1,
    borderBottomColor: colors.brand.iceBorder,
    borderTopColor: colors.brand.iceBorder,
  },
  attachBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  inputPill: {
    flex: 1,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    borderRadius: 999,
    paddingHorizontal: 16,
    height: 44,
    marginRight: 8,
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
});
