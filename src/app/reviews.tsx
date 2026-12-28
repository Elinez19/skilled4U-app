import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { BaseBottomSheet } from "@/components/modals/common/BaseBottomSheet";
import { GlossyBackdrop, GlossyButton, GlossyCard } from "@/components/motion";
import { RatingSummaryCard } from "@/components/reviews/RatingSummaryCard";
import { ReviewCard } from "@/components/reviews/ReviewCard";
import { colors, gradients, shadows } from "@/constants/theme";
import { useMarketplace } from "@/context/MarketplaceContext";
import {
  useMyReviews,
  useReplyToReviewMutation,
} from "@/hooks/useReviews";
import { useDynamicIsland } from "@/motion/DynamicIslandContext";
import {
  triggerLightHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "@/motion/haptics";
import { playMotionSound } from "@/motion/sounds";
import type { ApiReview } from "@/types/api";

type CustomerTab = "pending" | "submitted";
type ArtisanFilter = "all" | "needs_reply" | "replied";

export default function ReviewsHubScreen() {
  const router = useRouter();
  const { showIsland } = useDynamicIsland();
  const {
    isAuthenticated,
    role,
    artisanProfile,
    bookings,
    refreshMarketplace,
  } = useMarketplace();

  const isArtisan = role === "artisan";
  const myReviewsQuery = useMyReviews(isAuthenticated);
  const replyMutation = useReplyToReviewMutation();

  const [customerTab, setCustomerTab] = useState<CustomerTab>("pending");
  const [artisanFilter, setArtisanFilter] = useState<ArtisanFilter>("all");
  const [refreshing, setRefreshing] = useState(false);

  // Artisan Reply Sheet State
  const [replyingReview, setReplyingReview] = useState<ApiReview | null>(null);
  const [replyText, setReplyText] = useState("");

  const reviews = useMemo(
    () => myReviewsQuery.data?.data ?? [],
    [myReviewsQuery.data?.data]
  );
  const summary = myReviewsQuery.data?.summary;

  const pendingBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === "Completed" && !b.hasReview
      ),
    [bookings]
  );

  const filteredArtisanReviews = useMemo(() => {
    if (artisanFilter === "needs_reply") {
      return reviews.filter((r) => !r.artisanReply?.trim());
    }
    if (artisanFilter === "replied") {
      return reviews.filter((r) => Boolean(r.artisanReply?.trim()));
    }
    return reviews;
  }, [artisanFilter, reviews]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        myReviewsQuery.refetch(),
        refreshMarketplace(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [myReviewsQuery, refreshMarketplace]);

  const openReplySheet = (review: ApiReview) => {
    triggerLightHaptic();
    setReplyingReview(review);
    setReplyText(review.artisanReply || "");
  };

  const handleSendReply = async () => {
    if (!replyingReview) return;
    const trimmed = replyText.trim();
    if (trimmed.length < 2) {
      Toast.show({
        type: "error",
        text1: "Reply too short",
        text2: "Please write a brief response (at least 2 characters).",
      });
      return;
    }

    try {
      await replyMutation.mutateAsync({
        id: replyingReview.id,
        reply: trimmed,
      });
      triggerSuccessHaptic();
      playMotionSound("confirm");
      Toast.show({
        type: "success",
        text1: "Reply Published",
        text2: "The customer has been notified of your response.",
      });
      showIsland({
        title: "Reply Sent!",
        subtitle: `Responded to ${replyingReview.clientName}`,
        tone: "success",
      });
      setReplyingReview(null);
      setReplyText("");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not send reply right now.";
      Toast.show({ type: "error", text1: "Reply Failed", text2: msg });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GlossyBackdrop variant="app" />

      {/* Top Navigation Header */}
      <View className="flex-row items-center justify-between px-5 pt-2 pb-3">
        <Pressable
          onPress={() => {
            triggerLightHaptic();
            playMotionSound("tap");
            router.back();
          }}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
        </Pressable>

        <View className="items-center">
          <Text style={styles.eyebrow}>
            {isArtisan ? "ARTISAN REPUTATION" : "VERIFIED FEEDBACK"}
          </Text>
          <Text style={styles.headerTitle}>
            {isArtisan ? "Ratings & Reviews" : "My Reviews"}
          </Text>
        </View>

        <View style={{ width: 40 }} />
      </View>

      {/* Segmented Switcher */}
      <View className="px-5 mb-3">
        {isArtisan ? (
          <View className="flex-row gap-2">
            {(
              [
                { id: "all", label: `All (${reviews.length})` },
                {
                  id: "needs_reply",
                  label: `Needs Reply (${reviews.filter((r) => !r.artisanReply?.trim()).length})`,
                },
                {
                  id: "replied",
                  label: `Replied (${reviews.filter((r) => Boolean(r.artisanReply?.trim())).length})`,
                },
              ] as const
            ).map((pill) => {
              const active = artisanFilter === pill.id;
              return (
                <Pressable
                  key={pill.id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setArtisanFilter(pill.id);
                  }}
                  style={[
                    styles.filterPill,
                    active ? styles.filterPillActive : styles.filterPillIdle,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      { color: active ? "#FFFFFF" : colors.brand.slate },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}
                    maxFontSizeMultiplier={1.15}
                  >
                    {pill.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={styles.segmentWrap}>
            {(
              [
                {
                  id: "pending",
                  label: `Pending (${pendingBookings.length})`,
                  icon: "star-outline",
                },
                {
                  id: "submitted",
                  label: `Submitted (${reviews.length})`,
                  icon: "checkmark-done-outline",
                },
              ] as const
            ).map((tab) => {
              const active = customerTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setCustomerTab(tab.id);
                  }}
                  style={styles.segmentTab}
                >
                  {active ? (
                    <LinearGradient
                      colors={[...gradients.glossyBlue]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                  ) : null}
                  <Ionicons
                    name={tab.icon}
                    size={15}
                    color={active ? "#FFFFFF" : colors.brand.ink}
                  />
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? "#FFFFFF" : colors.brand.ink },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#1664F6"
            colors={["#1664F6"]}
          />
        }
      >
        {!isAuthenticated ? (
          <GlossyCard variant="white" contentStyle={styles.emptyCard}>
            <View style={styles.emptyIconBox}>
              <Ionicons name="star-outline" size={26} color={colors.brand.royal} />
            </View>
            <Text style={styles.emptyTitle}>Sign in to view your reviews</Text>
            <Text style={styles.emptySub}>
              Verified ratings and customer feedback sync automatically with your
              Skilled4U account.
            </Text>
            <View style={{ width: "100%", marginTop: 14 }}>
              <GlossyButton
                title="Sign In"
                variant="blue"
                size="md"
                onPress={() => router.push("/(auth)/sign-in")}
              />
            </View>
          </GlossyCard>
        ) : isArtisan ? (
          <>
            <RatingSummaryCard
              summary={summary}
              fallbackRating={artisanProfile?.rating ?? 5.0}
              fallbackCount={artisanProfile?.reviewsCount ?? 0}
            />

            {myReviewsQuery.isLoading ? (
              <View style={styles.loadingCard}>
                <ActivityIndicator size="small" color={colors.brand.royal} />
                <Text style={styles.emptySub}>Loading client reviews...</Text>
              </View>
            ) : filteredArtisanReviews.length === 0 ? (
              <GlossyCard variant="white" contentStyle={styles.emptyCard}>
                <View style={styles.emptyIconBox}>
                  <Ionicons
                    name="chatbox-ellipses-outline"
                    size={26}
                    color={colors.brand.royal}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {artisanFilter === "needs_reply"
                    ? "All caught up!"
                    : "No reviews yet"}
                </Text>
                <Text style={styles.emptySub}>
                  {artisanFilter === "needs_reply"
                    ? "You have replied to all customer reviews."
                    : "Completed jobs rated by clients will appear here along with your star breakdown."}
                </Text>
              </GlossyCard>
            ) : (
              <View style={{ gap: 11 }}>
                {filteredArtisanReviews.map((rev) => (
                  <ReviewCard
                    key={rev.id}
                    review={rev}
                    actionLabel={
                      rev.artisanReply?.trim() ? "Edit Reply" : "Reply to Client"
                    }
                    actionIcon="chatbubble-ellipses-outline"
                    onActionPress={openReplySheet}
                  />
                ))}
              </View>
            )}
          </>
        ) : customerTab === "pending" ? (
          pendingBookings.length === 0 ? (
            <GlossyCard variant="white" contentStyle={styles.emptyCard}>
              <View style={styles.emptyIconBox}>
                <Ionicons
                  name="checkmark-done-outline"
                  size={26}
                  color={colors.brand.royal}
                />
              </View>
              <Text style={styles.emptyTitle}>No pending ratings</Text>
              <Text style={styles.emptySub}>
                Once a booking is completed, you can rate your artisan and add
                photos of the finished work here.
              </Text>
            </GlossyCard>
          ) : (
            <View style={{ gap: 12 }}>
              {pendingBookings.map((booking) => (
                <GlossyCard
                  key={booking.id}
                  variant="white"
                  borderRadius={22}
                  contentStyle={{ padding: 15 }}
                >
                  <View className="flex-row items-center mb-3">
                    <Image
                      source={booking.avatar}
                      style={styles.pendingAvatar}
                      resizeMode="cover"
                    />
                    <View className="flex-1 ml-3">
                      <Text style={styles.pendingTitle} numberOfLines={1}>
                        {booking.service}
                      </Text>
                      <Text style={styles.pendingSub} numberOfLines={1}>
                        {booking.artisanName} • {booking.dateTime}
                      </Text>
                    </View>
                    <Text style={styles.pendingPrice}>{booking.price}</Text>
                  </View>

                  <GlossyButton
                    title="Rate & Add Photos"
                    variant="blue"
                    size="sm"
                    rightIcon="star"
                    onPress={() =>
                      router.push(
                        `/booking/rate?bookingId=${encodeURIComponent(booking.id)}` as any
                      )
                    }
                  />
                </GlossyCard>
              ))}
            </View>
          )
        ) : myReviewsQuery.isLoading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color={colors.brand.royal} />
            <Text style={styles.emptySub}>Loading your submitted reviews...</Text>
          </View>
        ) : reviews.length === 0 ? (
          <GlossyCard variant="white" contentStyle={styles.emptyCard}>
            <View style={styles.emptyIconBox}>
              <Ionicons name="star-outline" size={26} color={colors.brand.royal} />
            </View>
            <Text style={styles.emptyTitle}>No reviews submitted yet</Text>
            <Text style={styles.emptySub}>
              Share feedback after your completed bookings to help neighbors pick
              trusted professionals.
            </Text>
          </GlossyCard>
        ) : (
          <View style={{ gap: 11 }}>
            {reviews.map((rev) => (
              <ReviewCard
                key={rev.id}
                review={rev}
                showArtisanHeader
                actionLabel={
                  rev.status === "rejected" ? undefined : "Edit Review"
                }
                actionIcon="create-outline"
                onActionPress={(target) => {
                  if (!target.bookingId) return;
                  router.push(
                    `/booking/rate?bookingId=${encodeURIComponent(target.bookingId)}` as any
                  );
                }}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Artisan Reply Bottom Sheet */}
      <BaseBottomSheet
        visible={Boolean(replyingReview)}
        onClose={() => setReplyingReview(null)}
        title={
          replyingReview?.artisanReply?.trim()
            ? "Edit Public Reply"
            : "Reply to Customer Review"
        }
        subtitle={
          replyingReview
            ? `${replyingReview.clientName} • ${replyingReview.rating}★ • ${replyingReview.serviceTitle}`
            : undefined
        }
        footer={
          <GlossyButton
            title={
              replyingReview?.artisanReply?.trim()
                ? "Save Updated Reply"
                : "Publish Reply"
            }
            variant="blue"
            size="md"
            loading={replyMutation.isPending}
            rightIcon="send"
            onPress={handleSendReply}
          />
        }
      >
        {replyingReview?.comment ? (
          <View style={styles.quotedReviewBox}>
            <Text style={styles.quotedReviewText}>
              &ldquo;{replyingReview.comment}&rdquo;
            </Text>
          </View>
        ) : null}

        <Text style={styles.replyInputLabel}>Your Public Response</Text>
        <TextInput
          value={replyText}
          onChangeText={setReplyText}
          placeholder="Thank the customer or share helpful follow-up details..."
          placeholderTextColor="#9BB7CF"
          multiline
          maxLength={1000}
          style={styles.replyTextInput}
        />
      </BaseBottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  eyebrow: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10.5,
    letterSpacing: 0.9,
    color: colors.brand.royal,
  },
  headerTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    color: colors.brand.ink,
  },
  segmentWrap: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 4,
    ...shadows.card,
  },
  segmentTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    borderRadius: 999,
    overflow: "hidden",
    gap: 6,
  },
  segmentText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
  },
  filterPill: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  filterPillActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
    ...shadows.blueGlow,
  },
  filterPillIdle: {
    backgroundColor: "rgba(255,255,255,0.94)",
    borderColor: colors.brand.iceBorder,
  },
  filterPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    includeFontPadding: false,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 42,
  },
  loadingCard: {
    backgroundColor: "rgba(255,255,255,0.94)",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 24,
    alignItems: "center",
    gap: 8,
  },
  emptyCard: {
    padding: 24,
    alignItems: "center",
  },
  emptyIconBox: {
    width: 54,
    height: 54,
    borderRadius: 20,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: colors.brand.ink,
    marginBottom: 4,
  },
  emptySub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
    textAlign: "center",
    lineHeight: 18.5,
  },
  pendingAvatar: {
    width: 48,
    height: 48,
    borderRadius: 18,
    backgroundColor: colors.brand.iceTint,
  },
  pendingTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 14.5,
    color: colors.brand.ink,
  },
  pendingSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  pendingPrice: {
    fontFamily: "Poppins-Bold",
    fontSize: 13.5,
    color: colors.brand.royal,
  },
  quotedReviewBox: {
    backgroundColor: "#F3F8FF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    padding: 12,
    marginBottom: 14,
  },
  quotedReviewText: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
    lineHeight: 18,
  },
  replyInputLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
    marginBottom: 8,
  },
  replyTextInput: {
    backgroundColor: "#F8FCFF",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    borderRadius: 18,
    padding: 13,
    fontSize: 13.5,
    fontFamily: "Poppins-Regular",
    color: colors.brand.ink,
    minHeight: 100,
    textAlignVertical: "top",
    marginBottom: 16,
  },
});
