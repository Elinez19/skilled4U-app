import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import {
  CelebrationBurst,
  GlossyBackdrop,
  GlossyButton,
  GlossyCard,
  GlossyCheckbox,
  GlossyInput,
  GlossySelectDropdown,
} from "../../components/motion";
import { images } from "../../constants/images";
import { colors, shadows } from "../../constants/theme";
import { useMarketplace } from "../../context/MarketplaceContext";
import { useDynamicIsland } from "../../motion/DynamicIslandContext";
import {
  triggerLightHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";

const COMPLIMENT_CHECKS = [
  { id: "Punctual", label: "Arrived on time", sub: "Matched estimated arrival window" },
  { id: "Neat Work", label: "Clean & neat workmanship", sub: "Left workspace tidy after finishing" },
  { id: "Very Polite", label: "Courteous & professional", sub: "Clear, respectful communication" },
  { id: "Professional Tools", label: "Came with proper tools", sub: "Well-prepared for the job" },
  { id: "Fair Price", label: "Transparent & fair pricing", sub: "No surprise add-ons" },
];

const TIP_OPTIONS = [0, 500, 1000, 2000];

const HIRE_AGAIN_OPTIONS = [
  {
    id: "definitely",
    label: "Definitely — Add to my favorites",
    subtitle: "Prioritize this artisan for future jobs",
    icon: "heart-outline" as const,
  },
  {
    id: "probably",
    label: "Yes, would hire again",
    subtitle: "Satisfied with the overall quality",
    icon: "thumbs-up-outline" as const,
  },
  {
    id: "maybe",
    label: "Maybe for smaller tasks",
    subtitle: "Good experience with minor room to improve",
    icon: "help-circle-outline" as const,
  },
];

export default function RateServiceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { showIsland } = useDynamicIsland();
  const params = useLocalSearchParams<{ bookingId?: string }>();
  const {
    isAuthenticated,
    bookings,
    payments,
    releaseBookingEscrow,
    submitBookingReview,
  } = useMarketplace();

  const targetBooking = useMemo(
    () =>
      bookings.find((b) => b.id === params.bookingId) ??
      bookings.find((b) => b.status === "Completed") ??
      bookings[0],
    [bookings, params.bookingId]
  );

  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([
    "Punctual",
    "Neat Work",
  ]);
  const [hireAgain, setHireAgain] = useState("definitely");
  const [selectedTip, setSelectedTip] = useState(1000);
  const [customTip, setCustomTip] = useState("");
  const [comment, setComment] = useState("");
  const [showPublicly, setShowPublicly] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [celebrateTick, setCelebrateTick] = useState(0);

  const artisanName = targetBooking?.artisanName ?? "Emeka Okafor";
  const artisanTrade = targetBooking?.service ?? "Plumbing Repair";
  const artisanAvatar = targetBooking?.avatar ?? images.artisanEmeka;
  const resolvedTip = customTip.trim()
    ? parseInt(customTip.replace(/[^0-9]/g, ""), 10) || 0
    : selectedTip;

  const toggleTag = (tagId: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
    );
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (isAuthenticated && targetBooking?.isLiveApi) {
        const heldPayment = payments.find(
          (p) =>
            p.bookingId === targetBooking.id &&
            p.escrowStatus === "held" &&
            p.status === "escrowed"
        );
        if (heldPayment) {
          await releaseBookingEscrow(heldPayment.id);
        }

        const tagPrefix =
          selectedTags.length > 0 ? `[${selectedTags.join(", ")}] ` : "";
        const finalComment =
          `${tagPrefix}${comment.trim()}`.trim() || "Great service!";

        await submitBookingReview({
          bookingId: targetBooking.id,
          rating,
          comment: finalComment,
        });
      }

      triggerSuccessHaptic();
      playMotionSound("celebrate");
      setCelebrateTick((t) => t + 1);
      Toast.show({
        type: "success",
        text1: "Review Submitted!",
        text2:
          resolvedTip > 0
            ? `Thank you! ₦${resolvedTip.toLocaleString()} tip & escrow released.`
            : "Thank you for rating your Skilled4U pro.",
      });
      showIsland({
        title: "Review Submitted!",
        subtitle: `Rated ${artisanName} ${rating}★`,
        tone: "reward",
      });

      setTimeout(() => {
        router.back();
      }, 420);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not submit review right now.";
      Toast.show({ type: "error", text1: "Review Notice", text2: msg });
      showIsland({ title: "Review Notice", subtitle: msg, tone: "warning" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const bottomSafePad = Math.max(insets.bottom + 14, 24);

  return (
    <View style={styles.root}>
      <GlossyBackdrop variant="app" />
      <CelebrationBurst triggerKey={celebrateTick} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Top Bar */}
        <View
          style={[
            styles.topBar,
            { paddingTop: Math.max(insets.top + 8, 20) },
          ]}
        >
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              playMotionSound("tap");
              router.back();
            }}
            style={styles.closeBtn}
          >
            <Ionicons name="close" size={20} color={colors.brand.ink} />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.headerEyebrow}>SERVICE COMPLETED</Text>
            <Text style={styles.headerTitle}>Rate & Release Escrow</Text>
          </View>
          <View style={{ width: 42 }} />
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Artisan Hero + 5-Star Rating Card */}
          <Animated.View entering={FadeInDown.duration(280)}>
            <GlossyCard
              variant="white"
              borderRadius={28}
              style={{ marginBottom: 18 }}
              contentStyle={styles.heroCard}
            >
              <View style={styles.avatarWrap}>
                <Image
                  source={artisanAvatar}
                  style={styles.avatarImg}
                  resizeMode="cover"
                />
                <View style={styles.doneBadge}>
                  <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                </View>
              </View>

              <Text style={styles.proName}>{artisanName}</Text>
              <Text style={styles.proSub}>{artisanTrade}</Text>

              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = star <= rating;
                  return (
                    <Pressable
                      key={star}
                      onPress={() => {
                        triggerSelectionHaptic();
                        playMotionSound("pop");
                        setRating(star);
                      }}
                      style={styles.starBtn}
                    >
                      <Ionicons
                        name={filled ? "star" : "star-outline"}
                        size={38}
                        color={
                          filled ? colors.brand.royal : colors.brand.iceBorderStrong
                        }
                      />
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.ratingCaptionPill}>
                <Text style={styles.ratingCaptionText}>
                  {rating === 5
                    ? "Outstanding Experience!"
                    : rating === 4
                      ? "Great Service"
                      : rating === 3
                        ? "Good, Met Expectations"
                        : "Needs Improvement"}
                </Text>
              </View>
            </GlossyCard>
          </Animated.View>

          {/* What Went Well Checkboxes */}
          <Animated.View entering={FadeInDown.delay(70).duration(280)}>
            <Text style={styles.sectionLabel}>What went well?</Text>
            <View style={styles.checkStack}>
              {COMPLIMENT_CHECKS.map((item) => (
                <GlossyCheckbox
                  key={item.id}
                  label={item.label}
                  subtitle={item.sub}
                  checked={selectedTags.includes(item.id)}
                  onToggle={() => toggleTag(item.id)}
                />
              ))}
            </View>
          </Animated.View>

          {/* Hire Again Dropdown + Written Feedback */}
          <Animated.View
            entering={FadeInDown.delay(120).duration(280)}
            style={{ marginTop: 18 }}
          >
            <GlossySelectDropdown
              label="Would you hire this artisan again?"
              selectedId={hireAgain}
              onSelect={setHireAgain}
              options={HIRE_AGAIN_OPTIONS}
            />

            <GlossyInput
              label="Write a Review"
              optionalTag="(Optional)"
              value={comment}
              onChangeText={setComment}
              placeholder="Share details about workmanship, punctuality, and communication..."
              multiline
              numberOfLines={3}
            />

            {/* Tip Selector */}
            <Text style={styles.sectionLabel}>
              Add a Tip for {artisanName.split(" ")[0]}?
            </Text>
            <View style={styles.tipRow}>
              {TIP_OPTIONS.map((tip) => {
                const active = !customTip.trim() && selectedTip === tip;
                return (
                  <Pressable
                    key={tip}
                    onPress={() => {
                      triggerSelectionHaptic();
                      playMotionSound("tick");
                      setCustomTip("");
                      setSelectedTip(tip);
                    }}
                    style={[styles.tipPill, active && styles.tipPillActive]}
                  >
                    <Text
                      style={[
                        styles.tipText,
                        active && { color: "#FFFFFF" },
                      ]}
                    >
                      {tip === 0 ? "No tip" : `₦${tip}`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <GlossyInput
              label="Or Custom Tip Amount (₦)"
              optionalTag="(Optional)"
              leftIcon="gift-outline"
              keyboardType="numeric"
              value={customTip}
              onChangeText={(t) => setCustomTip(t.replace(/[^0-9]/g, ""))}
              placeholder="Enter custom tip e.g. 1500"
            />

            <GlossyCheckbox
              label="Display my review publicly on artisan profile"
              subtitle="Helps neighbors choose trusted professionals"
              checked={showPublicly}
              onToggle={setShowPublicly}
            />
          </Animated.View>
        </ScrollView>

        {/* Pinned Safe-Area Glossy Bottom Dock */}
        <View style={[styles.bottomDock, { paddingBottom: bottomSafePad }]}>
          <GlossyButton
            title="Submit Review & Release Escrow"
            rightBadge={
              resolvedTip > 0 ? `+₦${resolvedTip.toLocaleString()} tip` : undefined
            }
            variant="blue"
            size="lg"
            loading={isSubmitting}
            rightIcon="checkmark-circle-outline"
            onPress={handleSubmit}
          />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#F4F9FF",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  headerCenter: {
    alignItems: "center",
  },
  headerEyebrow: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10.5,
    letterSpacing: 0.9,
    color: colors.brand.royal,
  },
  headerTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 17.5,
    color: colors.brand.ink,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 28,
  },
  heroCard: {
    alignItems: "center",
    paddingVertical: 22,
    paddingHorizontal: 18,
  },
  avatarWrap: {
    width: 78,
    height: 78,
    position: "relative",
    marginBottom: 12,
  },
  avatarImg: {
    width: "100%",
    height: "100%",
    borderRadius: 28,
    borderCurve: "continuous",
    borderWidth: 3,
    borderColor: colors.brand.iceTint,
  },
  doneBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.brand.royal,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  proName: {
    fontFamily: "Poppins-Bold",
    fontSize: 19,
    color: colors.brand.ink,
  },
  proSub: {
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    color: colors.brand.slate,
    marginBottom: 14,
  },
  starsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginBottom: 12,
  },
  starBtn: {
    padding: 4,
  },
  ratingCaptionPill: {
    backgroundColor: colors.brand.iceTint,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
  },
  ratingCaptionText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
  },
  sectionLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
    marginBottom: 10,
  },
  checkStack: {
    gap: 9,
  },
  tipRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  tipPill: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    ...shadows.card,
  },
  tipPillActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
    ...shadows.blueGlow,
  },
  tipText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.ink,
    fontVariant: ["tabular-nums"],
  },
  bottomDock: {
    backgroundColor: "rgba(255, 255, 255, 0.97)",
    borderTopWidth: 1,
    borderTopColor: "rgba(22, 100, 246, 0.10)",
    paddingHorizontal: 20,
    paddingTop: 14,
    ...shadows.floatingBar,
  },
});
