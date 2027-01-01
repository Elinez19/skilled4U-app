import {
  CelebrationBurst,
  GlossyBackdrop,
  GlossyButton,
  GlossyCard,
} from "@/components/motion";
import { colors, shadows } from "@/constants/theme";
import {
  isArtisanSessionVerified,
  useAuthSession,
  useLogoutMutation,
} from "@/hooks/useAuth";
import { useDynamicIsland } from "@/motion/DynamicIslandContext";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

const FIELD_LABEL_MAP: Record<string, string> = {
  nin: "11-Digit NIN",
  id_document: "Government ID Photo",
  selfie: "Live KYC Selfie",
  bank_account: "Settlement Bank / NUBAN",
  guarantor: "Emergency Contact / Guarantor",
  trade_certificate: "Trade Certificate / License",
  proof_of_address: "Proof of Address",
  profile_details: "Profile Name / Trade / Bio",
};

export default function ArtisanApprovalHubScreen() {
  const router = useRouter();
  const { showIsland } = useDynamicIsland();
  const { data: session, isLoading, isFetching, refetch } = useAuthSession();
  const logoutMutation = useLogoutMutation();
  const [refreshing, setRefreshing] = useState(false);
  const [celebrateTick, setCelebrateTick] = useState(0);

  const checklist = session?.onboardingChecklist;
  const artisan = session?.artisanProfile;
  const user = session?.user;

  const kycStatus =
    checklist?.kycStatus || artisan?.kycStatus || "not_submitted";
  const isVerified = isArtisanSessionVerified(session);

  // Automatically re-check verification status whenever the artisan brings the app back to foreground
  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void refetch();
      }
    });
    return () => sub.remove();
  }, [refetch]);

  // Trigger celebratory feedback the instant status flips to verified
  useEffect(() => {
    if (isVerified) {
      setCelebrateTick((prev) => prev + 1);
      showIsland({
        title: "You're Approved!",
        subtitle: "Your Artisan Pro dashboard & live dispatch are now unlocked.",
        tone: "success",
      });
    }
  }, [isVerified, showIsland]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const result = await refetch();
      if (isArtisanSessionVerified(result.data)) {
        Toast.show({
          type: "success",
          text1: "Application Approved!",
          text2: "Welcome to Skilled4U Pros — you can now go online.",
        });
      }
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const handleSignOut = async () => {
    await logoutMutation.mutateAsync();
    router.replace("/(auth)/sign-in?role=artisan");
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <GlossyBackdrop variant="app" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.brand.royal} />
          <Text style={styles.loadingText}>Checking verification status...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isPendingReview =
    kycStatus === "pending_review" ||
    kycStatus === "under_review" ||
    kycStatus === "pending";
  const isActionRequired =
    kycStatus === "resubmission_required" ||
    kycStatus === "rejected" ||
    kycStatus === "reverification_required";
  const isPermanentlyRejected = kycStatus === "permanently_rejected";
  const isIncomplete =
    kycStatus === "not_submitted" || kycStatus === "draft";

  const rejectedFields = checklist?.kycRejectedFields?.length
    ? checklist.kycRejectedFields
    : artisan?.kycRejectedFields || [];
  const rejectionReason =
    checklist?.kycRejectionReason || artisan?.kycRejectionReason;

  const statusConfig = isVerified
    ? {
        bg: "#ECFDF5",
        border: "#6EE7B7",
        badgeBg: "#D1FAE5",
        badgeText: "#065F46",
        icon: "shield-checkmark" as const,
        iconColor: "#059669",
        badgeLabel: "APPROVED & VERIFIED",
        title: "You're Ready to Go Online!",
        body: "Your identity, 11-digit NIN, guarantor contact, and NUBAN payout account are verified. Tap below to open your Artisan Pro Dashboard.",
      }
    : isActionRequired
      ? {
          bg: "#FFFBEB",
          border: "#FCD34D",
          badgeBg: "#FEF3C7",
          badgeText: "#92400E",
          icon: "alert-circle" as const,
          iconColor: "#D97706",
          badgeLabel:
            kycStatus === "reverification_required"
              ? "RE-VERIFICATION REQUIRED"
              : "ACTION NEEDED",
          title:
            kycStatus === "reverification_required"
              ? "Quick Re-Verification Needed"
              : "Update Your Application to Continue",
          body:
            rejectionReason ||
            "Our Trust & Safety team flagged a few items on your application. Fix the items below and re-submit for fast review.",
        }
      : isPermanentlyRejected
        ? {
            bg: "#FEF2F2",
            border: "#FECACA",
            badgeBg: "#FEE2E2",
            badgeText: "#991B1B",
            icon: "close-circle" as const,
            iconColor: "#DC2626",
            badgeLabel: "APPLICATION DECLINED",
            title: "Application Could Not Be Approved",
            body:
              rejectionReason ||
              "After review, we were unable to activate your artisan partner account. Contact Trust & Safety if you believe this was an error.",
          }
        : isPendingReview
          ? {
              bg: "#EFF6FF",
              border: "#93C5FD",
              badgeBg: "#DBEAFE",
              badgeText: "#1E40AF",
              icon: "time" as const,
              iconColor: colors.brand.royal,
              badgeLabel:
                kycStatus === "under_review"
                  ? "MODERATOR REVIEWING NOW"
                  : "UNDER ADMIN REVIEW",
              title: "Application Submitted!",
              body: "Our Trust & Safety team is verifying your NIN, live selfie, government ID, guarantor, and bank details. Reviews typically complete within 24 hours. Pull down anytime to refresh.",
            }
          : {
              bg: "#F8FAFC",
              border: "#CBD5E1",
              badgeBg: "#E2E8F0",
              badgeText: "#334155",
              icon: "document-text" as const,
              iconColor: colors.brand.royal,
              badgeLabel: "APPLICATION INCOMPLETE",
              title: "Finish Your Partner Application",
              body: "Complete your trade details and KYC verification so our admin team can approve your account for live dispatch and 90% direct payouts.",
            };

  const steps = [
    {
      label: "Account & Verified Email",
      done: Boolean(checklist?.emailVerified ?? user?.emailVerified),
      hint: user?.email || "Verified",
    },
    {
      label: "Trade Profile, Rate & Coverage Area",
      done: Boolean(
        checklist?.tradeProfileCompleted ??
          (artisan?.trade && artisan?.address)
      ),
      hint: artisan?.trade
        ? `${artisan.trade} · ${artisan.city}`
        : "Select your craft & location",
    },
    {
      label: "11-Digit NIN, Live Selfie & Gov ID",
      done: Boolean(checklist?.kycDocumentsUploaded && checklist?.kycSubmitted),
      hint: artisan?.ninMasked
        ? `NIN ${artisan.ninMasked} attached`
        : "Encrypted identity verification",
    },
    {
      label: "Emergency Guarantor, NUBAN Bank & Terms",
      done: Boolean(
        checklist?.bankDetailsCompleted &&
          checklist?.guarantorCompleted &&
          checklist?.termsAccepted
      ),
      hint: artisan?.bankName
        ? `${artisan.bankName} · ${artisan.bankAccountNumber || ""}`
        : "Required for 90% direct payouts",
    },
    {
      label: "Skilled4U Admin Approval",
      done: isVerified,
      hint: isVerified
        ? "Approved — Dispatch unlocked"
        : isPendingReview
          ? "In Trust & Safety review queue"
          : isActionRequired
            ? "Waiting for your updated documents"
            : "Unlocks after KYC submission",
    },
  ];

  const attemptCount = checklist?.kycSubmissionCount ?? artisan?.kycSubmissionCount ?? 0;
  const maxAttempts = checklist?.maxKycAttempts ?? 3;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <Stack.Screen options={{ headerShown: false }} />
      <GlossyBackdrop variant="app" />
      <CelebrationBurst triggerKey={celebrateTick} />

      {/* Top Header */}
      <View className="flex-row items-center justify-between px-5 pt-2 pb-3">
        <View className="flex-1 min-w-0 mr-2">
          <Text style={styles.headerTitle} numberOfLines={1}>
            Partner Verification
          </Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {user?.name ? `Hi, ${user.name}` : "Skilled4U Artisan Pro"}
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          {isFetching ? (
            <ActivityIndicator size="small" color={colors.brand.royal} />
          ) : (
            <Pressable onPress={handleRefresh} style={styles.iconBtn}>
              <Ionicons name="refresh" size={18} color={colors.brand.royal} />
            </Pressable>
          )}
          <Pressable onPress={handleSignOut} style={styles.iconBtn}>
            <Ionicons name="log-out-outline" size={18} color="#DC2626" />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.brand.royal}
            colors={[colors.brand.royal]}
          />
        }
      >
        {/* Hero Status Card */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: statusConfig.bg,
              borderColor: statusConfig.border,
            },
          ]}
        >
          <View className="flex-row items-center justify-between gap-2 mb-3">
            <View
              style={[
                styles.statusPill,
                { backgroundColor: statusConfig.badgeBg },
              ]}
            >
              <Ionicons
                name={statusConfig.icon}
                size={14}
                color={statusConfig.iconColor}
              />
              <Text
                style={[
                  styles.statusPillText,
                  { color: statusConfig.badgeText },
                ]}
                numberOfLines={1}
              >
                {statusConfig.badgeLabel}
              </Text>
            </View>
            {attemptCount > 0 ? (
              <Text style={styles.attemptText} numberOfLines={1}>
                Attempt {attemptCount}/{maxAttempts}
              </Text>
            ) : null}
          </View>

          <Text style={styles.heroTitle}>{statusConfig.title}</Text>
          <Text style={styles.heroBody}>{statusConfig.body}</Text>

          {/* Itemized Rejected Fields */}
          {isActionRequired && rejectedFields.length > 0 ? (
            <View style={styles.flaggedBox}>
              <Text style={styles.flaggedHeader}>Items Flagged by Moderator:</Text>
              {rejectedFields.map((fieldKey) => (
                <View key={fieldKey} className="flex-row items-center mt-1.5">
                  <Ionicons
                    name="warning-outline"
                    size={14}
                    color="#B45309"
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.flaggedItem}>
                    {FIELD_LABEL_MAP[fieldKey] || fieldKey}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Primary Action CTA */}
          <View style={{ marginTop: 16 }}>
            {isVerified ? (
              <GlossyButton
                title="Open Artisan Pro Dashboard"
                variant="blue"
                rightIcon="arrow-forward"
                onPress={() => router.replace("/(tabs)?role=artisan" as any)}
              />
            ) : isActionRequired ? (
              <GlossyButton
                title="Fix Flagged Items & Re-Submit"
                variant="blue"
                rightIcon="shield-checkmark-outline"
                onPress={() => router.push("/artisan-kyc" as any)}
              />
            ) : isIncomplete ? (
              <GlossyButton
                title={
                  checklist?.tradeProfileCompleted && checklist?.hasRealPhone
                    ? "Submit KYC & Bank Details"
                    : "Continue Partner Setup"
                }
                variant="blue"
                rightIcon="chevron-forward"
                onPress={() =>
                  router.push(
                    (checklist?.tradeProfileCompleted && checklist?.hasRealPhone
                      ? "/artisan-kyc"
                      : "/(auth)/profile-setup?role=artisan") as any
                  )
                }
              />
            ) : isPermanentlyRejected ? (
              <GlossyButton
                title="Contact Trust & Safety Support"
                variant="whiteBlue"
                rightIcon="mail-outline"
                onPress={() =>
                  Linking.openURL("mailto:support@skilled4u.ng?subject=Artisan%20Application%20Appeal")
                }
              />
            ) : (
              <GlossyButton
                title="Check Approval Status"
                variant="whiteBlue"
                rightIcon="refresh"
                loading={refreshing || isFetching}
                onPress={handleRefresh}
              />
            )}
          </View>
        </View>

        {/* 5-Step Verification Roadmap */}
        <GlossyCard
          variant="white"
          borderRadius={24}
          style={{ marginBottom: 14 }}
          contentStyle={{ padding: 18 }}
        >
          <Text style={styles.sectionTitle}>Partner Onboarding Checklist</Text>
          <Text style={styles.sectionSub}>
            Like Uber Driver, every step is verified before live dispatch unlocks.
          </Text>

          <View style={{ marginTop: 12 }}>
            {steps.map((step, index) => (
              <View
                key={step.label}
                style={[
                  styles.stepRow,
                  index === steps.length - 1 ? { borderBottomWidth: 0, paddingBottom: 0 } : null,
                ]}
              >
                <View
                  style={[
                    styles.stepCircle,
                    step.done ? styles.stepCircleDone : styles.stepCirclePending,
                  ]}
                >
                  <Ionicons
                    name={step.done ? "checkmark" : "ellipse-outline"}
                    size={14}
                    color={step.done ? "#FFFFFF" : colors.brand.slate}
                  />
                </View>
                <View className="flex-1 ml-3">
                  <Text style={styles.stepLabel}>{step.label}</Text>
                  <Text style={styles.stepHint}>{step.hint}</Text>
                </View>
              </View>
            ))}
          </View>
        </GlossyCard>

        {/* Locked Features Info Card (What Unlocks Upon Approval) */}
        {!isVerified ? (
          <GlossyCard
            variant="white"
            borderRadius={24}
            style={{ marginBottom: 14 }}
            contentStyle={{ padding: 18 }}
          >
            <Text style={styles.sectionTitle}>Locked Until Admin Approval</Text>
            <View className="mt-2.5 gap-2.5">
              {[
                {
                  icon: "radio-button-on-outline" as const,
                  text: "Going Online & appearing in nearby customer searches",
                },
                {
                  icon: "briefcase-outline" as const,
                  text: "Receiving instant job dispatches & accepting bookings",
                },
                {
                  icon: "wallet-outline" as const,
                  text: "90% job earnings & direct NUBAN bank withdrawals",
                },
              ].map((item) => (
                <View key={item.text} className="flex-row items-center">
                  <View style={styles.lockIconBox}>
                    <Ionicons
                      name={item.icon}
                      size={16}
                      color={colors.brand.slate}
                    />
                  </View>
                  <Text style={styles.lockText}>{item.text}</Text>
                </View>
              ))}
            </View>
          </GlossyCard>
        ) : null}

        {/* Safe Actions Allowed While Waiting */}
        <GlossyCard
          variant="white"
          borderRadius={24}
          contentStyle={{ padding: 14 }}
        >
          <Text style={[styles.sectionTitle, { marginLeft: 4, marginBottom: 8 }]}>
            While You Wait
          </Text>
          {!isPermanentlyRejected ? (
            <Pressable
              onPress={() => router.push("/(auth)/profile-setup?role=artisan" as any)}
              style={styles.actionRow}
            >
              <Ionicons name="create-outline" size={18} color={colors.brand.royal} />
              <Text style={styles.actionRowText}>
                Edit Trade Profile, Bio &amp; Portfolio
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.brand.slate} />
            </Pressable>
          ) : null}
          {!isPermanentlyRejected && !isVerified ? (
            <Pressable
              onPress={() => router.push("/artisan-kyc" as any)}
              style={styles.actionRow}
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color={colors.brand.royal}
              />
              <Text style={styles.actionRowText}>
                View / Update KYC &amp; Bank Details
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.brand.slate} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={() =>
              Linking.openURL("mailto:support@skilled4u.ng?subject=Artisan%20Verification%20Help")
            }
            style={[styles.actionRow, { borderBottomWidth: 0 }]}
          >
            <Ionicons name="help-circle-outline" size={18} color={colors.brand.royal} />
            <Text style={styles.actionRowText}>
              Contact Skilled4U Trust &amp; Safety
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.brand.slate} />
          </Pressable>
        </GlossyCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  loadingText: {
    marginTop: 12,
    fontFamily: "Poppins-Medium",
    fontSize: 13.5,
    color: colors.brand.slate,
  },
  headerTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 21,
    color: colors.brand.ink,
    lineHeight: 26,
  },
  headerSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 40,
  },
  heroCard: {
    borderRadius: 24,
    borderWidth: 1.5,
    padding: 18,
    marginBottom: 14,
    ...shadows.card,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 5,
  },
  statusPillText: {
    flexShrink: 1,
    fontFamily: "Poppins-Bold",
    fontSize: 10.5,
    letterSpacing: 0.4,
  },
  attemptText: {
    flexShrink: 0,
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  heroTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 19,
    lineHeight: 25,
    color: colors.brand.ink,
    marginBottom: 4,
  },
  heroBody: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    lineHeight: 19.5,
    color: colors.brand.slate,
  },
  flaggedBox: {
    marginTop: 12,
    backgroundColor: "rgba(255,255,255,0.85)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#FDE68A",
    padding: 12,
  },
  flaggedHeader: {
    fontFamily: "Poppins-Bold",
    fontSize: 12,
    color: "#92400E",
  },
  flaggedItem: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: "#78350F",
  },
  sectionTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
  },
  sectionSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
    marginTop: 2,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#EBF3FF",
  },
  stepCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  stepCircleDone: {
    backgroundColor: "#059669",
  },
  stepCirclePending: {
    backgroundColor: "#EBF3FF",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorderStrong,
  },
  stepLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  stepHint: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
    marginTop: 1,
  },
  lockIconBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  lockText: {
    flex: 1,
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    color: colors.brand.slate,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#EBF3FF",
    gap: 10,
  },
  actionRowText: {
    flex: 1,
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
  },
});
