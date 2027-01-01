import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  GlossyBackdrop,
  GlossyButton,
  GlossyCard,
  GlossyCheckbox,
  GlossyInput,
  GlossySelectDropdown,
} from "../components/motion";
import { images } from "../constants/images";
import { colors, shadows } from "../constants/theme";
import { useMarketplace } from "../context/MarketplaceContext";
import { ARTISAN_JOB_REQUESTS, type ArtisanJobRequest } from "../data/artisans";
import { useJobPostings } from "../hooks/useJobPostings";
import { resolveMediaUrl } from "../lib/apiClient";
import { triggerLightHaptic, triggerSelectionHaptic } from "../motion/haptics";
import { playMotionSound } from "../motion/sounds";

const SORT_OPTIONS = [
  {
    id: "nearest",
    label: "Nearest First",
    subtitle: "Shortest travel distance",
    icon: "location-outline" as const,
  },
  {
    id: "highest_pay",
    label: "Highest Budget First",
    subtitle: "Best-paying verified leads",
    icon: "cash-outline" as const,
  },
  {
    id: "recent",
    label: "Most Recent",
    subtitle: "Newly posted customer jobs",
    icon: "time-outline" as const,
  },
];

const TRADE_OPTIONS = [
  { id: "all", label: "All Trades", subtitle: "Every open job category", icon: "grid-outline" as const },
  { id: "plumbing", label: "Plumbing", subtitle: "Pipes, sinks & leaks", icon: "water-outline" as const },
  { id: "electrical", label: "Electrical", subtitle: "Wiring, fans & inverters", icon: "flash-outline" as const },
  { id: "carpentry", label: "Carpentry & Tiling", subtitle: "Woodwork, doors & tiles", icon: "hammer-outline" as const },
];

