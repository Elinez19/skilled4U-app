import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInUp, ZoomIn } from "react-native-reanimated";
import Toast from "react-native-toast-message";
import { colors, gradients, shadows } from "../../../constants/theme";
import { useMarketplace } from "../../../context/MarketplaceContext";
import { isArtisanSessionVerified, useAuthSession } from "../../../hooks/useAuth";
import { useDynamicIsland } from "../../../motion/DynamicIslandContext";
import { triggerLightHaptic, triggerMediumHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { GlossyButton } from "../../motion/GlossyButton";

// Notification modal shown to artisans who have submitted their application
// before Admin approval — explains that browsing & applying for jobs is locked.
export function ArtisanPendingApprovalModal() {
  const { showIsland } = useDynamicIsland();
  const { refetch } = useAuthSession();
  const {
    artisanProfile,
    pendingApprovalModalVisible,
    pendingApprovalNotice,
    closePendingApprovalModal,
    refreshMarketplace,
  } = useMarketplace();
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (pendingApprovalModalVisible) {
      triggerMediumHaptic();
      playMotionSound("confirm");
    }
  }, [pendingApprovalModalVisible]);

  if (!pendingApprovalModalVisible) return null;

  const kycStatus = artisanProfile?.kycStatus || "pending_review";
  const isActionRequired =
    kycStatus === "resubmission_required" ||
    kycStatus === "rejected" ||
    kycStatus === "reverification_required";
  const isPermanentlyRejected = kycStatus === "permanently_rejected";
  const rejectionReason = artisanProfile?.kycRejectionReason;

  const eyebrow = isActionRequired
    ? "ACTION REQUIRED"
    : isPermanentlyRejected
      ? "APPLICATION DECLINED"
      : kycStatus === "under_review"
        ? "ADMIN REVIEWING NOW"
        : "PENDING ADMIN APPROVAL";

  const title = isActionRequired
    ? "Application Update Needed"
    : isPermanentlyRejected
      ? "Application Not Approved"
      : "Admin Approval Pending";

  const subtitle = isActionRequired
    ? "Fix flagged verification items to unlock jobs"
    : isPermanentlyRejected
      ? "Contact Trust & Safety for assistance"
      : "Your artisan application is under review";

  const bodyText = isActionRequired
    ? rejectionReason ||
      "Our Trust & Safety team flagged a few items on your application. Update your documents and re-submit to unlock job browsing and applications."
    : isPermanentlyRejected
      ? rejectionReason ||
        "We could not approve your artisan partner application. Please reach out to Skilled4U Support if you believe this was an error."
      : "Thank you for submitting your application! The Skilled4U admin team is yet to approve your account. You can explore your profile and settings, but browsing jobs, applying for jobs, and going online remain locked until approval.";

  const headerIcon: keyof typeof Ionicons.glyphMap = isActionRequired
    ? "alert-circle"
    : isPermanentlyRejected
      ? "close-circle"
      : "time";

  const handleCheckStatus = async () => {
    if (checking) return;
    setChecking(true);
    try {
      const [authRes] = await Promise.all([refetch(), refreshMarketplace()]);
      if (isArtisanSessionVerified(authRes.data)) {
        closePendingApprovalModal();
        Toast.show({
          type: "success",
          text1: "Application Approved!",
          text2: "You can now browse jobs, go online, and apply.",
        });
        showIsland({
          title: "You're Approved!",
          subtitle: "Job browsing & live dispatch are now unlocked.",
          tone: "success",
        });
      } else {
        Toast.show({
          type: "info",
          text1: "Still Pending Admin Approval",
          text2: "Our admin team is yet to approve your application.",
        });
        showIsland({
          title: "Still Under Review",
          subtitle: "We'll notify you as soon as an admin approves your account.",
          tone: "info",
        });
      }
    } finally {
      setChecking(false);
    }
  };

  const handleDismiss = () => {
    triggerLightHaptic();
    playMotionSound("tap");
    closePendingApprovalModal();
  };

  return (
    <Modal
      visible={pendingApprovalModalVisible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleDismiss}
    >
      <View style={styles.backdrop}>
        {Platform.OS !== "web" ? (
          <BlurView intensity={26} tint="light" style={StyleSheet.absoluteFill} />
        ) : null}
        <Pressable style={styles.scrim} onPress={handleDismiss} />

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
                <Text style={styles.eyebrowText} numberOfLines={1}>
                  {eyebrow}
                </Text>
              </View>

              <Pressable
                onPress={handleDismiss}
                accessibilityRole="button"
                accessibilityLabel="Close approval notice"
                style={styles.closeCircle}
              >
                <Ionicons name="close" size={16} color="#FFFFFF" />
              </Pressable>
            </View>

            <View style={styles.bannerHeaderRow}>
              <View style={styles.iconOrb}>
                <Ionicons name={headerIcon} size={26} color="#FFFFFF" />
              </View>
              <View style={styles.bannerTextCol}>
                <Text style={styles.title} numberOfLines={2}>
                  {title}
                </Text>
                <Text style={styles.subtitle} numberOfLines={2}>
                  {subtitle}
                </Text>
              </View>
            </View>
          </LinearGradient>

          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            <Animated.View entering={FadeInUp.delay(60)}>
              {pendingApprovalNotice ? (
                <View style={styles.contextCallout}>
                  <Ionicons
                    name="lock-closed"
                    size={15}
                    color={colors.brand.royal}
                    style={{ marginRight: 8, marginTop: 1 }}
                  />
                  <Text style={styles.contextCalloutText}>
                    {pendingApprovalNotice}
                  </Text>
                </View>
              ) : null}

              <Text style={styles.message}>{bodyText}</Text>

              <View style={styles.lockListBox}>
                <Text style={styles.lockListHeader}>Locked Until Approved</Text>
                {[
                  "Browsing available client job leads & Live Job Radar",
                  "Applying for jobs or submitting custom quotes",
                  "Going online for live dispatch bookings",
                ].map((item) => (
                  <View key={item} style={styles.lockListRow}>
                    <Ionicons
                      name="lock-closed-outline"
                      size={14}
                      color={colors.brand.royal}
                      style={{ marginRight: 8, marginTop: 2 }}
                    />
                    <Text style={styles.lockListText}>{item}</Text>
                  </View>
                ))}
              </View>

              {isActionRequired ? (
                <GlossyButton
                  title="Update KYC Application"
                  variant="blue"
                  size="md"
                  rightIcon="arrow-forward"
                  onPress={() => {
                    closePendingApprovalModal();
                    router.push("/artisan-kyc" as any);
                  }}
                  style={{ marginBottom: 10 }}
                />
              ) : isPermanentlyRejected ? (
                <GlossyButton
                  title="Contact Support"
                  variant="blue"
                  size="md"
                  rightIcon="help-circle-outline"
                  onPress={() => {
                    closePendingApprovalModal();
                    router.push("/(tabs)/support?tab=tickets" as any);
                  }}
                  style={{ marginBottom: 10 }}
                />
              ) : (
                <GlossyButton
                  title="Check Approval Status"
                  variant="blue"
                  size="md"
                  rightIcon="refresh"
                  loading={checking}
                  onPress={handleCheckStatus}
                  style={{ marginBottom: 10 }}
                />
              )}

              <GlossyButton
                title="View Application Checklist"
                variant="whiteBlue"
                size="sm"
                rightIcon="chevron-forward"
                onPress={() => {
                  closePendingApprovalModal();
                  router.push("/artisan-status" as any);
                }}
                style={{ marginBottom: 6 }}
              />

              <Pressable onPress={handleDismiss} style={styles.dismissBtn}>
                <Text style={styles.dismissText}>Got It</Text>
              </Pressable>
            </Animated.View>
          </ScrollView>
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
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  scrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(10, 37, 88, 0.36)",
  },
  card: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "88%",
    backgroundColor: "#FFFFFF",
    borderRadius: 30,
    borderCurve: "continuous",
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
    gap: 10,
  },
  eyebrowPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    flexShrink: 1,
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
    fontSize: 10.5,
    color: "#FFFFFF",
    flexShrink: 1,
  },
  closeCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  bannerHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
  },
  iconOrb: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  bannerTextCol: {
    flex: 1,
    marginLeft: 12,
    minWidth: 0,
  },
  title: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    lineHeight: 23,
    color: "#FFFFFF",
  },
  subtitle: {
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    lineHeight: 17,
    color: "rgba(235,245,255,0.92)",
    marginTop: 2,
  },
  body: {
    padding: 18,
  },
  contextCallout: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: colors.brand.iceTint,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.brand.iceBorderStrong,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  contextCalloutText: {
    flex: 1,
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.brand.ink,
  },
  message: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    lineHeight: 20,
    color: colors.brand.slate,
    marginBottom: 14,
  },
  lockListBox: {
    backgroundColor: "#F6FAFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    padding: 13,
    marginBottom: 16,
    gap: 7,
  },
  lockListHeader: {
    fontFamily: "Poppins-Bold",
    fontSize: 12.5,
    color: colors.brand.ink,
    marginBottom: 2,
  },
  lockListRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  lockListText: {
    flex: 1,
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    lineHeight: 17.5,
    color: colors.brand.slate,
  },
  dismissBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
  },
  dismissText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.slate,
  },
});
