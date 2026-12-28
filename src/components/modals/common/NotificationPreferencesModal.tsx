import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View } from "react-native";
import { NotificationPrefs, useMarketplace } from "../../../context/MarketplaceContext";
import { useDynamicIsland } from "../../../motion/DynamicIslandContext";
import { triggerSelectionHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossySelectDropdown } from "../../motion/GlossyDropdownAction";
import { GlossyCheckbox } from "../../motion/GlossyFormControls";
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
    title: "Wallet & Payments",
    subtitle: "Protected payments, payouts & withdrawals",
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
      maxHeight="86%"
      footer={
        <GlossyButton
          title="Save Preferences"
          variant="blue"
          size="md"
          rightIcon="checkmark"
          onPress={() => {
            onClose();
            showIsland({
              title: "Alert Settings Saved",
              subtitle: `Cadence: ${notifPrefs.cadence}`,
              tone: "success",
            });
          }}
        />
      }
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
            subtitle: "Only GPS arrivals & payment events",
            icon: "shield-checkmark-outline",
          },
        ]}
      />

      <View style={styles.list}>
        {TOGGLE_ROWS.map((row) => (
          <GlossyCheckbox
            key={row.key}
            label={row.title}
            subtitle={row.subtitle}
            checked={notifPrefs[row.key]}
            onToggle={() => toggle(row.key)}
          />
        ))}
      </View>
    </SpringBottomSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 10,
  },
});
