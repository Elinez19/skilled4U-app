import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, shadows } from "../../../constants/theme";
import { useDynamicIsland } from "../../../motion/DynamicIslandContext";
import { triggerLightHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossyCheckbox } from "../../motion/GlossyFormControls";
import { SpringBottomSheet } from "../../motion/SpringBottomSheet";

interface SafetyToolkitModalProps {
  visible: boolean;
  artisanName?: string;
  securityPin?: string;
  onClose: () => void;
}

export function SafetyToolkitModal({
  visible,
  artisanName = "Your Artisan",
  securityPin,
  onClose,
}: SafetyToolkitModalProps) {
  const { showIsland } = useDynamicIsland();
  const [autoShareContact, setAutoShareContact] = useState(true);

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
      maxHeight="80%"
      footer={
        <GlossyButton
          title="Done"
          variant="blue"
          size="md"
          onPress={onClose}
        />
      }
    >
      {/* Handshake PIN Banner (shown only when an active booking PIN exists) */}
      {securityPin && securityPin !== "----" ? (
        <View style={styles.pinBanner}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={styles.pinEyebrow}>Verified Handshake PIN</Text>
            <Text style={styles.pinSub}>
              Share with {artisanName.split(" ")[0]} only after the job is completed to your satisfaction
            </Text>
          </View>
          <View style={styles.pinCodePill}>
            <Text selectable style={styles.pinCodeText}>
              {securityPin}
            </Text>
          </View>
        </View>
      ) : null}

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
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Share Live Arrival Status</Text>
            <Text style={styles.rowSub}>
              Send live GPS tracker to trusted contacts
            </Text>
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
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Inspect Verified ID Badge</Text>
            <Text style={styles.rowSub}>
              Background-checked & payment insured
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.brand.muted} />
        </Pressable>

        <Pressable
          onPress={() =>
            handleAction("Safety Team Alerted", "24/7 response desk standing by")
          }
          style={styles.row}
        >
          <View style={styles.iconCircle}>
            <Ionicons name="call" size={19} color={colors.brand.royal} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>24/7 Safety Support Line</Text>
            <Text style={styles.rowSub}>
              Immediate assistance during any job
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.brand.muted} />
        </Pressable>
      </View>

      <GlossyCheckbox
        label="Auto-notify my emergency contact on arrival"
        subtitle="Sends a live tracking link when the job starts"
        checked={autoShareContact}
        onToggle={setAutoShareContact}
        style={{ marginTop: 12 }}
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
    borderRadius: 24,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 16,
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
    paddingVertical: 9,
    borderRadius: 16,
    borderCurve: "continuous",
    ...shadows.blueGlow,
  },
  pinCodeText: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    letterSpacing: 3,
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
  actionList: {
    gap: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 14,
    ...shadows.card,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 15,
    borderCurve: "continuous",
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
