import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { colors, gradients, shadows } from "../../../constants/theme";
import { AppNotification } from "../../../context/MarketplaceContext";
import { useDynamicIsland } from "../../../motion/DynamicIslandContext";
import { playMotionSound } from "../../../motion/sounds";
import { GlossySplitDropdown } from "../../motion/GlossyDropdownAction";
import { SpringBottomSheet } from "../../motion/SpringBottomSheet";

interface NotificationDetailModalProps {
  visible: boolean;
  notification: AppNotification | null;
  onClose: () => void;
  onDismissNotification?: (id: string) => void;
  onOpenPreferences?: () => void;
}

export function NotificationDetailModal({
  visible,
  notification,
  onClose,
  onDismissNotification,
  onOpenPreferences,
}: NotificationDetailModalProps) {
  const { showIsland } = useDynamicIsland();

  if (!notification) return null;

  const openLinkedScreen = () => {
    onClose();
    playMotionSound("whoosh");
    if (notification.route) {
      router.push(notification.route as any);
    } else {
      router.push("/(tabs)/jobs");
    }
  };

  return (
    <SpringBottomSheet
      visible={visible}
      onClose={onClose}
      title={notification.category}
      subtitle={notification.timeAgo}
      maxHeight="76%"
    >
      {/* Hero Summary Card */}
      <LinearGradient
        colors={[...gradients.glossyBlue]}
        start={{ x: 0.08, y: 0 }}
        end={{ x: 0.92, y: 1 }}
        style={styles.heroCard}
      >
        <View className="flex-row items-center justify-between mb-3">
          <View style={styles.heroIconWrap}>
            {notification.counterpartyAvatar ? (
              <Image
                source={notification.counterpartyAvatar}
                style={styles.heroAvatar}
                resizeMode="cover"
              />
            ) : (
              <Ionicons name={notification.icon} size={22} color="#FFFFFF" />
            )}
          </View>

          {notification.amountBadge ? (
            <View style={styles.badgePill}>
              <Text style={styles.badgePillText}>{notification.amountBadge}</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.heroTitle}>{notification.title}</Text>
        <Text style={styles.heroSub}>{notification.subtitle}</Text>
      </LinearGradient>

      {/* Details Body */}
      <View style={styles.detailBox}>
        <Text style={styles.detailLabel}>Activity Details</Text>
        <Text style={styles.detailText}>{notification.details}</Text>

        {notification.securityPin ? (
          <View style={styles.pinStrip}>
            <View className="flex-row items-center">
              <Ionicons
                name="shield-checkmark"
                size={16}
                color={colors.brand.royal}
              />
              <Text style={styles.pinHint}>Verified Handshake PIN</Text>
            </View>
            <View style={styles.pinChip}>
              <Text style={styles.pinValue}>{notification.securityPin}</Text>
            </View>
          </View>
        ) : null}
      </View>

      {/* Connected Split Action Dropdown Footer */}
      <View style={styles.footerRow}>
        <GlossySplitDropdown
          primaryLabel={notification.actionLabel || "Open Now"}
          primaryIcon="arrow-forward"
          onPrimaryPress={openLinkedScreen}
          menuDirection="up"
          alignMenu="right"
          style={{ width: "100%" }}
          options={[
            {
              id: "chat",
              label: "Message in Chats",
              subtitle: notification.counterpartyName || "Open conversation",
              icon: "chatbubble-ellipses-outline",
              onPress: () => {
                onClose();
                router.push("/(tabs)/support");
              },
            },
            {
              id: "wallet",
              label: "Open Wallet & Payments",
              subtitle: "Inspect transactions",
              icon: "wallet-outline",
              onPress: () => {
                onClose();
                router.push("/(tabs)/market");
              },
            },
            {
              id: "prefs",
              label: "Notification Settings",
              subtitle: "Customize alert frequency",
              icon: "options-outline",
              onPress: () => {
                onClose();
                onOpenPreferences?.();
              },
            },
            {
              id: "dismiss",
              label: "Remove Notification",
              subtitle: "Clear from activity feed",
              icon: "trash-outline",
              onPress: () => {
                onDismissNotification?.(notification.id);
                onClose();
                showIsland({
                  title: "Notification Removed",
                  subtitle: notification.title,
                  tone: "info",
                });
              },
            },
          ]}
        />
      </View>
    </SpringBottomSheet>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: 24,
    padding: 18,
    marginBottom: 14,
    ...shadows.blueGlow,
  },
  heroIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "rgba(255,255,255,0.22)",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.48)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  heroAvatar: {
    width: "100%",
    height: "100%",
  },
  badgePill: {
    backgroundColor: "rgba(255,255,255,0.24)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.45)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgePillText: {
    fontFamily: "Poppins-Bold",
    fontSize: 12,
    color: "#FFFFFF",
  },
  heroTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    color: "#FFFFFF",
  },
  heroSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: "rgba(235, 245, 255, 0.9)",
    marginTop: 2,
  },
  detailBox: {
    backgroundColor: "#F6FAFF",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 15,
    marginBottom: 18,
  },
  detailLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: 13,
    color: colors.brand.ink,
    marginBottom: 4,
  },
  detailText: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    lineHeight: 20,
    color: colors.brand.slate,
  },
  pinStrip: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.brand.iceBorder,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pinHint: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.ink,
    marginLeft: 6,
  },
  pinChip: {
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
  },
  pinValue: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    letterSpacing: 2,
    color: "#FFFFFF",
  },
  footerRow: {
    alignItems: "flex-end",
  },
});
