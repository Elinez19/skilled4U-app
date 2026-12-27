import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, gradients, shadows } from "../../../constants/theme";
import { useDynamicIsland } from "../../../motion/DynamicIslandContext";
import { triggerSelectionHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { GlossyButton } from "../../motion/GlossyButton";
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

  return (
    <SpringBottomSheet
      visible={visible}
      onClose={onClose}
      title="Offers & Rewards"
      subtitle="Apply glossy savings at checkout"
      maxHeight="74%"
    >
      <View style={styles.list}>
        {PROMOS.map((promo) => {
          const active = appliedCode === promo.code;
          return (
            <Pressable
              key={promo.code}
              onPress={() => {
                triggerSelectionHaptic();
                playMotionSound("pop");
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

              <View className="flex-row items-center justify-between mb-1.5">
                <View
                  style={[
                    styles.codeBadge,
                    active && { backgroundColor: "rgba(255,255,255,0.22)" },
                  ]}
                >
                  <Text
                    style={[
                      styles.codeText,
                      active && { color: "#FFFFFF" },
                    ]}
                  >
                    {promo.code}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.discountText,
                    active && { color: "#FFFFFF" },
                  ]}
                >
                  {promo.discount}
                </Text>
              </View>

              <Text style={[styles.title, active && { color: "#FFFFFF" }]}>
                {promo.title}
              </Text>
              <Text
                style={[
                  styles.sub,
                  active && { color: "rgba(235,245,255,0.88)" },
                ]}
              >
                {promo.subtitle}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <GlossyButton
        title={`Apply ${appliedCode}`}
        variant="blue"
        size="md"
        rightIcon="sparkles"
        onPress={() => {
          onClose();
          showIsland({
            title: `${appliedCode} Applied!`,
            subtitle: "Discount active on your next booking",
            tone: "reward",
          });
        }}
        style={{ marginTop: 16 }}
      />
    </SpringBottomSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 11,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    backgroundColor: "#F6FAFF",
    padding: 15,
    overflow: "hidden",
  },
  cardActive: {
    borderColor: "rgba(255,255,255,0.45)",
    ...shadows.blueGlow,
  },
  codeBadge: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  codeText: {
    fontFamily: "Poppins-Bold",
    fontSize: 11.5,
    color: colors.brand.royal,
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
  },
});
