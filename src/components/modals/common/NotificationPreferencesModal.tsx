import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../../../constants/theme";
import { NotificationPrefs, useMarketplace } from "../../../context/MarketplaceContext";
import { useDynamicIsland } from "../../../motion/DynamicIslandContext";
import { triggerSelectionHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossySelectDropdown } from "../../motion/GlossyDropdownAction";
import { SpringBottomSheet } from "../../motion/SpringBottomSheet";

interface NotificationPreferencesModalProps {
  visible: boolean;
  onClose: () => void;
}

const TOGGLE_ROWS: {
  key: keyof Omit<NotificationPrefs, "cadence">;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    key: "bookings",
    title: "Booking Updates",
    subtitle: "Confirmations, schedules & status changes",
    icon: "calendar-outline",
  },
  {
    key: "liveArrival",
    title: "Live Arrival & GPS Alerts",
    subtitle: "Real-time ETA & Handshake PIN alerts",
    icon: "navigate-outline",
  },
  {
    key: "payments",
    title: "Wallet & Escrow",
    subtitle: "Escrow holds, payouts & withdrawals",
    icon: "wallet-outline",
  },
  {
    key: "messages",
    title: "Direct Messages",
    subtitle: "Replies from artisans & clients",
    icon: "chatbubble-ellipses-outline",
  },
  {
    key: "offers",
    title: "Offers & Credits",
    subtitle: "Promo codes & loyalty cashback",
    icon: "sparkles-outline",
  },
];

export function NotificationPreferencesModal({
  visible,
  onClose,
}: NotificationPreferencesModalProps) {
  const { notifPrefs, updateNotifPrefs } = useMarketplace();
  const { showIsland } = useDynamicIsland();

  const toggle = (key: keyof Omit<NotificationPrefs, "cadence">) => {
    triggerSelectionHaptic();
    playMotionSound("tick");
    updateNotifPrefs({ [key]: !notifPrefs[key] });
  };

  return (
    <SpringBottomSheet
      visible={visible}
      onClose={onClose}
      title="Notification Settings"
      subtitle="Control alerts & delivery cadence"
      scrollable
      maxHeight="84%"
    >
      <GlossySelectDropdown
        label="Delivery Cadence"
        selectedId={notifPrefs.cadence}
        onSelect={(val) =>
          updateNotifPrefs({
            cadence: val as NotificationPrefs["cadence"],
          })
        }
        options={[
          {
            id: "Instant",
            label: "Instant Real-Time",
            subtitle: "Receive live alerts immediately",
            icon: "flash-outline",
          },
          {
            id: "Summary Digest",
            label: "Hourly Summary Digest",
            subtitle: "Group non-urgent alerts hourly",
            icon: "time-outline",
          },
          {
            id: "Urgent Only",
            label: "Urgent & Arrival Only",
            subtitle: "Only GPS arrivals & escrow events",
            icon: "shield-checkmark-outline",
          },
        ]}
      />

      <View style={styles.list}>
        {TOGGLE_ROWS.map((row) => {
          const active = notifPrefs[row.key];
          return (
            <Pressable
              key={row.key}
              onPress={() => toggle(row.key)}
              style={styles.row}
            >
              <View className="flex-row items-center flex-1 mr-3">
                <View style={styles.iconBox}>
                  <Ionicons
                    name={row.icon}
                    size={18}
                    color={colors.brand.royal}
                  />
                </View>
                <View className="flex-1">
                  <Text style={styles.rowTitle}>{row.title}</Text>
                  <Text style={styles.rowSub}>{row.subtitle}</Text>
                </View>
              </View>

              <View
                style={[styles.track, active && styles.trackOn]}
              >
                <View
                  style={[styles.thumb, active && styles.thumbOn]}
                />
              </View>
            </Pressable>
          );
        })}
      </View>

      <GlossyButton
        title="Save Preferences"
        variant="blue"
        size="md"
        onPress={() => {
          onClose();
          showIsland({
            title: "Alert Settings Saved",
            subtitle: `Cadence: ${notifPrefs.cadence}`,
            tone: "success",
          });
        }}
        style={{ marginTop: 18 }}
      />
    </SpringBottomSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F6FAFF",
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 13,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  rowTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
  },
  rowSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  track: {
    width: 46,
    height: 26,
    borderRadius: 999,
    backgroundColor: colors.brand.iceBorderStrong,
    padding: 3,
    justifyContent: "center",
  },
  trackOn: {
    backgroundColor: colors.brand.royal,
  },
  thumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
  },
  thumbOn: {
    alignSelf: "flex-end",
  },
});
