import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../../../constants/theme";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossySelectDropdown } from "../../motion/GlossyDropdownAction";
import { GlossyCheckbox, GlossyInput } from "../../motion/GlossyFormControls";
import { BaseBottomSheet } from "../common/BaseBottomSheet";

interface CancelBookingModalProps {
  visible: boolean;
  artisanName?: string;
  onClose: () => void;
  onConfirmCancel: (reason: string) => void;
}

const CANCEL_REASONS = [
  {
    id: "Reschedule needed",
    label: "Schedule changed / Need another time",
    subtitle: "Free rebooking available",
    icon: "calendar-outline" as const,
  },
  {
    id: "Found alternative",
    label: "Issue already resolved",
    subtitle: "Full escrow refund to wallet",
    icon: "checkmark-done-outline" as const,
  },
  {
    id: "Artisan delayed",
    label: "Longer arrival time than expected",
    subtitle: "Switch to another nearby pro",
    icon: "time-outline" as const,
  },
  {
    id: "Price adjustment",
    label: "Need to revise service scope",
    subtitle: "Update booking estimate",
    icon: "pricetag-outline" as const,
  },
];

export function CancelBookingModal({
  visible,
  artisanName = "Emeka Okafor",
  onClose,
  onConfirmCancel,
}: CancelBookingModalProps) {
  const [reason, setReason] = useState(CANCEL_REASONS[0].id);
  const [note, setNote] = useState("");
  const [refundToWallet, setRefundToWallet] = useState(true);

  return (
    <BaseBottomSheet
      visible={visible}
      onClose={onClose}
      title="Cancel Booking"
      subtitle={`Scheduled with ${artisanName}`}
      maxHeight="82%"
      footer={
        <View style={styles.footerStack}>
          <GlossyButton
            title="Confirm Cancellation"
            variant="blue"
            size="md"
            rightIcon="close-circle-outline"
            onPress={() => {
              onConfirmCancel(note.trim() ? `${reason}: ${note.trim()}` : reason);
              setNote("");
            }}
          />
          <GlossyButton
            title="Keep This Booking"
            variant="whiteBlue"
            size="sm"
            onPress={onClose}
          />
        </View>
      }
    >
      <View style={styles.noticeCard}>
        <View style={styles.noticeIcon}>
          <Ionicons
            name="shield-checkmark"
            size={18}
            color={colors.brand.royal}
          />
        </View>
        <Text style={styles.noticeText}>
          Cancelling before work starts refunds 100% of your escrow hold directly
          to your Skilled4U Wallet.
        </Text>
      </View>

      <GlossySelectDropdown
        label="Reason for Cancellation"
        selectedId={reason}
        onSelect={setReason}
        options={CANCEL_REASONS}
      />

      <GlossyInput
        label="Additional Note"
        optionalTag="(Optional)"
        value={note}
        onChangeText={setNote}
        placeholder="Share any helpful context for the artisan..."
        multiline
        numberOfLines={3}
      />

      <GlossyCheckbox
        label="Refund escrow instantly to my Skilled4U Wallet"
        subtitle="Available immediately for your next booking"
        checked={refundToWallet}
        onToggle={setRefundToWallet}
      />
    </BaseBottomSheet>
  );
}

const styles = StyleSheet.create({
  noticeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand.iceTint,
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 14,
    marginBottom: 16,
  },
  noticeIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  noticeText: {
    flex: 1,
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    lineHeight: 18.5,
    color: colors.brand.ink,
  },
  footerStack: {
    gap: 10,
  },
});
