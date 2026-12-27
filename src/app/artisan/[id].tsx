import {
  BookingScheduleData,
  BookingSummaryModal,
  SafetyToolkitModal,
  ScheduleBookingModal,
} from "@/components/modals";
import {
  CelebrationBurst,
  GlossyBackdrop,
  GlossySplitDropdown,
} from "@/components/motion";
import { images } from "@/constants/images";
import { colors, gradients, shadows } from "@/constants/theme";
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
  Dimensions,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// Full Artisan Profile & Portfolio Detail Screen — Modeled directly on Reference Image 1 (Right).
export default function ArtisanDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { showIsland } = useDynamicIsland();
  const { artisans, savedAddress } = useMarketplace();
  const { isArtisanSaved, toggleSavedArtisan } = useSavedItems();

  const artisan = useMemo(() => {
    const pool = artisans.length > 0 ? artisans : ARTISANS;
    return pool.find((a) => a.id === id) ?? ARTISANS.find((a) => a.id === id) ?? pool[0];
  }, [artisans, id]);

  const {
    data: liveReviews,
    isLoading: isReviewsLoading,
  } = useArtisanReviews(artisan.id);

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
  const [showSchedule, setShowSchedule] = useState(false);
  const [showSafety, setShowSafety] = useState(false);
  const [summaryData, setSummaryData] = useState<BookingScheduleData | null>(
    null
  );
  const [celebrateTick, setCelebrateTick] = useState(0);

  const saved = isArtisanSaved(artisan.id);

  const facilities = [
    { icon: "briefcase-outline" as const, label: "8+ Years" },
    {
      icon: "checkmark-done-outline" as const,
      label: `${liveReviews?.length ?? artisan.reviews} Reviews`,
    },
    { icon: "shield-checkmark-outline" as const, label: "Insured" },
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
                  onPress: () => router.push("/(tabs)/support"),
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
            {artisan.trade} Specialist • Wuse 2 & Gwarinpa, Abuja
          </Text>

          <View className="flex-row items-center justify-between mt-1.5 mb-5">
            <View className="flex-row items-center">
              <Text style={styles.openStatus}>Available Now</Text>
              <Text style={styles.hoursMuted}> • Until 7pm • Opens 8am</Text>
            </View>

            <View className="flex-row items-center">
              <Ionicons name="star" size={14} color={colors.brand.royal} />
              <Text style={styles.ratingBold}>
                {" "}
                {artisan.rating}{" "}
                <Text style={styles.ratingMuted}>({artisan.reviews})</Text>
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
                router.push("/(tabs)/support");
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
              6. VERIFIED CLIENT REVIEWS (Live GET /v1/reviews)
             ============================================================ */}
          <View className="flex-row items-center justify-between mt-6 mb-3">
            <View className="flex-row items-center">
              <Text style={styles.sectionHeading}>Verified Reviews</Text>
              <View style={styles.reviewCountPill}>
                <Text style={styles.reviewCountText}>
                  {liveReviews?.length ?? artisan.reviews}
                </Text>
              </View>
            </View>
            <View className="flex-row items-center">
              <Ionicons name="star" size={14} color={colors.brand.royal} />
              <Text style={styles.ratingBold}> {artisan.rating}</Text>
            </View>
          </View>

          {isReviewsLoading ? (
            <View style={styles.reviewEmptyCard}>
              <ActivityIndicator size="small" color={colors.brand.royal} />
              <Text style={styles.reviewEmptySub}>Loading verified reviews...</Text>
            </View>
          ) : liveReviews && liveReviews.length > 0 ? (
            <View style={{ gap: 10 }}>
              {liveReviews.map((rev) => (
                <View key={rev.id} style={styles.reviewCard}>
                  <View className="flex-row items-center justify-between mb-1.5">
                    <View className="flex-row items-center flex-1 mr-2">
                      <View style={styles.reviewAvatarCircle}>
                        <Text style={styles.reviewAvatarInitial}>
                          {(rev.clientName || "C").charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View className="flex-1 ml-2.5">
                        <View className="flex-row items-center">
                          <Text style={styles.reviewerName} numberOfLines={1}>
                            {rev.clientName}
                          </Text>
                          <Ionicons
                            name="checkmark-circle"
                            size={13}
                            color={colors.brand.royal}
                            style={{ marginLeft: 4 }}
                          />
                        </View>
                        <Text style={styles.reviewMeta} numberOfLines={1}>
                          {rev.serviceTitle} • {rev.createdAt}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.reviewStarBadge}>
                      <Ionicons name="star" size={11} color="#FFFFFF" />
                      <Text style={styles.reviewStarText}>
                        {Number(rev.rating).toFixed(1)}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.reviewComment}>{rev.comment}</Text>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.reviewEmptyCard}>
              <Ionicons
                name="chatbox-ellipses-outline"
                size={24}
                color={colors.brand.royal}
              />
              <Text style={styles.reviewEmptyTitle}>No verified reviews yet</Text>
              <Text style={styles.reviewEmptySub}>
                Completed bookings reviewed by clients will appear here.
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
          <View>
            <Text style={styles.bottomPriceEyebrow}>Starting Price</Text>
            <Text style={styles.bottomPriceValue}>
              {artisan.hourlyRate}
              <Text style={styles.bottomPriceUnit}> / job</Text>
            </Text>
          </View>

          <Pressable
            onPress={() => {
              triggerLightHaptic();
              playMotionSound("tap");
              setShowSchedule(true);
            }}
            style={styles.bottomArrowOrb}
          >
            <ExpoLinearGradient
              colors={[...gradients.glossyBlue]}
              start={{ x: 0.1, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <Ionicons name="arrow-forward" size={22} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      <SafetyToolkitModal
        visible={showSafety}
        artisanName={artisan.name}
        securityPin="4921"
        onClose={() => setShowSafety(false)}
      />

      {/* Booking Flow Modals */}
      <ScheduleBookingModal
        visible={showSchedule}
        artisan={artisan}
        defaultAddress={savedAddress || "12 Freedom Street, Abuja"}
        onClose={() => setShowSchedule(false)}
        onProceedToSummary={(data) => {
          setShowSchedule(false);
          setSummaryData(data);
        }}
      />

      <BookingSummaryModal
        visible={!!summaryData}
        data={summaryData}
        onClose={() => setSummaryData(null)}
        onBookingConfirmed={() => {
          setSummaryData(null);
          setCelebrateTick((t) => t + 1);
          showIsland({
            title: "Booking Confirmed!",
            subtitle: `${artisan.name} is on the way`,
            avatar: artisan.avatarSource,
            tone: "reward",
          });
          router.push(`/booking-tracking/${artisan.id}` as any);
        }}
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
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    paddingTop: 22,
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
