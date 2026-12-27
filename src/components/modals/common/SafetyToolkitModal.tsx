import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../../../constants/theme";
import { useDynamicIsland } from "../../../motion/DynamicIslandContext";
import { triggerLightHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { GlossyButton } from "../../motion/GlossyButton";
import { SpringBottomSheet } from "../../motion/SpringBottomSheet";

interface SafetyToolkitModalProps {
  visible: boolean;
  artisanName?: string;
  securityPin?: string;
  onClose: () => void;
}

export function SafetyToolkitModal({
  visible,
  artisanName = "Emeka Okafor",
  securityPin = "4921",
  onClose,
}: SafetyToolkitModalProps) {
  const { showIsland } = useDynamicIsland();

  const handleAction = (title: string, subtitle: string) => {
    triggerLightHaptic();
    playMotionSound("confirm");
    onClose();
    showIsland({ title, subtitle, icon: "shield-checkmark", tone: "success" });
  };

  return (
    <SpringBottomSheet
      visible={visible}
      onClose={onClose}
      title="Safety Shield"
      subtitle="Protected on every Skilled4U booking"
      maxHeight="72%"
    >
      {/* Handshake PIN Banner */}
      <View style={styles.pinBanner}>
        <View>
          <Text style={styles.pinEyebrow}>Verified Handshake PIN</Text>
          <Text style={styles.pinSub}>
            Share with {artisanName.split(" ")[0]} upon arrival
          </Text>
        </View>
        <View style={styles.pinCodePill}>
          <Text style={styles.pinCodeText}>{securityPin}</Text>
        </View>
      </View>

      <View style={styles.actionList}>
        <Pressable
          onPress={() =>
            handleAction("Live Link Copied", "Share arrival ETA with family")
          }
          style={styles.row}
        >
          <View style={styles.iconCircle}>
            <Ionicons name="share-social" size={19} color={colors.brand.royal} />
          </View>
          <View className="flex-1">
            <Text style={styles.rowTitle}>Share Live Arrival Status</Text>
            <Text style={styles.rowSub}>Send live GPS tracker to trusted contacts</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.brand.muted} />
        </Pressable>

        <Pressable
          onPress={() =>
            handleAction("ID Verified", `${artisanName} passed NIN & trade checks`)
          }
          style={styles.row}
        >
          <View style={styles.iconCircle}>
            <Ionicons name="id-card" size={19} color={colors.brand.royal} />
          </View>
          <View className="flex-1">
            <Text style={styles.rowTitle}>Inspect Verified ID Badge</Text>
            <Text style={styles.rowSub}>Background-checked & escrow insured</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.brand.muted} />
        </Pressable>

        <Pressable
          onPress={() =>
            handleAction("Safety Team Alerted", "24/7 response desk standing by")
          }
          style={styles.row}
        >
          <View style={[styles.iconCircle, { backgroundColor: colors.semantic.errorBg }]}>
            <Ionicons name="call" size={19} color={colors.semantic.error} />
          </View>
          <View className="flex-1">
            <Text style={styles.rowTitle}>24/7 Safety Support Line</Text>
            <Text style={styles.rowSub}>Immediate assistance during any job</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.brand.muted} />
        </Pressable>
      </View>

      <GlossyButton
        title="Done"
        variant="blue"
        size="md"
        onPress={onClose}
        style={{ marginTop: 16 }}
      />
    </SpringBottomSheet>
  );
}

const styles = StyleSheet.create({
  pinBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.brand.iceTint,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 15,
    marginBottom: 14,
  },
  pinEyebrow: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.ink,
  },
  pinSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  pinCodePill: {
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
  },
  pinCodeText: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    letterSpacing: 3,
    color: "#FFFFFF",
  },
  actionList: {
    gap: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 13,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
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
});
