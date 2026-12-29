import { SafetyToolkitModal } from "@/components/modals";
import { RatingSummaryCard } from "@/components/reviews/RatingSummaryCard";
import { ReviewCard } from "@/components/reviews/ReviewCard";
import {
  CelebrationBurst,
  GlossyBackdrop,
  GlossyButton,
  GlossySplitDropdown,
} from "@/components/motion";
import { images } from "@/constants/images";
import { colors, shadows } from "@/constants/theme";
import { useBookingFlow } from "@/context/BookingFlowContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { ARTISANS } from "@/data/artisans";
import { useArtisanReviews } from "@/hooks/useReviews";
import { useSavedItems } from "@/hooks/useSavedItems";
import { useDynamicIsland } from "@/motion/DynamicIslandContext";
import { triggerLightHaptic, triggerSelectionHaptic } from "@/motion/haptics";
import { playMotionSound } from "@/motion/sounds";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient as ExpoLinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

// Full Artisan Profile & Portfolio Detail Screen — Modeled directly on Reference Image 1 (Right).
export default function ArtisanDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: SCREEN_WIDTH } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { showIsland } = useDynamicIsland();
  const { role, artisans, bookings, savedAddress } = useMarketplace();
  const { startBooking } = useBookingFlow();
  const { isArtisanSaved, toggleSavedArtisan } = useSavedItems();

  const artisan = useMemo(() => {
    const pool = artisans.length > 0 ? artisans : ARTISANS;
    return pool.find((a) => a.id === id) ?? ARTISANS.find((a) => a.id === id) ?? pool[0];
  }, [artisans, id]);

  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [reviewSort, setReviewSort] = useState<"newest" | "highest" | "lowest">("newest");

  const {
    data: reviewsBundle,
    isLoading: isReviewsLoading,
  } = useArtisanReviews(artisan.id, {
    rating: starFilter,
    sort: reviewSort,
  });

  const liveReviews = reviewsBundle?.data;
  const reviewSummary = reviewsBundle?.summary;
  const displayReviewCount = reviewSummary?.totalReviews ?? artisan.reviews;
  const displayRating =
    reviewSummary && reviewSummary.totalReviews > 0
      ? reviewSummary.averageRating
      : artisan.rating;

  const unreviewedBooking = useMemo(
    () =>
      role === "customer"
        ? bookings.find(
            (b) =>
              b.artisanId === artisan.id &&
              b.status === "Completed" &&
              !b.hasReview
          )
        : undefined,
    [artisan.id, bookings, role]
  );

  const gallery = useMemo(
    () => [
      artisan.recentWork[0] ?? images.featuredSinkPipes,
      artisan.avatarSource,
      artisan.recentWork[1] ?? images.plumberWork1,
      artisan.recentWork[2] ?? images.jobSinkRepair,
      images.electricianWork1,
    ],
    [artisan]
  );

  const [selectedMediaIdx, setSelectedMediaIdx] = useState(0);
  const [showSafety, setShowSafety] = useState(false);
  const [celebrateTick] = useState(0);

  const saved = isArtisanSaved(artisan.id);

  const activeBookingWithArtisan = useMemo(
    () =>
      role === "customer"
        ? bookings.find(
            (b) => b.artisanId === artisan.id && b.tab === "Upcoming"
          )
        : undefined,
    [artisan.id, bookings, role]
  );

  const facilities = [
    {
      icon: "briefcase-outline" as const,
      label: artisan.yearsOfExperience
        ? `${artisan.yearsOfExperience} Exp.`
        : "Experienced",
    },
    {
      icon: "checkmark-done-outline" as const,
      label: `${displayReviewCount} Reviews`,
    },
    { icon: "shield-checkmark-outline" as const, label: "NIN Verified" },
    { icon: "construct-outline" as const, label: "Tools Ready" },
  ];

  const bottomWaveHeight = 90 + Math.max(insets.bottom, 10);
  const wavePath = `
    M 0 28
    Q ${SCREEN_WIDTH * 0.25} 4, ${SCREEN_WIDTH * 0.52} 20
    Q ${SCREEN_WIDTH * 0.78} 34, ${SCREEN_WIDTH} 10
    L ${SCREEN_WIDTH} ${bottomWaveHeight}
    L 0 ${bottomWaveHeight}
    Z
  `;

  return (
    <View style={styles.root}>
      <GlossyBackdrop variant="app" />
      <CelebrationBurst triggerKey={celebrateTick} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomWaveHeight + 24 }}
      >
        {/* ============================================================
            1. FULL-BLEED HERO MEDIA + FLOATING HEADER (Image 1 Right)
           ============================================================ */}
        <View style={styles.heroWrap}>
          <Image
            source={gallery[selectedMediaIdx]}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />

          {/* Top white-to-clear mist + Bottom clear-to-white blend (exact Image 1 Right effect) */}
          <ExpoLinearGradient
            colors={["rgba(244,249,255,0.88)", "rgba(244,249,255,0)"]}
            style={styles.heroTopFade}
          />
          <ExpoLinearGradient
            colors={["rgba(244,249,255,0)", "rgba(244,249,255,0.94)", "#F3F8FF"]}
            style={styles.heroBottomFade}
          />

          {/* Floating Header Row */}
          <View style={[styles.headerRow, { top: Math.max(insets.top + 6, 38) }]}>
            <View className="flex-row items-center flex-1 mr-2">
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  playMotionSound("tap");
                  router.back();
                }}
                style={styles.headerBackBtn}
              >
                <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
              </Pressable>

              <Text style={styles.headerTitle} numberOfLines={1}>
                {artisan.name}
              </Text>
              <Ionicons
                name="checkmark-circle"
                size={17}
                color={colors.brand.royal}
                style={{ marginLeft: 5 }}
              />
            </View>

            <Pressable
              onPress={() => {
                const added = toggleSavedArtisan(artisan.id);
                showIsland({
                  title: added ? "Saved to Favorites" : "Removed",
                  subtitle: artisan.name,
                  avatar: artisan.avatarSource,
                  tone: added ? "success" : "info",
                });
              }}
              style={styles.bookmarkCircle}
            >
              <Ionicons
                name={saved ? "bookmark" : "bookmark-outline"}
                size={18}
                color={saved ? colors.brand.royal : colors.brand.ink}
              />
            </Pressable>
          </View>

          {/* Center Translucent Portfolio Play Button (Image 1 Right) */}
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              playMotionSound("pop");
              setSelectedMediaIdx((prev) => (prev + 1) % gallery.length);
              showIsland({
                title: "Portfolio Preview",
                subtitle: `Showing work sample ${(selectedMediaIdx + 1) % gallery.length + 1} of ${gallery.length}`,
                tone: "info",
              });
            }}
            style={styles.playOverlayBtn}
          >
            <Ionicons name="play" size={24} color="#FFFFFF" style={{ marginLeft: 3 }} />
          </Pressable>
        </View>

        {/* ============================================================
            2. DISTANCE + DIRECTIONS PILL + HOURS + RATING (Image 1 Right)
           ============================================================ */}
        <View style={styles.bodyPad}>
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center">
              <Ionicons name="location" size={24} color={colors.brand.ink} />
              <Text style={styles.distanceHero}>{artisan.distance}</Text>
            </View>

            <GlossySplitDropdown
              primaryLabel="Live Map"
              primaryIcon="navigate"
              onPrimaryPress={() =>
                router.push(`/booking-tracking/${artisan.id}` as any)
              }
              options={[
                {
                  id: "radar",
                  label: "Open Full Radar",
                  subtitle: "Explore all nearby pros",
                  icon: "map-outline",
                  onPress: () => router.push("/explore" as any),
                },
                {
                  id: "chat",
                  label: `Message ${artisan.name.split(" ")[0]}`,
                  subtitle: "Direct in-app chat",
                  icon: "chatbubble-ellipses-outline",
                  onPress: () =>
                    router.push({
                      pathname: "/(tabs)/support",
                      params: {
                        tab: "messages",
                        artisanId: artisan.id,
                        artisanName: artisan.name,
                      },
                    } as any),
                },
                {
                  id: "safety",
                  label: "Safety & Verification",
                  subtitle: "View vetted credentials",
                  icon: "shield-checkmark-outline",
                  onPress: () => setShowSafety(true),
                },
              ]}
            />
          </View>

          <Text style={styles.addressText}>
            {artisan.trade} Specialist • {artisan.city || artisan.address || "Service Area Verified"}
          </Text>

          <View className="flex-row items-center justify-between mt-1.5 mb-5">
            <View className="flex-row items-center">
              <Text
                style={[
                  styles.openStatus,
                  artisan.availabilityStatus === "offline"
                    ? { color: colors.brand.slate }
                    : artisan.availabilityStatus === "busy_on_job"
                      ? { color: "#D97706" }
                      : null,
                ]}
              >
                {artisan.availabilityStatus === "offline"
                  ? "Currently Offline"
                  : artisan.availabilityStatus === "busy_on_job"
                    ? "Busy on a Job"
                    : "Available Now"}
              </Text>
              <Text style={styles.hoursMuted}>
                {artisan.availabilityStatus === "offline"
                  ? " • Schedule ahead"
                  : artisan.availabilityStatus === "busy_on_job"
                    ? " • Book next open slot"
                    : " • Ready for Express or Scheduled"}
              </Text>
            </View>

            <View className="flex-row items-center">
              <Ionicons name="star" size={14} color={colors.brand.royal} />
              <Text style={styles.ratingBold}>
                {" "}
                {displayRating.toFixed(1)}{" "}
                <Text style={styles.ratingMuted}>({displayReviewCount})</Text>
              </Text>
            </View>
          </View>

          {/* ============================================================
              3. INTERACTIVE 5-THUMBNAIL GALLERY STRIP (Image 1 Right)
             ============================================================ */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbStrip}
            style={{ marginBottom: 22 }}
          >
            {gallery.map((img, idx) => {
              const active = idx === selectedMediaIdx;
              return (
                <Pressable
                  key={`gal-${idx}`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    playMotionSound("tick");
                    setSelectedMediaIdx(idx);
                  }}
                  style={[styles.thumbCard, active && styles.thumbCardActive]}
                >
                  <Image
                    source={img}
                    style={styles.thumbImg}
                    resizeMode="cover"
                  />
                  {active ? (
                    <View style={styles.thumbCheck}>
                      <Ionicons name="checkmark" size={10} color="#FFFFFF" />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>

          {/* ============================================================
              4. OUR CREDENTIALS / FACILITIES 4-TILE GRID (Image 1 Right)
             ============================================================ */}
          <View className="flex-row items-center justify-between mb-3">
            <Text style={styles.sectionHeading}>Pro Credentials</Text>
            <Pressable
              onPress={() =>
                showIsland({
                  title: "100% Vetted Pro",
                  subtitle: "NIN, trade test & insurance verified",
                  tone: "success",
                })
              }
            >
              <Text style={styles.seeAllLink}>Verified ✓</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, paddingRight: 8 }}
            style={{ marginBottom: 22 }}
          >
            {facilities.map((fac) => (
              <View key={fac.label} style={styles.facilityTile}>
                <View style={styles.facilityIconBox}>
                  <Ionicons
                    name={fac.icon}
                    size={19}
                    color={colors.brand.royal}
                  />
                </View>
                <Text style={styles.facilityLabel}>{fac.label}</Text>
              </View>
            ))}
          </ScrollView>

          {/* ============================================================
              5. DETAILS & SKILLS (Image 1 Right)
             ============================================================ */}
          <View className="flex-row items-center justify-between mb-2">
            <Text style={styles.sectionHeading}>Details</Text>
            <Pressable
              onPress={() => {
                playMotionSound("tap");
                router.push({
                  pathname: "/(tabs)/support",
                  params: {
                    tab: "messages",
                    artisanId: artisan.id,
                    artisanName: artisan.name,
                  },
                } as any);
              }}
            >
              <Text style={styles.seeAllLink}>Message Pro</Text>
            </Pressable>
          </View>

          <View style={styles.detailsCard}>
            <Text style={styles.aboutText}>{artisan.about}</Text>

            <View className="flex-row flex-wrap gap-2 mt-3">
              {artisan.skills.map((skill) => (
                <View key={skill} style={styles.skillPill}>
                  <Text style={styles.skillPillText}>{skill}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* ============================================================
              6. VERIFIED CLIENT REVIEWS (Live GET /v1/reviews + Summary)
             ============================================================ */}
          <View className="flex-row items-center justify-between mt-6 mb-3">
            <View className="flex-row items-center">
              <Text style={styles.sectionHeading}>Verified Reviews</Text>
              <View style={styles.reviewCountPill}>
                <Text style={styles.reviewCountText}>
                  {displayReviewCount}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setReviewSort((prev) =>
                  prev === "newest"
                    ? "highest"
                    : prev === "highest"
                      ? "lowest"
                      : "newest"
                );
              }}
              style={styles.sortChip}
            >
              <Ionicons
                name="swap-vertical"
                size={12}
                color={colors.brand.royal}
              />
              <Text style={styles.sortChipText}>
                {reviewSort === "newest"
                  ? "Newest"
                  : reviewSort === "highest"
                    ? "Highest"
                    : "Lowest"}
              </Text>
            </Pressable>
          </View>

          <RatingSummaryCard
            summary={reviewSummary}
            fallbackRating={artisan.rating}
            fallbackCount={artisan.reviews}
          />

          {unreviewedBooking ? (
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                router.push(
                  `/booking/rate?bookingId=${encodeURIComponent(unreviewedBooking.id)}` as any
                );
              }}
              style={styles.ratePromptBanner}
            >
              <View className="flex-row items-center flex-1 mr-2">
                <View style={styles.ratePromptIcon}>
                  <Ionicons name="star" size={16} color="#FFFFFF" />
                </View>
                <View className="flex-1 ml-2.5">
                  <Text style={styles.ratePromptTitle}>
                    Rate your recent {unreviewedBooking.service}
                  </Text>
                  <Text style={styles.ratePromptSub}>
                    Share stars, photos &amp; feedback for {artisan.name}
                  </Text>
                </View>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.brand.royal}
              />
            </Pressable>
          ) : null}

          {/* Star Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 7, paddingRight: 8 }}
            style={{ marginBottom: 12 }}
          >
            {[null, 5, 4, 3, 2, 1].map((star) => {
              const active = starFilter === star;
              return (
                <Pressable
                  key={star === null ? "all" : `star-${star}`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setStarFilter(star);
                  }}
                  style={[
                    styles.starFilterPill,
                    active && styles.starFilterPillActive,
                  ]}
                >
                  {star !== null ? (
                    <Ionicons
                      name="star"
                      size={11}
                      color={active ? "#FFFFFF" : colors.brand.royal}
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.starFilterText,
                      active && { color: "#FFFFFF" },
                    ]}
                  >
                    {star === null ? "All" : `${star}★`}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {isReviewsLoading ? (
            <View style={styles.reviewEmptyCard}>
              <ActivityIndicator size="small" color={colors.brand.royal} />
              <Text style={styles.reviewEmptySub}>Loading verified reviews...</Text>
            </View>
          ) : liveReviews && liveReviews.length > 0 ? (
            <View style={{ gap: 10 }}>
              {liveReviews.map((rev) => (
                <ReviewCard key={rev.id} review={rev} />
              ))}
            </View>
          ) : (
            <View style={styles.reviewEmptyCard}>
              <Ionicons
                name="chatbox-ellipses-outline"
                size={24}
                color={colors.brand.royal}
              />
              <Text style={styles.reviewEmptyTitle}>
                {starFilter !== null
                  ? `No ${starFilter}-star reviews yet`
                  : "No verified reviews yet"}
              </Text>
              <Text style={styles.reviewEmptySub}>
                {starFilter !== null
                  ? "Tap All to see every verified review for this artisan."
                  : "Completed bookings reviewed by clients will appear here."}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* ============================================================
          6. BOTTOM CURVED GLOSSY WAVE PRICE BAR (Exact Match to Image 1 Right!)
         ============================================================ */}
      <View style={[styles.bottomWaveWrap, { height: bottomWaveHeight }]}>
        <Svg
          width={SCREEN_WIDTH}
          height={bottomWaveHeight}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <Defs>
            <LinearGradient id="priceWave" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#D7EAFF" stopOpacity="0.98" />
              <Stop offset="55%" stopColor="#EFF6FF" stopOpacity="0.98" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Path d={wavePath} fill="url(#priceWave)" />
        </Svg>

        <View
          style={[
            styles.bottomWaveContent,
            { paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.bottomPriceEyebrow}>Starting Price</Text>
            <Text style={styles.bottomPriceValue} numberOfLines={1}>
              {artisan.hourlyRate}
              <Text style={styles.bottomPriceUnit}> / job</Text>
            </Text>
          </View>

          <View style={{ width: 170, flexShrink: 0 }}>
            <GlossyButton
              title="Book Now"
              variant="blue"
              size="md"
              rightIcon="arrow-forward"
              onPress={() => {
                startBooking(artisan, { address: savedAddress });
                router.push("/booking" as any);
              }}
            />
          </View>
        </View>
      </View>

      <SafetyToolkitModal
        visible={showSafety}
        artisanName={artisan.name}
        securityPin={activeBookingWithArtisan?.securityPin || undefined}
        onClose={() => setShowSafety(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#F3F8FF",
  },
  heroWrap: {
    width: "100%",
    height: 290,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.brand.iceTint,
  },
  heroTopFade: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 115,
  },
  heroBottomFade: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 110,
  },
  headerRow: {
    position: "absolute",
    left: 18,
    right: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 10,
  },
  headerBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    ...shadows.card,
  },
  headerTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    color: colors.brand.ink,
    flexShrink: 1,
  },
  bookmarkCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  playOverlayBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "rgba(255,255,255,0.34)",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.75)",
    alignItems: "center",
    justifyContent: "center",
  },
  bodyPad: {
    paddingHorizontal: 20,
  },
  distanceHero: {
    fontFamily: "Poppins-Bold",
    fontSize: 30,
    color: colors.brand.ink,
    marginLeft: 6,
  },
  directionsPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    overflow: "hidden",
    gap: 6,
    ...shadows.blueGlow,
  },
  directionsText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: "#FFFFFF",
  },
  addressText: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.slate,
  },
  openStatus: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.royal,
  },
  hoursMuted: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  ratingBold: {
    fontFamily: "Poppins-Bold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  ratingMuted: {
    fontFamily: "Poppins-Regular",
    color: colors.brand.slate,
  },
  thumbStrip: {
    gap: 10,
    paddingRight: 8,
  },
  thumbCard: {
    width: 72,
    height: 62,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    position: "relative",
    ...shadows.card,
  },
  thumbCardActive: {
    borderColor: colors.brand.royal,
  },
  thumbImg: {
    width: "100%",
    height: "100%",
  },
  thumbCheck: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.brand.royal,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeading: {
    fontFamily: "Poppins-Bold",
    fontSize: 17,
    color: colors.brand.ink,
  },
  seeAllLink: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.royal,
  },
  facilityTile: {
    width: 96,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
    ...shadows.card,
  },
  facilityIconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  facilityLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.ink,
  },
  detailsCard: {
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 16,
    ...shadows.card,
  },
  aboutText: {
    fontFamily: "Poppins-Regular",
    fontSize: 13.5,
    lineHeight: 21,
    color: colors.brand.slate,
  },
  skillPill: {
    backgroundColor: colors.brand.iceTint,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  skillPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.royal,
  },
  reviewCountPill: {
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
  },
  reviewCountText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.royal,
  },
  sortChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
  },
  sortChipText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.royal,
  },
  ratePromptBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EEF6FF",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorderStrong,
    padding: 13,
    marginBottom: 12,
  },
  ratePromptIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.brand.royal,
    alignItems: "center",
    justifyContent: "center",
  },
  ratePromptTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  ratePromptSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  starFilterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
  },
  starFilterPillActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
  },
  starFilterText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.ink,
  },
  reviewCard: {
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 14,
    ...shadows.card,
  },
  reviewAvatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
  },
  reviewAvatarInitial: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.royal,
  },
  reviewerName: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
    flexShrink: 1,
  },
  reviewMeta: {
    fontFamily: "Poppins-Regular",
    fontSize: 11,
    color: colors.brand.muted,
  },
  reviewStarBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    gap: 3,
  },
  reviewStarText: {
    fontFamily: "Poppins-Bold",
    fontSize: 11,
    color: "#FFFFFF",
  },
  reviewComment: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    lineHeight: 19,
    color: colors.brand.slate,
    marginTop: 4,
  },
  reviewEmptyCard: {
    backgroundColor: "rgba(255,255,255,0.94)",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 20,
    alignItems: "center",
    gap: 4,
  },
  reviewEmptyTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 14,
    color: colors.brand.ink,
    marginTop: 4,
  },
  reviewEmptySub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
    textAlign: "center",
  },
  // Curved Bottom Price Wave Bar
  bottomWaveWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
    ...shadows.floatingBar,
  },
  bottomWaveContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  bottomPriceEyebrow: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  bottomPriceValue: {
    fontFamily: "Poppins-Bold",
    fontSize: 23,
    color: colors.brand.ink,
  },
  bottomPriceUnit: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.slate,
  },
  bottomArrowOrb: {
    width: 54,
    height: 54,
    borderRadius: 27,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.7)",
    ...shadows.blueGlow,
  },
});
