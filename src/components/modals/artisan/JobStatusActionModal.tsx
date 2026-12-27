import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../../../constants/theme";
import { GlossyButton } from "../../motion/GlossyButton";
import {
  GlossySelectDropdown,
  GlossySplitDropdown,
} from "../../motion/GlossyDropdownAction";
import { BaseBottomSheet } from "../common/BaseBottomSheet";

export type ArtisanJobProgressStatus =
  | "Pending"
  | "Confirmed"
  | "On the Way"
  | "Arrived"
  | "In Progress"
  | "Completed";

interface JobStatusActionModalProps {
  visible: boolean;
  jobTitle?: string;
  clientName?: string;
  currentStatus: ArtisanJobProgressStatus;
  onClose: () => void;
  onUpdateStatus: (newStatus: ArtisanJobProgressStatus) => void;
  onRequestCompletionCode: () => void;
  onCallClient?: () => void;
  onChatClient?: () => void;
}

const STATUS_OPTIONS = [
  {
    id: "Confirmed",
    label: "Confirmed & Scheduled",
    subtitle: "Lock in client appointment slot",
    icon: "checkmark-circle-outline" as const,
  },
  {
    id: "On the Way",
    label: "On the Way (Start GPS)",
    subtitle: "Notify client with live ETA",
    icon: "navigate-outline" as const,
  },
  {
    id: "Arrived",
    label: "Arrived at Client Location",
    subtitle: "Ready for Handshake PIN check",
    icon: "location-outline" as const,
  },
  {
    id: "In Progress",
    label: "Work In Progress",
    subtitle: "Timer & escrow protection active",
    icon: "construct-outline" as const,
  },
  {
    id: "Completed",
    label: "Mark Completed (Enter PIN)",
    subtitle: "Verify PIN to release escrow payout",
    icon: "shield-checkmark-outline" as const,
  },
];

export function JobStatusActionModal({
  visible,
  jobTitle = "Plumbing Service",
  clientName = "Aisha Bello",
  currentStatus,
  onClose,
  onUpdateStatus,
  onRequestCompletionCode,
  onCallClient,
  onChatClient,
}: JobStatusActionModalProps) {
  const [selectedStatus, setSelectedStatus] =
    useState<ArtisanJobProgressStatus>(currentStatus);

  useEffect(() => {
    setSelectedStatus(currentStatus);
  }, [currentStatus, visible]);

  const handleCommitStatus = () => {
    if (selectedStatus === "Completed") {
      onClose();
      onRequestCompletionCode();
    } else {
      onUpdateStatus(selectedStatus);
      onClose();
    }
  };

  return (
    <BaseBottomSheet
      visible={visible}
      onClose={onClose}
      title="Update Job Status"
      subtitle={`${jobTitle} • ${clientName}`}
      maxHeight="76%"
    >
      {/* Current Status Pure Blue & White Pill */}
      <View style={styles.statusBanner}>
        <View className="flex-row items-center">
          <View style={styles.dotBlue} />
          <Text style={styles.bannerLabel}>Current Stage</Text>
        </View>
        <View style={styles.stageChip}>
          <Text style={styles.stageChipText}>{currentStatus}</Text>
        </View>
      </View>

      {/* Dropdown Status Picker */}
      <GlossySelectDropdown
        label="Select Next Job Stage"
        selectedId={selectedStatus}
        onSelect={(val) => setSelectedStatus(val as ArtisanJobProgressStatus)}
        options={STATUS_OPTIONS}
      />

      {/* Primary Commit CTA + Split Client Actions Dropdown */}
      <GlossyButton
        title={
          selectedStatus === "Completed"
            ? "Verify PIN & Complete Job"
            : `Update to ${selectedStatus}`
        }
        variant="blue"
        size="md"
        rightIcon="arrow-forward"
        onPress={handleCommitStatus}
        style={{ marginBottom: 12 }}
      />

      <GlossySplitDropdown
        primaryLabel={`Message ${clientName.split(" ")[0]}`}
        primaryIcon="chatbubble-ellipses-outline"
        variant="whiteBlue"
        menuDirection="up"
        alignMenu="right"
        onPrimaryPress={() => {
          onClose();
          onChatClient?.();
        }}
        options={[
          {
            id: "call",
            label: `Call ${clientName}`,
            subtitle: "Direct masked phone line",
            icon: "call-outline",
            onPress: () => {
              onClose();
              onCallClient?.();
            },
          },
          {
            id: "pin",
            label: "Enter Client Completion PIN",
            subtitle: "Release escrow immediately",
            icon: "key-outline",
            onPress: () => {
              onClose();
              onRequestCompletionCode();
            },
          },
        ]}
      />
    </BaseBottomSheet>
  );
}

const styles = StyleSheet.create({
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.brand.iceTint,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 16,
  },
  dotBlue: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brand.royal,
    marginRight: 8,
  },
  bannerLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  stageChip: {
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  stageChipText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: "#FFFFFF",
  },
});
