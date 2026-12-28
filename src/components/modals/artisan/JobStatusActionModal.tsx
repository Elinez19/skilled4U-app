import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../../../constants/theme";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossySelectDropdown } from "../../motion/GlossyDropdownAction";
import { GlossyCheckbox } from "../../motion/GlossyFormControls";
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
    subtitle: "Timer & payment protection active",
    icon: "construct-outline" as const,
  },
  {
    id: "Completed",
    label: "Mark Completed (Enter PIN)",
    subtitle: "Verify PIN to release payout",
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
  const [sendClientPush, setSendClientPush] = useState(true);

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
      maxHeight="82%"
      footer={
        <View style={styles.footerStack}>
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
          />
          <View style={styles.secondaryRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <GlossyButton
                title="Message"
                variant="whiteBlue"
                size="sm"
                leftIcon="chatbubble-ellipses-outline"
                onPress={() => {
                  onClose();
                  onChatClient?.();
                }}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <GlossyButton
                title="Call Client"
                variant="whiteBlue"
                size="sm"
                leftIcon="call-outline"
                onPress={() => {
                  onClose();
                  onCallClient?.();
                }}
              />
            </View>
          </View>
        </View>
      }
    >
      {/* Current Status Pill */}
      <View style={styles.statusBanner}>
        <View style={styles.bannerLeft}>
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

      <GlossyCheckbox
        label="Notify client immediately via live push alert"
        subtitle="Updates their live GPS arrival screen"
        checked={sendClientPush}
        onToggle={setSendClientPush}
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
    borderRadius: 20,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginBottom: 16,
  },
  bannerLeft: {
    flexDirection: "row",
    alignItems: "center",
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
  footerStack: {
    gap: 10,
  },
  secondaryRow: {
    flexDirection: "row",
    gap: 10,
  },
});