export default function AvailableJobsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    role,
    isAuthenticated,
    isArtisanVerified,
    appliedJobIds,
    coords,
    openPendingApprovalModal,
  } = useMarketplace();

  const isApprovalLocked =
    isAuthenticated && role === "artisan" && !isArtisanVerified;

  const livePostingsQuery = useJobPostings(
    { lat: coords.lat, lon: coords.lon },
    isAuthenticated && !isApprovalLocked
  );

  useEffect(() => {
    if (isApprovalLocked) {
      openPendingApprovalModal(
        "You cannot browse or apply for available jobs until an admin approves your application."
      );
    }
  }, [isApprovalLocked, openPendingApprovalModal]);

  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("nearest");
  const [tradeFilter, setTradeFilter] = useState("all");
  const [verifiedOnly, setVerifiedOnly] = useState(true);
  const [highPayOnly, setHighPayOnly] = useState(false);

  const sourceJobs: (ArtisanJobRequest & { isQuoted?: boolean; quotesCount?: number })[] = useMemo(() => {
    if (isAuthenticated && livePostingsQuery.data) {
      return livePostingsQuery.data.map((jp) => {
        const photoUrl = jp.photos?.[0] ? resolveMediaUrl(jp.photos[0]) : null;
        return {
          id: jp.id,
          title: jp.title,
          distance: jp.distance || "Nearby",
          serviceType: jp.trade,
          budget: `₦${jp.budgetMin.toLocaleString()} – ₦${jp.budgetMax.toLocaleString()}`,
          budgetNumeric: jp.budgetMax,
          postedAgo: new Date(jp.createdAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          }),
          image: photoUrl ? { uri: photoUrl } : images.featuredSinkPipes,
          detailImage: photoUrl ? { uri: photoUrl } : images.featuredSinkPipes,
          description: jp.description,
          client: {
            name: jp.clientName,
            rating: 4.9,
            reviews: 1,
            avatar: images.onboardingCleaner,
          },
          requirements: jp.requirements,
          isQuoted: jp.hasSubmittedQuote,
          quotesCount: jp.quotesCount,
        };
      });
    }
    return ARTISAN_JOB_REQUESTS;
  }, [isAuthenticated, livePostingsQuery.data]);

  const filteredJobs = useMemo(() => {
    return sourceJobs.filter((job) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        job.title.toLowerCase().includes(q) ||
        job.serviceType.toLowerCase().includes(q) ||
        job.client.name.toLowerCase().includes(q);
      const matchesTrade =
        tradeFilter === "all" ||
        job.serviceType.toLowerCase().includes(tradeFilter) ||
        job.title.toLowerCase().includes(tradeFilter);
      const matchesHighPay = !highPayOnly || job.budgetNumeric >= 15000;
      const matchesVerified = !verifiedOnly || job.client.rating >= 4.5;
      return matchesSearch && matchesTrade && matchesHighPay && matchesVerified;
    }).sort((a, b) => {
      if (sortBy === "highest_pay") return b.budgetNumeric - a.budgetNumeric;
      if (sortBy === "nearest") {
        return (parseFloat(a.distance) || 0) - (parseFloat(b.distance) || 0);
      }
      return 0;
    });
  }, [highPayOnly, searchQuery, sortBy, sourceJobs, tradeFilter, verifiedOnly]);

  return (
    <View style={styles.root}>
      <GlossyBackdrop variant="app" />

      {/* Top Header */}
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
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={styles.headerEyebrow}>ARTISAN DISPATCH BOARD</Text>
          <Text style={styles.headerTitle}>Available Jobs</Text>
        </View>

        <View style={styles.countBadge}>
          <Text style={styles.countText}>
            {isApprovalLocked ? "0" : filteredJobs.length}
          </Text>
        </View>
      </View>

      {isApprovalLocked ? (
        <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 20 }}>
          <GlossyCard
            variant="white"
            borderRadius={26}
            contentStyle={styles.emptyBox}
          >
            <View style={styles.emptyIcon}>
              <Ionicons
                name="lock-closed"
                size={28}
                color={colors.brand.royal}
              />
            </View>
            <Text style={styles.emptyTitle}>Pending Admin Approval</Text>
            <Text style={styles.emptySub}>
              Our admin team is yet to approve your artisan application. Browsing
              and applying for jobs will unlock as soon as you&apos;re approved.
            </Text>
            <GlossyButton
              title="View Approval Notice"
              variant="blue"
              size="md"
              onPress={() => openPendingApprovalModal()}
              style={{ marginTop: 16 }}
            />
            <GlossyButton
              title="Back to Dashboard"
              variant="whiteBlue"
              size="sm"
              onPress={() => router.replace("/(tabs)?role=artisan" as any)}
              style={{ marginTop: 10 }}
            />
          </GlossyCard>
        </View>
      ) : (
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 24, 34) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Search Input Field */}
        <GlossyInput
          leftIcon="search-outline"
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by job, trade, or client..."
          rightElement={
            searchQuery.length > 0 ? (
              <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={colors.brand.muted} />
              </Pressable>
            ) : null
          }
        />

        {/* Dropdowns: Sort & Category */}
        <GlossySelectDropdown
          label="Sort Leads By"
          selectedId={sortBy}
          onSelect={setSortBy}
          options={SORT_OPTIONS}
        />

        <GlossySelectDropdown
          label="Trade Category"
          selectedId={tradeFilter}
          onSelect={setTradeFilter}
          options={TRADE_OPTIONS}
        />

        {/* Quick Filter Checkboxes */}
        <View style={styles.checkRow}>
          <GlossyCheckbox
            label="Verified Clients Only (4.5★+)"
            checked={verifiedOnly}
            onToggle={setVerifiedOnly}
          />
          <GlossyCheckbox
            label="High-Pay Jobs Only (₦15,000+)"
            checked={highPayOnly}
            onToggle={setHighPayOnly}
          />
        </View>

        {/* Results */}
        <Text style={styles.resultsHeading}>
          Open Requests ({filteredJobs.length})
        </Text>

        {isAuthenticated &&
        livePostingsQuery.isLoading &&
        sourceJobs.length === 0 ? (
          <GlossyCard variant="white" borderRadius={26} contentStyle={styles.emptyBox}>
            <ActivityIndicator size="large" color={colors.brand.royal} />
            <Text style={[styles.emptySub, { marginTop: 12 }]}>
              Loading open job requests near you...
            </Text>
          </GlossyCard>
        ) : filteredJobs.length === 0 ? (
          <GlossyCard variant="white" borderRadius={26} contentStyle={styles.emptyBox}>
            <View style={styles.emptyIcon}>
              <Ionicons name="briefcase-outline" size={28} color={colors.brand.royal} />
            </View>
            <Text style={styles.emptyTitle}>No matching jobs found</Text>
            <Text style={styles.emptySub}>
              Try widening your trade filter or clearing the high-pay toggle.
            </Text>
            <GlossyButton
              title="Reset Filters"
              variant="whiteBlue"
              size="sm"
              onPress={() => {
                triggerSelectionHaptic();
                setSearchQuery("");
                setTradeFilter("all");
                setHighPayOnly(false);
              }}
              style={{ marginTop: 14 }}
            />
          </GlossyCard>
        ) : (
          filteredJobs.map((job, idx) => {
            const isApplied =
              job.isQuoted ?? appliedJobIds.includes(job.id);
            return (
              <Animated.View
                key={job.id}
                entering={FadeInDown.delay(idx * 45).duration(260)}
              >
                <GlossyCard
                  variant="white"
                  borderRadius={26}
                  onPress={() => {
                    playMotionSound("whoosh");
                    router.push(`/job/${job.id}` as any);
                  }}
                  style={{ marginBottom: 13 }}
                  contentStyle={styles.jobCardBody}
                >
                  <View style={styles.jobTopRow}>
                    <Image
                      source={job.image}
                      style={styles.jobImg}
                      resizeMode="cover"
                    />
                    <View style={{ flex: 1, marginLeft: 13 }}>
                      <View style={styles.jobTitleRow}>
                        <Text style={styles.jobTitle} numberOfLines={1}>
                          {job.title}
                        </Text>
                      </View>
                      <Text style={styles.jobBudget} numberOfLines={1}>
                        {job.budget}
                      </Text>
                      <Text style={styles.jobDistance} numberOfLines={1}>
                        {job.distance} • {job.postedAgo}
                      </Text>
                      <View style={styles.clientMiniRow}>
                        <Image
                          source={job.client.avatar}
                          style={styles.clientMiniAvatar}
                          resizeMode="cover"
                        />
                        <Text style={styles.clientMiniText} numberOfLines={1}>
                          {job.client.name} • ★ {job.client.rating}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.jobFooterRow}>
                    <View style={styles.escrowTag}>
                      <Ionicons
                        name="shield-checkmark"
                        size={12}
                        color={colors.brand.royal}
                      />
                      <Text style={styles.escrowTagText}>Payment Secured</Text>
                    </View>

                    <View
                      style={[
                        styles.applyPill,
                        isApplied && styles.applyPillDone,
                      ]}
                    >
                      <Text
                        style={[
                          styles.applyPillText,
                          isApplied && { color: colors.brand.royal },
                        ]}
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.15}
                      >
                        {isApplied
                          ? isAuthenticated
                            ? "Quoted ✓"
                            : "Applied ✓"
                          : isAuthenticated
                            ? "Send Quote →"
                            : "View & Apply →"}
                      </Text>
                    </View>
                  </View>
                </GlossyCard>
              </Animated.View>
            );
          })
        )}
      </ScrollView>
      )}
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
  backBtn: {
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
    fontSize: 10,
    letterSpacing: 0.9,
    color: colors.brand.royal,
  },
  headerTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    color: colors.brand.ink,
  },
  countBadge: {
    minWidth: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brand.royal,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    ...shadows.blueGlow,
  },
  countText: {
    fontFamily: "Poppins-Bold",
    fontSize: 13,
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  checkRow: {
    gap: 9,
    marginBottom: 18,
  },
  resultsHeading: {
    fontFamily: "Poppins-Bold",
    fontSize: 15.5,
    color: colors.brand.ink,
    marginBottom: 12,
  },
  jobCardBody: {
    padding: 15,
  },
  jobTopRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  jobImg: {
    width: 76,
    height: 76,
    borderRadius: 20,
    borderCurve: "continuous",
    backgroundColor: colors.brand.iceTint,
  },
  jobTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  jobTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
    flex: 1,
  },
  jobBudget: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.royal,
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  jobDistance: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  clientMiniRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
  },
  clientMiniAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginRight: 6,
  },
  clientMiniText: {
    fontFamily: "Poppins-Medium",
    fontSize: 11.5,
    color: colors.brand.slate,
    flex: 1,
  },
  jobFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 13,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(22, 100, 246, 0.08)",
  },
  escrowTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.brand.iceTint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  escrowTagText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: colors.brand.royal,
  },
  applyPill: {
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 15,
    paddingVertical: 7,
    borderRadius: 999,
    ...shadows.blueGlow,
  },
  applyPillDone: {
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStrokeStrong,
    shadowOpacity: 0,
    elevation: 0,
  },
  applyPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: "#FFFFFF",
  },
  emptyBox: {
    alignItems: "center",
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: colors.brand.ink,
  },
  emptySub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
    textAlign: "center",
    marginTop: 4,
  },
});
