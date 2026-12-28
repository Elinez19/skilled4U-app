import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { colors, gradients, shadows } from "../../../constants/theme";
import { useMarketplace } from "../../../context/MarketplaceContext";
import { ARTISANS } from "../../../data/artisans";
import { useDynamicIsland } from "../../../motion/DynamicIslandContext";
import { triggerSelectionHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { MOTION_CURVES } from "../../../motion/tokens";
import { GlossyButton } from "../../motion/GlossyButton";
import { SlideToConfirm } from "../../motion/SlideToConfirm";
import { SpringBottomSheet } from "../../motion/SpringBottomSheet";

interface InstantDispatchModalProps {
  visible: boolean;
  onClose: () => void;
}

const DISPATCH_SERVICES = [
  { id: "plumbing", label: "Plumbing", icon: "water" as const, artisan: ARTISANS[0], price: "₦15,000" },
  { id: "electrical", label: "Electrical", icon: "flash" as const, artisan: ARTISANS[1], price: "₦12,000" },
  { id: "carpentry", label: "Carpentry", icon: "hammer" as const, artisan: ARTISANS[2], price: "₦20,000" },
  { id: "ac", label: "AC Repair", icon: "snow" as const, artisan: ARTISANS[3], price: "₦14,000" },
];

export function InstantDispatchModal({
  visible,
  onClose,
}: InstantDispatchModalProps) {
  const { showIsland } = useDynamicIsland();
  const { role, createBooking, savedAddress } = useMarketplace();
  const reducedMotion = useReducedMotion();

  const [selectedServiceId, setSelectedServiceId] = useState("plumbing");
  const [tier, setTier] = useState<"standard" | "express">("express");
  const [stage, setStage] = useState<"configure" | "matching" | "matched">(
    "configure"
  );

  const radarPulse = useSharedValue(0);

  useEffect(() => {
    if (!visible) {
      setStage("configure");
      return;
    }
    if (stage === "matching" && !reducedMotion) {
      radarPulse.set(
        withRepeat(
          withSequence(
            withTiming(1, { duration: 900, easing: MOTION_CURVES.easeOut }),
            withTiming(0, { duration: 10 })
          ),
          -1,
          false
        )
      );
    }
  }, [radarPulse, reducedMotion, stage, visible]);

  const pulseRingStyle = useAnimatedStyle(() => {
    const p = radarPulse.get();
    return {
      opacity: 0.75 * (1 - p),
      transform: [{ scale: 0.9 + p * 0.9 }],
    };
  });

  const activeService =
    DISPATCH_SERVICES.find((s) => s.id === selectedServiceId) ??
    DISPATCH_SERVICES[0];

  if (role === "artisan") {
    return null;
  }

  const handleStartMatching = () => {
    setStage("matching");
    playMotionSound("whoosh");
    showIsland({
      title: "Scanning Nearby Pros...",
      subtitle: `Finding verified ${activeService.label.toLowerCase()} pros`,
      tone: "loading",
    });

    setTimeout(() => {
      setStage("matched");
      showIsland({
        title: `${activeService.artisan.name} Matched!`,
        subtitle: `${tier === "express" ? "10 min Express ETA" : "25 min Standard ETA"}`,
        avatar: activeService.artisan.avatarSource,
        tone: "success",
      });
    }, 1350);
  };

  const handleConfirmDispatch = () => {
    const basePrice =
      parseInt(activeService.price.replace(/[^0-9]/g, ""), 10) || 15000;
    const total = tier === "express" ? basePrice + 2000 : basePrice;
    createBooking({
      artisanId: activeService.artisan.id,
      service: `${activeService.label} Dispatch`,
      artisanName: activeService.artisan.name,
      artisanTrade: activeService.artisan.trade,
      dateTime:
        tier === "express" ? "Today • Express (10m)" : "Today • Standard (25m)",
      priceNumeric: total,
      address: savedAddress,
      paymentMethod: "wallet",
    });
    onClose();
    showIsland({
      title: "Pro En Route!",
      subtitle: `${activeService.artisan.name} is heading to your address`,
      avatar: activeService.artisan.avatarSource,
      tone: "reward",
    });
    router.push(`/booking-tracking/${activeService.artisan.id}` as any);
  };

  return (
    <SpringBottomSheet
      visible={visible}
      onClose={onClose}
      title="Instant Pro Dispatch"
      subtitle="Uber-fast vetted artisan matching"
      maxHeight="84%"
    >
      {stage === "configure" ? (
        <View>
          <Text style={styles.sectionLabel}>Select Service</Text>
          <View style={styles.grid}>
            {DISPATCH_SERVICES.map((svc) => {
              const active = svc.id === selectedServiceId;
              return (
                <Pressable
                  key={svc.id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    playMotionSound("tick");
                    setSelectedServiceId(svc.id);
                  }}
                  style={[styles.serviceTile, active && styles.serviceTileActive]}
                >
                  <LinearGradient
                    colors={
                      active
                        ? [...gradients.glossyBlue]
                        : ["#EDF5FF", "#DCEBFF"]
                    }
                    style={styles.serviceIconCircle}
                  >
                    <Ionicons
                      name={svc.icon}
                      size={20}
                      color={active ? "#FFFFFF" : colors.brand.royal}
                    />
                  </LinearGradient>
                  <Text style={styles.serviceTitle}>{svc.label}</Text>
                  <Text style={styles.servicePrice}>{svc.price}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>Arrival Speed</Text>
          <View className="flex-row gap-2.5 mb-5">
            {(
              [
                { id: "express", title: "Express • 10m", sub: "+₦2,000 priority" },
                { id: "standard", title: "Standard • 25m", sub: "No extra fee" },
              ] as const
            ).map((opt) => {
              const active = tier === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    playMotionSound("tick");
                    setTier(opt.id);
                  }}
                  style={[styles.tierCard, active && styles.tierCardActive]}
                >
                  <Text style={styles.tierTitle}>{opt.title}</Text>
                  <Text style={styles.tierSub}>{opt.sub}</Text>
                </Pressable>
              );
            })}
          </View>

          <GlossyButton
            title="Find Nearest Pro Now"
            variant="blue"
            rightIcon="flash"
            onPress={handleStartMatching}
            style={{ marginBottom: 10 }}
          />

          <GlossyButton
            title="Open Full Live Radar Map"
            variant="whiteBlue"
            size="md"
            leftIcon="map-outline"
            onPress={() => {
              onClose();
              router.push("/explore" as any);
            }}
          />
        </View>
      ) : stage === "matching" ? (
        <View style={styles.matchingStage}>
          <View style={styles.radarCenter}>
            <Animated.View style={[styles.radarRing, pulseRingStyle]} />
            <LinearGradient
              colors={[...gradients.glossyBlue]}
              style={styles.radarCore}
            >
              <Ionicons name={activeService.icon} size={32} color="#FFFFFF" />
            </LinearGradient>
          </View>
          <Text style={styles.matchingTitle}>Matching verified pro...</Text>
          <Text style={styles.matchingSub}>
            Checking live GPS availability within 3 km
          </Text>
        </View>
      ) : (
        <View>
          <View style={styles.matchedCard}>
            <Image
              source={activeService.artisan.avatarSource}
              style={styles.matchedAvatar}
              resizeMode="cover"
            />
            <View className="flex-1 ml-3.5">
              <View className="flex-row items-center">
                <Text style={styles.matchedName}>
                  {activeService.artisan.name}
                </Text>
                <Ionicons
                  name="checkmark-circle"
                  size={16}
                  color={colors.brand.royal}
                  style={{ marginLeft: 5 }}
                />
              </View>
              <Text style={styles.matchedMeta}>
                {activeService.artisan.trade} • ★ {activeService.artisan.rating} (
                {activeService.artisan.reviews})
              </Text>
              <Text style={styles.matchedEta}>
                {tier === "express" ? "Arrives in 10 mins" : "Arrives in 25 mins"} •{" "}
                {activeService.price}
              </Text>
            </View>
          </View>

          <SlideToConfirm
            label="Slide to dispatch pro"
            variant="blue"
            icon="navigate"
            onConfirm={handleConfirmDispatch}
            style={{ marginTop: 14, marginBottom: 10 }}
          />

          <GlossyButton
            title="Choose Another Trade"
            variant="whiteBlue"
            size="sm"
            onPress={() => setStage("configure")}
          />
        </View>
      )}
    </SpringBottomSheet>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
    marginBottom: 10,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
    marginBottom: 18,
  },
  serviceTile: {
    width: "48.2%",
    backgroundColor: "#F6FAFF",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 13,
    alignItems: "flex-start",
  },
  serviceTileActive: {
    backgroundColor: "#FFFFFF",
    borderColor: colors.brand.royal,
    ...shadows.card,
  },
  serviceIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  serviceTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.ink,
  },
  servicePrice: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: colors.brand.royal,
  },
  tierCard: {
    flex: 1,
    backgroundColor: "#F6FAFF",
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 12,
  },
  tierCardActive: {
    backgroundColor: "#FFFFFF",
    borderColor: colors.brand.royal,
    ...shadows.card,
  },
  tierTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  tierSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  matchingStage: {
    alignItems: "center",
    paddingVertical: 32,
  },
  radarCenter: {
    width: 128,
    height: 128,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  radarRing: {
    position: "absolute",
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 3,
    borderColor: colors.brand.royal,
    backgroundColor: "rgba(22, 100, 246, 0.14)",
  },
  radarCore: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.blueGlow,
  },
  matchingTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 19,
    color: colors.brand.ink,
    marginBottom: 4,
  },
  matchingSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.slate,
  },
  matchedCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F6FAFF",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 14,
  },
  matchedAvatar: {
    width: 62,
    height: 62,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  matchedName: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: colors.brand.ink,
  },
  matchedMeta: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
  },
  matchedEta: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.royal,
    marginTop: 2,
  },
});
