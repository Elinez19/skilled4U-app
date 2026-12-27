import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { colors } from "../../../constants/theme";
import {
  GlossySelectDropdown,
  GlossySplitDropdown,
} from "../../motion/GlossyDropdownAction";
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

  return (
    <BaseBottomSheet
      visible={visible}
      onClose={onClose}
      title="Cancel Booking"
      subtitle={`Scheduled with ${artisanName}`}
      maxHeight="76%"
    >
      <View style={styles.noticeCard}>
        <Ionicons
          name="information-circle"
          size={20}
          color={colors.brand.royal}
          style={{ marginRight: 10 }}
        />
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

      <Text style={styles.label}>Additional Note (Optional)</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Share any context for the artisan..."
        placeholderTextColor="#7C9BC7"
        multiline
        numberOfLines={2}
        style={styles.input}
      />

      <GlossySplitDropdown
        primaryLabel="Confirm Cancellation"
        primaryIcon="close-circle-outline"
        variant="blue"
        menuDirection="up"
        alignMenu="right"
        onPrimaryPress={() => {
          onConfirmCancel(note.trim() ? `${reason}: ${note.trim()}` : reason);
          setNote("");
        }}
        options={[
          {
            id: "keep",
            label: "Keep This Booking",
            subtitle: "Return without cancelling",
            icon: "checkmark-circle-outline",
            onPress: onClose,
          },
          {
            id: "reschedule",
            label: "Reschedule Instead",
            subtitle: "Pick a better time slot",
            icon: "calendar-outline",
            onPress: onClose,
          },
        ]}
      />
    </BaseBottomSheet>
  );
}

const styles = StyleSheet.create({
  noticeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand.iceTint,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 13,
    marginBottom: 14,
  },
  noticeText: {
    flex: 1,
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.brand.ink,
  },
  label: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
    marginBottom: 7,
  },
  input: {
    backgroundColor: "#F6FAFF",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    borderRadius: 18,
    padding: 12,
    height: 62,
    textAlignVertical: "top",
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.ink,
    marginBottom: 18,
  },
});
