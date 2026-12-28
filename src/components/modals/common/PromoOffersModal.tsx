import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, gradients, shadows } from "../../../constants/theme";
import { useDynamicIsland } from "../../../motion/DynamicIslandContext";
import { triggerSelectionHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossyInput } from "../../motion/GlossyFormControls";
import { SpringBottomSheet } from "../../motion/SpringBottomSheet";

interface PromoOffersModalProps {
  visible: boolean;
  onClose: () => void;
}

const PROMOS = [
  {
    code: "FIRSTFIX20",
    title: "20% Off Next Booking",
    subtitle: "Valid on Plumbing, Electrical & AC repairs",
    discount: "Up to ₦4,000 off",
  },
  {
    code: "WEEKEND10",
    title: "Weekend Express Deal",
    subtitle: "Free Express priority dispatch Sat–Sun",
    discount: "Save ₦2,000",
  },
  {
    code: "LOYALTY5K",
    title: "Skilled4U Cashback Credit",
    subtitle: "Auto-applied to orders above ₦15,000",
    discount: "₦5,000 credit",
  },
];

export function PromoOffersModal({ visible, onClose }: PromoOffersModalProps) {
  const { showIsland } = useDynamicIsland();
  const [appliedCode, setAppliedCode] = useState<string>("FIRSTFIX20");
  const [customCode, setCustomCode] = useState("");

  const activeCode = customCode.trim().toUpperCase() || appliedCode;

  return (
    <SpringBottomSheet
      visible={visible}
      onClose={onClose}
      title="Offers & Rewards"
      subtitle="Apply exclusive savings at checkout"
      maxHeight="82%"
      footer={
        <GlossyButton
          title={`Apply ${activeCode}`}
          variant="blue"
          size="md"
          rightIcon="sparkles"
          onPress={() => {
            onClose();
            showIsland({
              title: `${activeCode} Applied!`,
              subtitle: "Discount active on your next booking",
              tone: "reward",
            });
          }}
        />
      }
    >
      <GlossyInput
        label="Have a Referral or Promo Code?"
        optionalTag="(Optional)"
        leftIcon="pricetag-outline"
        value={customCode}
        onChangeText={setCustomCode}
        autoCapitalize="characters"
        placeholder="Enter code (e.g. SKILLED25)"
      />

      <View style={styles.list}>
        {PROMOS.map((promo) => {
          const active = !customCode.trim() && appliedCode === promo.code;
          return (
            <Pressable
              key={promo.code}
              onPress={() => {
                triggerSelectionHaptic();
                playMotionSound("pop");
                setCustomCode("");
                setAppliedCode(promo.code);
              }}
              style={[styles.card, active && styles.cardActive]}
            >
              {active ? (
                <LinearGradient
                  colors={[...gradients.glossyBlue]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
              ) : null}

              <View style={styles.topRow}>
                <View
                  style={[
                    styles.codeBadge,
                    active && { backgroundColor: "rgba(255,255,255,0.22)" },
                  ]}
                >
                  <Text
                    style={[styles.codeText, active && { color: "#FFFFFF" }]}
                  >
                    {promo.code}
                  </Text>
                </View>

                <View style={styles.discountRow}>
                  <Text
                    style={[
                      styles.discountText,
                      active && { color: "#FFFFFF" },
                    ]}
                  >
                    {promo.discount}
                  </Text>
                  {active ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={17}
                      color="#FFFFFF"
                      style={{ marginLeft: 5 }}
                    />
                  ) : null}
                </View>
              </View>

              <Text style={[styles.title, active && { color: "#FFFFFF" }]}>
                {promo.title}
              </Text>
              <Text
                style={[
                  styles.sub,
                  active && { color: "rgba(255,255,255,0.88)" },
                ]}
              >
                {promo.subtitle}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SpringBottomSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 11,
  },
  card: {
    borderRadius: 24,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    backgroundColor: "#FFFFFF",
    padding: 16,
    overflow: "hidden",
    ...shadows.card,
  },
  cardActive: {
    borderColor: "rgba(255,255,255,0.42)",
    ...shadows.blueGlow,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  codeBadge: {
    backgroundColor: colors.brand.iceTint,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },
  codeText: {
    fontFamily: "Poppins-Bold",
    fontSize: 11.5,
    color: colors.brand.royal,
  },
  discountRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  discountText: {
    fontFamily: "Poppins-Bold",
    fontSize: 12.5,
    color: colors.brand.royal,
  },
  title: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
  },
  sub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
    marginTop: 1,
  },
});
