import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect } from "react";
import { Image, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInUp, ZoomIn } from "react-native-reanimated";
import { colors, gradients, shadows } from "../../../constants/theme";
import { useMarketplace } from "../../../context/MarketplaceContext";
import { triggerMediumHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { GlossyButton } from "../../motion/GlossyButton";

// High-priority pure blue & white glossy live alert modal (Arrival / New Job Match).
export function LiveAlertModal() {
  const { liveAlert, dismissLiveAlert } = useMarketplace();

  useEffect(() => {
    if (liveAlert) {
      triggerMediumHaptic();
      playMotionSound("confirm");
    }
  }, [liveAlert]);

  if (!liveAlert) return null;

  return (
    <Modal
      visible={!!liveAlert}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={dismissLiveAlert}
    >
      <View style={styles.backdrop}>
        {Platform.OS !== "web" ? (
          <BlurView intensity={26} tint="light" style={StyleSheet.absoluteFill} />
        ) : null}
        <Pressable style={styles.scrim} onPress={dismissLiveAlert} />

        <Animated.View entering={ZoomIn.duration(220)} style={styles.card}>
          <LinearGradient
            colors={[...gradients.glossyBlue]}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={styles.topBanner}
          >
            <View style={styles.topRow}>
              <View style={styles.eyebrowPill}>
                <View style={styles.liveDot} />
                <Text style={styles.eyebrowText}>{liveAlert.eyebrow}</Text>
              </View>

              <Pressable onPress={dismissLiveAlert} style={styles.closeCircle}>
                <Ionicons name="close" size={16} color="#FFFFFF" />
              </Pressable>
            </View>

            <View className="flex-row items-center mt-3">
              {liveAlert.avatar ? (
                <Image
                  source={liveAlert.avatar}
                  style={styles.avatar}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.iconOrb}>
                  <Ionicons name="notifications" size={24} color="#FFFFFF" />
                </View>
              )}
              <View className="flex-1 ml-3">
                <Text style={styles.title}>{liveAlert.title}</Text>
                {liveAlert.badgeText ? (
                  <Text style={styles.badge}>{liveAlert.badgeText}</Text>
                ) : null}
              </View>
            </View>
          </LinearGradient>

          <Animated.View entering={FadeInUp.delay(60)} style={styles.body}>
            <Text style={styles.message}>{liveAlert.message}</Text>

            {liveAlert.securityPin ? (
              <View style={styles.pinCard}>
                <Text style={styles.pinLabel}>Handshake PIN</Text>
                <Text style={styles.pinValue}>{liveAlert.securityPin}</Text>
              </View>
            ) : null}

            <GlossyButton
              title={liveAlert.primaryLabel}
              variant="blue"
              size="md"
              rightIcon="arrow-forward"
              onPress={() => {
                const targetRoute = liveAlert.primaryRoute;
                dismissLiveAlert();
                router.push(targetRoute as any);
              }}
              style={{ marginBottom: 10 }}
            />

            <GlossyButton
              title={liveAlert.secondaryLabel || "Later"}
              variant="whiteBlue"
              size="sm"
              onPress={dismissLiveAlert}
            />
          </Animated.View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 22,
  },
  scrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(10, 37, 88, 0.34)",
  },
  card: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    overflow: "hidden",
    ...shadows.raised,
  },
  topBanner: {
    padding: 18,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  eyebrowPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#FFFFFF",
    marginRight: 6,
  },
  eyebrowText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: "#FFFFFF",
  },
  closeCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2.5,
    borderColor: "#FFFFFF",
  },
  iconOrb: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: "Poppins-Bold",
    fontSize: 17.5,
    color: "#FFFFFF",
  },
  badge: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: "rgba(235,245,255,0.92)",
  },
  body: {
    padding: 18,
  },
  message: {
    fontFamily: "Poppins-Regular",
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.brand.slate,
    marginBottom: 14,
  },
  pinCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.brand.iceTint,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.brand.iceBorderStrong,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  pinLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.ink,
  },
  pinValue: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    letterSpacing: 3,
    color: colors.brand.royal,
  },
});
