import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Image,
  ImageSourcePropType,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { GlossyBackdrop, GlossyCard } from "../../components/motion";
import { images } from "../../constants/images";
import { colors, gradients, shadows } from "../../constants/theme";
import { useDynamicIsland } from "../../motion/DynamicIslandContext";
import { triggerLightHaptic } from "../../motion/haptics";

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

export default function MessagesScreen() {
  const { showIsland } = useDynamicIsland();
  const [role, setRole] = useState<"customer" | "artisan">("customer");
  const [activeConversation, setActiveConversation] =
    useState<ConversationItem | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(
    INITIAL_CHAT_MESSAGES
  );
  const [inputText, setInputText] = useState("");

  useFocusEffect(
    useCallback(() => {
      const loadRole = async () => {
        try {
          const raw = await AsyncStorage.getItem("skilled4u_user_draft");
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed.role === "artisan" || parsed.role === "customer") {
              setRole(parsed.role);
            }
          }
        } catch {
          // ignore
        }
      };
      loadRole();
    }, [])
  );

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

          {/* Glossy Composer Bar (raised above floating glass tab bar) */}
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

      <View className="flex-row items-center justify-between px-5 pt-2 pb-3">
        <View>
          <Text style={styles.eyebrow}>Direct Support & Chats</Text>
          <Text style={styles.pageTitle}>Messages</Text>
        </View>

        <Pressable
          onPress={() => setActiveConversation(CONVERSATIONS[0])}
          style={styles.quickChatPill}
        >
          <Ionicons
            name="chatbubbles-outline"
            size={14}
            color={colors.brand.royal}
          />
          <Text style={styles.quickChatText}>Active Chat</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.listScrollContent}
        showsVerticalScrollIndicator={false}
      >
        {(role === "artisan" ? CONVERSATIONS.slice(1) : CONVERSATIONS).map(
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
                      <Text style={styles.unreadText}>{item.unreadCount}</Text>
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
        )}
      </ScrollView>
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
  quickChatPill: {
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
  quickChatText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.ink,
    marginLeft: 5,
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
