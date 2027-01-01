import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { images } from "../../constants/images";
import { colors, gradients, shadows } from "../../constants/theme";
import { AppNotification, useMarketplace } from "../../context/MarketplaceContext";
import { ARTISAN_JOB_REQUESTS, ARTISANS, ArtisanJobRequest } from "../../data/artisans";
import {
  useArtisanOffers,
  useRespondToOfferMutation,
} from "../../hooks/useBookings";
import { useJobPostings } from "../../hooks/useJobPostings";
import { useSavedItems } from "../../hooks/useSavedItems";
import { resolveMediaUrl } from "../../lib/apiClient";
import { useDynamicIsland } from "../../motion/DynamicIslandContext";
import { triggerLightHaptic, triggerSelectionHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import {
  CustomQuoteModal,
  DEFAULT_SMART_FILTERS,
  JobLeadDetailsModal,
  NotificationDetailModal,
  NotificationPreferencesModal,
  SmartFilterModal,
  SmartFilterState,
  WithdrawFundsModal,
} from "../modals";
import {
  CelebrationBurst,
  GlossyButton,
  GlossyCard,
  GlossyTopDrawer,
  TopDrawerNotificationItem,
} from "../motion";

interface ArtisanHomeViewProps {
  artisanName: string;
  locationTitle?: string;
  onEditLocation?: () => void;
  onSwitchRole: (nextRole: "customer" | "artisan") => void;
}

const LEAD_FILTERS = ["See All", "Urgent", "High Pay", "Nearby", "Scheduled"] as const;

export function ArtisanHomeView({
  locationTitle,
  onEditLocation,
  onSwitchRole,
}: ArtisanHomeViewProps) {
  const { showIsland } = useDynamicIsland();
  const {
    isAuthenticated,
    isArtisanVerified,
    artisanProfile,
    artisanBalance,
    userAvatar,
    coords,
    appliedJobIds,
    applyToJobLead,
    bookings,
    updateBookingStatusAsync,
    toggleArtisanOnline,
    isTogglingOnline,
    notifications,
    clearAllNotifications,
    dismissNotification,
    markNotificationRead,
    openPendingApprovalModal,
  } = useMarketplace();

  const isApprovalLocked = isAuthenticated && !isArtisanVerified;
  const artisanOffersQuery = useArtisanOffers(
    isAuthenticated && !isApprovalLocked
  );
  const respondOfferMutation = useRespondToOfferMutation();
  const livePostingsQuery = useJobPostings(
    { lat: coords.lat, lon: coords.lon },
    isAuthenticated && !isApprovalLocked
  );
  const activeDispatchOffers = artisanOffersQuery.data ?? [];

  const upcomingBookings = useMemo(
    () => bookings.filter((b) => b.tab === "Upcoming"),
    [bookings]
  );
  const nextUpcomingBooking = upcomingBookings[0] ?? null;
  const pendingLiveBookings = useMemo(
    () =>
      isAuthenticated
        ? bookings.filter((b) => b.isLiveApi && b.status === "Pending")
        : [],
    [bookings, isAuthenticated]
  );

  const countdownDigits = useMemo(() => {
    if (!nextUpcomingBooking?.scheduledStartAt) {
      return { h1: "0", h2: "0", m1: "1", m2: "5" };
    }
    const diffMs = Math.max(
      0,
      new Date(nextUpcomingBooking.scheduledStartAt).getTime() - Date.now()
    );
    const totalMins = Math.floor(diffMs / 60_000);
    const hours = Math.min(99, Math.floor(totalMins / 60));
    const mins = totalMins % 60;
    const hStr = String(hours).padStart(2, "0");
    const mStr = String(mins).padStart(2, "0");
    return { h1: hStr[0], h2: hStr[1], m1: mStr[0], m2: mStr[1] };
  }, [nextUpcomingBooking?.scheduledStartAt]);

  const isArtisanOnline =
    isArtisanVerified && artisanProfile ? artisanProfile.isOnline : false;

  const handleToggleOnline = async () => {
    triggerSelectionHaptic();
    const nextOnline = !isArtisanOnline;
    if (!isAuthenticated) {
      showIsland({
        title: nextOnline ? "You're Online" : "You're Offline",
        subtitle: "Sign in as an Artisan to sync live availability",
        tone: "info",
      });
      return;
    }

    if (nextOnline && !isArtisanVerified) {
      openPendingApprovalModal(
        "You cannot go online until an admin approves your artisan application."
      );
      return;
    }

    try {
      await toggleArtisanOnline(nextOnline);
      showIsland({
        title: nextOnline ? "Online for Dispatch" : "Paused Availability",
        subtitle: nextOnline
          ? "Customers nearby can now book you"
          : "You won't receive new dispatch requests",
        tone: nextOnline ? "success" : "info",
      });
    } catch (err) {
      showIsland({
        title: "Availability Update Failed",
        subtitle: err instanceof Error ? err.message : "Could not update status",
        tone: "warning",
      });
    }
  };
  const { isJobSaved, toggleSavedJob } = useSavedItems();

  const [leadFilter, setLeadFilter] = useState<(typeof LEAD_FILTERS)[number]>("See All");
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<SmartFilterState>(DEFAULT_SMART_FILTERS);
  const [selectedJob, setSelectedJob] = useState<ArtisanJobRequest | null>(null);
  const [quotingJob, setQuotingJob] = useState<ArtisanJobRequest | null>(null);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState<AppNotification | null>(
    null
  );
  const [showNotifPrefs, setShowNotifPrefs] = useState(false);
  const [celebrateTick, setCelebrateTick] = useState(0);

  const drawerItems: TopDrawerNotificationItem[] = useMemo(
    () =>
      notifications.map((n) => ({
        id: n.id,
        title: n.title,
        subtitle: n.subtitle,
        timeGroup: n.timeGroup,
        icon: n.icon,
        amountBadge: n.amountBadge,
        actionLabel: n.actionLabel,
        onAction: n.route
          ? () => {
              setShowNotifDrawer(false);
              markNotificationRead(n.id);
              router.push(n.route as any);
            }
          : undefined,
      })),
    [markNotificationRead, notifications]
  );

  const sourceLeads: (ArtisanJobRequest & { isQuoted?: boolean })[] = useMemo(() => {
    if (isAuthenticated && livePostingsQuery.data) {
      return livePostingsQuery.data.map((jp) => {
        const photoUrl = jp.photos?.[0] ? resolveMediaUrl(jp.photos[0]) : null;
        return {
          id: jp.id,
          title: jp.title,
          distance: jp.distance || "Nearby",
          serviceType: jp.trade,
          budget: `₦${jp.budgetMin.toLocaleString()}–₦${jp.budgetMax.toLocaleString()}`,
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
        };
      });
    }
    return ARTISAN_JOB_REQUESTS;
  }, [isAuthenticated, livePostingsQuery.data]);

  const hasActiveLeadFilter =
    leadFilter !== "See All" ||
    searchQuery.trim().length > 0 ||
    filters.maxDistanceKm !== DEFAULT_SMART_FILTERS.maxDistanceKm ||
    filters.maxBudget !== DEFAULT_SMART_FILTERS.maxBudget ||
    filters.minRating !== DEFAULT_SMART_FILTERS.minRating;

  const resetLeadFilters = () => {
    triggerSelectionHaptic();
    setLeadFilter("See All");
    setSearchQuery("");
    setFilters(DEFAULT_SMART_FILTERS);
  };

  const filteredLeads = useMemo(() => {
    return sourceLeads.filter((job) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        job.title.toLowerCase().includes(q) ||
        job.serviceType.toLowerCase().includes(q) ||
        job.client.name.toLowerCase().includes(q);
      const distKm = parseFloat(job.distance);
      const hasNumericDist = Number.isFinite(distKm);
      const matchesTab =
        leadFilter === "See All" ||
        (leadFilter === "High Pay" && job.budgetNumeric >= 15000) ||
        (leadFilter === "Nearby" && (!hasNumericDist || distKm <= 2.5)) ||
        leadFilter === "Urgent" ||
        leadFilter === "Scheduled";
      const matchesSmartDistance =
        filters.maxDistanceKm === DEFAULT_SMART_FILTERS.maxDistanceKm ||
        !hasNumericDist ||
        distKm <= filters.maxDistanceKm;
      const matchesSmartBudget =
        filters.maxBudget === DEFAULT_SMART_FILTERS.maxBudget ||
        job.budgetNumeric <= filters.maxBudget;
      const matchesSmartRating =
        filters.minRating === DEFAULT_SMART_FILTERS.minRating ||
        job.client.rating >= filters.minRating;
      return (
        matchesSearch &&
        matchesTab &&
        matchesSmartDistance &&
        matchesSmartBudget &&
        matchesSmartRating
      );
    });
  }, [
    filters.maxBudget,
    filters.maxDistanceKm,
    filters.minRating,
    leadFilter,
    searchQuery,
    sourceLeads,
  ]);

  const unreadCount = notifications.filter((n) => n.timeGroup === "new").length;

  const handleApplyJob = (job: ArtisanJobRequest) => {
    if (isApprovalLocked) {
      setSelectedJob(null);
      openPendingApprovalModal(
        "You cannot apply for jobs until an admin approves your artisan application."
      );
      return;
    }
    applyToJobLead(job.id, job.title, job.budgetNumeric, job.client.name);
    setSelectedJob(null);
    setCelebrateTick((t) => t + 1);
    showIsland({
      title: "Application Sent!",
      subtitle: job.title,
      badgeText: job.budget,
      tone: "reward",
    });
  };

  return (
    <View style={styles.container}>
      <CelebrationBurst triggerKey={celebrateTick} />

      {/* ============================================================
          1. TOP HEADER BAR (Matches Reference Image 2 Left)
          Avatar Left · My Location Center · Bell Right
         ============================================================ */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => {
            triggerLightHaptic();
            playMotionSound("tap");
            router.push("/(tabs)/account");
          }}
          style={styles.avatarRing}
        >
          <LinearGradient
            colors={[...gradients.glossyBlue]}
            style={StyleSheet.absoluteFill}
          />
          {userAvatar ? (
            <Image
              source={{ uri: userAvatar }}
              style={styles.avatarImg}
              resizeMode="cover"
            />
          ) : (
            <Ionicons name="person" size={20} color="#FFFFFF" />
          )}
        </Pressable>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            playMotionSound("tap");
            onEditLocation?.();
          }}
          style={styles.locationCenter}
        >
          <View className="flex-row items-center">
            <Text style={styles.locationEyebrow}>My Work Base</Text>
            <Ionicons
              name="chevron-down"
              size={12}
              color={colors.brand.slate}
              style={{ marginLeft: 3 }}
            />
          </View>
          <View style={styles.locationValueRow}>
            <Ionicons name="location" size={14} color={colors.brand.royal} />
            <Text style={styles.locationValue} numberOfLines={1}>
              {locationTitle || "Wuye, Abuja (5 km)"}
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            setShowNotifDrawer(true);
          }}
          style={styles.bellCircle}
        >
          <Ionicons
            name="notifications-outline"
            size={20}
            color={colors.brand.ink}
          />
          {unreadCount > 0 ? <View style={styles.bellDot} /> : null}
        </Pressable>
      </View>

      {/* Live KYC Verification Banner for Authenticated Artisans */}
      {isApprovalLocked ? (
        <GlossyCard
          variant="white"
          borderRadius={20}
          style={{ marginBottom: 12 }}
          contentStyle={{ padding: 14 }}
          onPress={() => openPendingApprovalModal()}
        >
          <View className="flex-row items-center">
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor:
                  artisanProfile?.kycStatus === "rejected" ||
                  artisanProfile?.kycStatus === "resubmission_required"
                    ? "#FEE2E2"
                    : "#EBF4FF",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 10,
              }}
            >
              <Ionicons
                name={
                  artisanProfile?.kycStatus === "rejected" ||
                  artisanProfile?.kycStatus === "resubmission_required"
                    ? "alert-circle"
                    : "time-outline"
                }
                size={20}
                color={
                  artisanProfile?.kycStatus === "rejected" ||
                  artisanProfile?.kycStatus === "resubmission_required"
                    ? "#DC2626"
                    : colors.brand.royal
                }
              />
            </View>
            <View className="flex-1">
              <Text
                style={{
                  fontFamily: "Poppins-Bold",
                  fontSize: 13.5,
                  color: colors.brand.ink,
                }}
              >
                {artisanProfile?.kycStatus === "rejected" ||
                artisanProfile?.kycStatus === "resubmission_required"
                  ? "Application Needs Update"
                  : "Pending Admin Approval"}
              </Text>
              <Text
                style={{
                  fontFamily: "Poppins-Regular",
                  fontSize: 12,
                  color: colors.brand.slate,
                }}
                numberOfLines={2}
              >
                {artisanProfile?.kycStatus === "rejected" ||
                artisanProfile?.kycStatus === "resubmission_required"
                  ? artisanProfile?.kycRejectionReason ||
                    "Tap to update your verification documents."
                  : "Admin is yet to approve your application. Jobs are locked until approved."}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.brand.slate}
            />
          </View>
        </GlossyCard>
      ) : null}

      {/* Quick Utility Strip: Availability · Earnings · Withdraw · Client Mode */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.utilityStrip}
        style={styles.utilityScroll}
      >
        <Pressable
          disabled={isTogglingOnline}
          onPress={handleToggleOnline}
          style={[
            styles.utilityChip,
            {
              backgroundColor: isArtisanOnline ? colors.brand.royal : "#FFFFFF",
              borderColor: isArtisanOnline
                ? colors.brand.royal
                : colors.brand.glassStrokeStrong,
            },
          ]}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: isArtisanOnline ? "#FFFFFF" : colors.brand.muted,
              marginRight: 6,
            }}
          />
          <Text
            style={[
              styles.utilityChipText,
              { color: isArtisanOnline ? "#FFFFFF" : colors.brand.ink },
            ]}
          >
            {isTogglingOnline
              ? "Updating..."
              : isArtisanOnline
                ? "Online"
                : "Offline"}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            playMotionSound("tap");
            router.push("/(tabs)/market");
          }}
          style={styles.utilityChipBlue}
        >
          <Ionicons name="wallet" size={13} color="#FFFFFF" />
          <Text style={styles.utilityChipBlueText}>
            Earnings • ₦{artisanBalance.toLocaleString()}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            playMotionSound("tap");
            router.push("/reviews" as any);
          }}
          style={styles.utilityChip}
        >
          <Ionicons name="star" size={13} color={colors.brand.royal} />
          <Text style={styles.utilityChipText}>
            {(artisanProfile?.rating ?? 5.0).toFixed(1)}★ (
            {artisanProfile?.reviewsCount ?? 0})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            playMotionSound("tap");
            if (isAuthenticated) {
              router.push("/(tabs)/market");
            } else {
              setShowWithdrawModal(true);
            }
          }}
          style={styles.utilityChip}
        >
          <Ionicons name="cash-outline" size={13} color={colors.brand.royal} />
          <Text style={styles.utilityChipText}>
            {isAuthenticated ? "Payouts" : "Withdraw"}
          </Text>
        </Pressable>

        {!isAuthenticated ? (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              playMotionSound("tick");
              onSwitchRole("customer");
            }}
            style={styles.utilityChip}
          >
            <Ionicons
              name="swap-horizontal"
              size={13}
              color={colors.brand.royal}
            />
            <Text style={styles.utilityChipText}>Client View</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {isApprovalLocked ? (
        /* ============================================================
           LOCKED JOB BOARD PLACEHOLDER UNTIL ADMIN APPROVES
           ============================================================ */
        <GlossyCard
          variant="white"
          borderRadius={26}
          style={{ marginTop: 4, marginBottom: 18 }}
          contentStyle={{ padding: 20 }}
        >
          <View style={{ alignItems: "center", marginBottom: 14 }}>
            <LinearGradient
              colors={[...gradients.glossyBlue]}
              style={{
                width: 60,
                height: 60,
                borderRadius: 30,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 12,
                ...shadows.blueGlow,
              }}
            >
              <Ionicons name="lock-closed" size={26} color="#FFFFFF" />
            </LinearGradient>
            <Text
              style={{
                fontFamily: "Poppins-Bold",
                fontSize: 17,
                color: colors.brand.ink,
                textAlign: "center",
              }}
            >
              Job Browsing Locked
            </Text>
            <Text
              style={{
                fontFamily: "Poppins-Regular",
                fontSize: 13,
                lineHeight: 20,
                color: colors.brand.slate,
                textAlign: "center",
                marginTop: 4,
              }}
            >
              Your artisan application has been submitted and is waiting for
              admin approval. You cannot browse or apply for jobs until approved.
            </Text>
          </View>

          <GlossyButton
            title="View Approval Notice"
            variant="blue"
            size="md"
            rightIcon="notifications-outline"
            onPress={() => openPendingApprovalModal()}
            style={{ marginBottom: 10 }}
          />
          <GlossyButton
            title="Check Verification Checklist"
            variant="whiteBlue"
            size="sm"
            rightIcon="chevron-forward"
            onPress={() => router.push("/artisan-status" as any)}
          />
        </GlossyCard>
      ) : (
        <>
      {/* ============================================================
          2. NEXT JOB COUNTDOWN REMINDER CARD (Live Upcoming Booking)
         ============================================================ */}
      {nextUpcomingBooking ? (
        <Pressable
          onPress={() => {
            playMotionSound("whoosh");
            router.push(`/job/${encodeURIComponent(nextUpcomingBooking.id)}` as any);
          }}
          style={styles.reminderCard}
        >
          <LinearGradient
            colors={["#DCEBFF", "#EEF6FF", "#F8FBFF"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />

          <View className="flex-row items-center flex-1 mr-3">
            <LinearGradient
              colors={[...gradients.glossyBlue]}
              style={styles.reminderIconCircle}
            >
              <Ionicons name="alarm-outline" size={20} color="#FFFFFF" />
            </LinearGradient>
            <View className="flex-1">
              <Text style={styles.reminderEyebrow}>
                Next Job • {nextUpcomingBooking.status}
              </Text>
              <Text style={styles.reminderTitle} numberOfLines={1}>
                {nextUpcomingBooking.service} • {nextUpcomingBooking.dateTime}
              </Text>
            </View>
          </View>

          {/* Live Flip-Clock Countdown (HH:MM) */}
          <View className="flex-row items-center gap-1">
            {[countdownDigits.h1, countdownDigits.h2].map((d, i) => (
              <View key={`h-${i}`} style={styles.clockDigit}>
                <Text style={styles.clockDigitText}>{d}</Text>
              </View>
            ))}
            <Text style={styles.clockColon}>:</Text>
            {[countdownDigits.m1, countdownDigits.m2].map((d, i) => (
              <View key={`m-${i}`} style={styles.clockDigit}>
                <Text style={styles.clockDigitText}>{d}</Text>
              </View>
            ))}
          </View>
        </Pressable>
      ) : null}

      {/* ============================================================
          2A. LIVE EXCLUSIVE DISPATCH OFFERS (Phase 2 Offer Cascade)
         ============================================================ */}
      {activeDispatchOffers.length > 0 ? (
        <View style={{ marginBottom: 16 }}>
          {activeDispatchOffers.map((offer) => (
            <GlossyCard
              key={offer.id}
              variant="ice"
              borderRadius={24}
              style={{ marginBottom: 10, borderColor: colors.brand.royal }}
              contentStyle={{ padding: 15 }}
            >
              <View className="flex-row items-center justify-between mb-1">
                <Text
                  style={{
                    fontFamily: "Poppins-Bold",
                    fontSize: 11,
                    color: colors.brand.royal,
                    letterSpacing: 0.6,
                  }}
                >
                  INSTANT DISPATCH OFFER • {offer.distanceKm.toFixed(1)} km
                </Text>
                <Text style={styles.latestPrice}>
                  ₦{(offer.booking?.agreedAmount ?? 0).toLocaleString()}
                </Text>
              </View>
              <Text style={styles.latestTitle}>
                {offer.booking?.serviceTitle || "Express Dispatch"}
              </Text>
              <Text style={styles.latestLoc} numberOfLines={2}>
                {offer.booking?.clientName} • {offer.booking?.address}
              </Text>
              <View className="flex-row gap-2 mt-3">
                <View style={{ flex: 1 }}>
                  <GlossyButton
                    title="Accept Now"
                    variant="blue"
                    size="sm"
                    loading={respondOfferMutation.isPending}
                    onPress={async () => {
                      try {
                        await respondOfferMutation.mutateAsync({
                          offerId: offer.id,
                          action: "accept",
                        });
                        setCelebrateTick((t) => t + 1);
                        showIsland({
                          title: "Dispatch Accepted!",
                          subtitle: "Client notified to fund escrow now",
                          tone: "reward",
                        });
                      } catch (err) {
                        showIsland({
                          title: "Offer Expired",
                          subtitle:
                            err instanceof Error
                              ? err.message
                              : "This offer was already reassigned.",
                          tone: "warning",
                        });
                      }
                    }}
                  />
                </View>
                <View style={{ flex: 0.65 }}>
                  <GlossyButton
                    title="Pass"
                    variant="whiteBlue"
                    size="sm"
                    onPress={async () => {
                      await respondOfferMutation
                        .mutateAsync({ offerId: offer.id, action: "decline" })
                        .catch(() => {});
                      showIsland({
                        title: "Offer Passed",
                        subtitle: "Cascaded to next available pro",
                        tone: "info",
                      });
                    }}
                  />
                </View>
              </View>
            </GlossyCard>
          ))}
        </View>
      ) : null}

      {/* ============================================================
          2B. LIVE INCOMING BOOKING REQUESTS (Authenticated Artisans)
         ============================================================ */}
      {pendingLiveBookings.length > 0 ? (
        <View style={{ marginBottom: 18 }}>
          <View className="flex-row items-center justify-between mb-2.5">
            <Text style={styles.sectionTitle}>
              Incoming Requests ({pendingLiveBookings.length})
            </Text>
            <Pressable onPress={() => router.push("/(tabs)/jobs")}>
              <Text style={styles.seeAllText}>Bookings »</Text>
            </Pressable>
          </View>
          {pendingLiveBookings.slice(0, 3).map((bk) => (
            <GlossyCard
              key={bk.id}
              variant="white"
              borderRadius={22}
              style={{ marginBottom: 10 }}
              contentStyle={{ padding: 14 }}
              onPress={() => router.push(`/job/${encodeURIComponent(bk.id)}` as any)}
            >
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-1 mr-2">
                  <Text style={styles.latestTitle} numberOfLines={1}>
                    {bk.service}
                  </Text>
                  <Text style={styles.latestLoc} numberOfLines={1}>
                    {bk.clientName} • {bk.dateTime}
                  </Text>
                </View>
                <Text style={styles.latestPrice}>{bk.price}</Text>
              </View>
              <View className="flex-row gap-2 mt-1">
                <View style={{ flex: 1 }}>
                  <GlossyButton
                    title="Accept Booking"
                    variant="blue"
                    size="sm"
                    onPress={async () => {
                      try {
                        await updateBookingStatusAsync(bk.id, "Confirmed");
                        setCelebrateTick((t) => t + 1);
                        showIsland({
                          title: "Booking Accepted!",
                          subtitle: `${bk.service} confirmed for ${bk.clientName}`,
                          tone: "reward",
                        });
                      } catch (err) {
                        showIsland({
                          title: "Accept Failed",
                          subtitle:
                            err instanceof Error
                              ? err.message
                              : "Could not accept booking.",
                          tone: "warning",
                        });
                      }
                    }}
                  />
                </View>
                <View style={{ flex: 0.7 }}>
                  <GlossyButton
                    title="Details"
                    variant="whiteBlue"
                    size="sm"
                    onPress={() =>
                      router.push(`/job/${encodeURIComponent(bk.id)}` as any)
                    }
                  />
                </View>
              </View>
            </GlossyCard>
          ))}
        </View>
      ) : null}

      {/* ============================================================
          3. SEARCH BAR + HORIZONTAL FILTER PILLS (Image 2 Left)
         ============================================================ */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={19} color={colors.brand.slate} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search nearby job leads..."
          placeholderTextColor="#89A3C4"
          className="flex-1 ml-2.5 text-[13.5px] text-[#071A38] h-full"
          style={{ fontFamily: "Poppins-Regular" }}
        />
        <Pressable
          onPress={() => {
            playMotionSound("tap");
            setShowFilterModal(true);
          }}
          style={styles.filterBtn}
        >
          <Ionicons
            name="options-outline"
            size={18}
            color={colors.brand.royal}
          />
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterPillsRow}
        style={styles.filterPillsScroll}
      >
        {LEAD_FILTERS.map((tab) => {
          const active = leadFilter === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => {
                triggerSelectionHaptic();
                playMotionSound("tick");
                setLeadFilter(tab);
              }}
              style={[styles.filterPill, active && styles.filterPillActive]}
            >
              <Text
                style={[styles.filterPillText, active && { color: "#FFFFFF" }]}
              >
                {tab}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* ============================================================
          4. RECOMMENDED NEARBY LEADS (Glossy Azure Gradient Carousel — Image 2 Left)
         ============================================================ */}
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-row items-center">
          <Text style={styles.sectionTitle}>Recommended</Text>
          <Ionicons
            name="rocket"
            size={15}
            color={colors.brand.royal}
            style={{ marginLeft: 5 }}
          />
        </View>
        <Pressable
          onPress={() => {
            playMotionSound("tap");
            router.push("/available-jobs" as any);
          }}
        >
          <Text style={styles.seeAllText}>See all »</Text>
        </Pressable>
      </View>

      {isAuthenticated &&
      livePostingsQuery.isLoading &&
      sourceLeads.length === 0 ? (
        <GlossyCard
          variant="white"
          borderRadius={24}
          style={{ marginBottom: 22 }}
          contentStyle={styles.leadsStateCard}
        >
          <ActivityIndicator size="small" color={colors.brand.royal} />
          <Text style={styles.leadsStateSub}>Finding nearby job leads...</Text>
        </GlossyCard>
      ) : filteredLeads.length === 0 ? (
        <GlossyCard
          variant="white"
          borderRadius={24}
          style={{ marginBottom: 22 }}
          contentStyle={styles.leadsStateCard}
        >
          <View style={styles.leadsEmptyIcon}>
            <Ionicons
              name={hasActiveLeadFilter ? "filter-outline" : "briefcase-outline"}
              size={24}
              color={colors.brand.royal}
            />
          </View>
          <Text style={styles.leadsStateTitle}>
            {hasActiveLeadFilter
              ? "No matching job leads"
              : "No nearby job leads yet"}
          </Text>
          <Text style={styles.leadsStateSub}>
            {hasActiveLeadFilter
              ? "Try clearing your search or filter selections to see all open requests."
              : "Stay online or open Live Job Radar to catch incoming client requests in your area."}
          </Text>
          <View style={{ width: "100%", marginTop: 14 }}>
            <GlossyButton
              title={
                hasActiveLeadFilter ? "Reset Filters" : "Open Live Job Radar"
              }
              variant={hasActiveLeadFilter ? "whiteBlue" : "blue"}
              size="sm"
              rightIcon={
                hasActiveLeadFilter ? "refresh-outline" : "radio-outline"
              }
              onPress={() => {
                if (hasActiveLeadFilter) {
                  resetLeadFilters();
                } else {
                  playMotionSound("whoosh");
                  router.push("/job-radar" as any);
                }
              }}
            />
          </View>
        </GlossyCard>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carouselGap}
          style={styles.carouselScroll}
        >
          {filteredLeads.map((job, idx) => {
          const isPrimary = idx === 0;
          const saved = isJobSaved(job.id);
          const isApplied = appliedJobIds.includes(job.id);

          return (
            <Pressable
              key={job.id}
              onPress={() => {
                triggerLightHaptic();
                playMotionSound("whoosh");
                router.push(`/job/${job.id}` as any);
              }}
              style={[
                styles.recCard,
                isPrimary ? styles.recCardBlue : styles.recCardWhite,
              ]}
            >
              <LinearGradient
                colors={
                  isPrimary
                    ? ["#40C4FF", "#1E88FF", "#1664F6"]
                    : ["#FFFFFF", "#F2F8FF"]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />

              <View className="flex-row items-center justify-between mb-3">
                <View className="flex-row items-center flex-1 mr-2">
                  <Image
                    source={job.client.avatar}
                    style={styles.recAvatar}
                    resizeMode="cover"
                  />
                  <View className="flex-1 ml-2.5">
                    <Text
                      style={[
                        styles.recClient,
                        !isPrimary && { color: colors.brand.ink },
                      ]}
                      numberOfLines={1}
                    >
                      {job.client.name}
                    </Text>
                    <Text
                      style={[
                        styles.recLoc,
                        !isPrimary && { color: colors.brand.slate },
                      ]}
                    >
                      {job.distance} • ✓ Verified
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => toggleSavedJob(job.id)}
                  style={[
                    styles.ribbonBtn,
                    !isPrimary && { backgroundColor: colors.brand.iceTint },
                  ]}
                >
                  <Ionicons
                    name={saved ? "bookmark" : "bookmark-outline"}
                    size={16}
                    color={isPrimary ? "#FFFFFF" : colors.brand.royal}
                  />
                </Pressable>
              </View>

              <Text
                style={[
                  styles.recTitle,
                  !isPrimary && { color: colors.brand.ink },
                ]}
                numberOfLines={1}
              >
                {job.title}
              </Text>
              <Text
                style={[
                  styles.recBudget,
                  !isPrimary && { color: colors.brand.slate },
                ]}
              >
                {job.budget} • {job.postedAgo}
              </Text>

              <View className="flex-row items-center justify-between mt-4">
                <View className="flex-row items-center">
                  {ARTISANS.slice(0, 3).map((a, aIdx) => (
                    <Image
                      key={a.id}
                      source={a.avatarSource}
                      style={[
                        styles.miniStackAvatar,
                        { marginLeft: aIdx === 0 ? 0 : -10 },
                      ]}
                    />
                  ))}
                  <View style={styles.miniStackCount}>
                    <Text style={styles.miniStackCountText}>+4</Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.recApplyPill,
                    !isPrimary && { backgroundColor: colors.brand.royal },
                  ]}
                >
                  <Text style={styles.recApplyText}>
                    {isApplied ? "Applied ✓" : "Apply ↗"}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
          })}
        </ScrollView>
      )}

      {/* ============================================================
          5. LATEST POSTS (Image 2 Left)
         ============================================================ */}
      {filteredLeads.length > 1 ? (
        <>
          <View className="flex-row items-center justify-between mb-3">
            <Text style={styles.sectionTitle}>Latest Post</Text>
            <Pressable
              onPress={() => {
                playMotionSound("tap");
                router.push("/available-jobs" as any);
              }}
            >
              <Text style={styles.seeAllText}>See all »</Text>
            </Pressable>
          </View>

          <View className="mb-4">
            {filteredLeads.slice(1).map((job) => {
              const saved = isJobSaved(job.id);
              return (
                <GlossyCard
                  key={job.id}
                  variant="white"
                  borderRadius={24}
                  onPress={() => {
                    playMotionSound("whoosh");
                    router.push(`/job/${job.id}` as any);
                  }}
                  style={{ marginBottom: 11 }}
                  contentStyle={{ padding: 15 }}
                >
                  <View className="flex-row items-center justify-between mb-2">
                    <View className="flex-row items-center flex-1 mr-2">
                      <Image
                        source={job.image}
                        style={styles.latestImg}
                        resizeMode="cover"
                      />
                      <View className="ml-2.5 flex-1">
                        <Text style={styles.latestClient}>{job.client.name}</Text>
                        <View className="flex-row items-center">
                          <Text style={styles.latestLoc}>{job.distance}</Text>
                          <Ionicons
                            name="checkmark-circle"
                            size={12}
                            color={colors.semantic.success}
                            style={{ marginLeft: 5, marginRight: 2 }}
                          />
                          <Text style={styles.trustedLabel}>Trusted</Text>
                        </View>
                      </View>
                    </View>

                    <Pressable onPress={() => toggleSavedJob(job.id)} hitSlop={8}>
                      <Ionicons
                        name={saved ? "bookmark" : "bookmark-outline"}
                        size={19}
                        color={saved ? colors.brand.royal : colors.brand.muted}
                      />
                    </Pressable>
                  </View>

                  <Text style={styles.latestTitle}>{job.title}</Text>
                  <Text style={styles.latestPrice}>
                    {job.budget} • {job.serviceType}
                  </Text>

                  <View className="flex-row flex-wrap gap-2 mt-3">
                    {["Urgent", "On-Site", "Safe Pay"].map((tag) => (
                      <View key={tag} style={styles.latestTag}>
                        <Text style={styles.latestTagText}>{tag}</Text>
                      </View>
                    ))}
                  </View>
                </GlossyCard>
              );
            })}
          </View>
        </>
      ) : null}
        </>
      )}

      {/* MODALS */}
      <GlossyTopDrawer
        visible={showNotifDrawer}
        onClose={() => setShowNotifDrawer(false)}
        items={drawerItems}
        onClearAll={clearAllNotifications}
        onDismissItem={dismissNotification}
        onPressItem={(id) => {
          const found = notifications.find((n) => n.id === id);
          if (found) {
            markNotificationRead(id);
            setShowNotifDrawer(false);
            setSelectedNotif(found);
          }
        }}
        onOpenSettings={() => {
          setShowNotifDrawer(false);
          setShowNotifPrefs(true);
        }}
      />

      <NotificationDetailModal
        visible={!!selectedNotif}
        notification={selectedNotif}
        onClose={() => setSelectedNotif(null)}
        onDismissNotification={dismissNotification}
        onOpenPreferences={() => setShowNotifPrefs(true)}
      />

      <NotificationPreferencesModal
        visible={showNotifPrefs}
        onClose={() => setShowNotifPrefs(false)}
      />

      <SmartFilterModal
        visible={showFilterModal}
        filters={filters}
        onClose={() => setShowFilterModal(false)}
        onApply={(next) => {
          setFilters(next);
          showIsland({
            title: "Lead Filters Applied",
            subtitle: `Within ${next.maxDistanceKm} km`,
            tone: "info",
          });
        }}
      />

      <JobLeadDetailsModal
        visible={!!selectedJob}
        job={selectedJob}
        onClose={() => setSelectedJob(null)}
        isApplied={selectedJob ? appliedJobIds.includes(selectedJob.id) : false}
        onAcceptJob={handleApplyJob}
        onRequestCustomQuote={(job) => {
          if (isApprovalLocked) {
            setSelectedJob(null);
            openPendingApprovalModal(
              "You cannot submit quotes until an admin approves your artisan application."
            );
            return;
          }
          setSelectedJob(null);
          setQuotingJob(job);
        }}
      />

      <CustomQuoteModal
        visible={!!quotingJob}
        job={quotingJob}
        onClose={() => setQuotingJob(null)}
        onSubmitQuote={(quote) => {
          setCelebrateTick((t) => t + 1);
          showIsland({
            title: "Quote Submitted!",
            subtitle: "Client notified for approval",
            badgeText: `₦${(quote.laborFee + quote.materialsFee).toLocaleString()}`,
            tone: "reward",
          });
          setQuotingJob(null);
        }}
      />

      {!isAuthenticated ? (
        <WithdrawFundsModal
          visible={showWithdrawModal}
          availableBalance={artisanBalance}
          onClose={() => setShowWithdrawModal(false)}
          onSuccessWithdrawal={() => {
            setShowWithdrawModal(false);
            setCelebrateTick((t) => t + 1);
            showIsland({
              title: "Payout Initiated",
              subtitle: "Sent to your linked bank",
              tone: "reward",
            });
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  avatarRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  avatarImg: {
    width: "100%",
    height: "100%",
  },
  locationCenter: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    paddingHorizontal: 10,
  },
  locationEyebrow: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  locationValueRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
    maxWidth: "100%",
  },
  locationValue: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
    marginLeft: 4,
    flexShrink: 1,
  },
  bellCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    ...shadows.card,
  },
  bellDot: {
    position: "absolute",
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brand.royal,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  utilityScroll: {
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: 12,
  },
  utilityStrip: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
    paddingRight: 8,
  },
  utilityChip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 34,
    backgroundColor: "rgba(255,255,255,0.94)",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 5,
  },
  utilityChipText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.ink,
    includeFontPadding: false,
  },
  utilityChipBlue: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 34,
    backgroundColor: colors.brand.royal,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 5,
    ...shadows.blueGlow,
  },
  utilityChipBlueText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: "#FFFFFF",
    includeFontPadding: false,
  },
  // Reminder Card (Image 2 Left)
  reminderCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    padding: 13,
    marginBottom: 14,
    overflow: "hidden",
    ...shadows.card,
  },
  reminderIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  reminderEyebrow: {
    fontFamily: "Poppins-Bold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  reminderTitle: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  clockDigit: {
    width: 24,
    height: 30,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  clockDigitText: {
    fontFamily: "Poppins-Bold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  clockColon: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.royal,
    marginHorizontal: 1,
  },
  // Search + Filter Pills
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    paddingLeft: 14,
    paddingRight: 7,
    height: 50,
    marginBottom: 12,
    ...shadows.card,
  },
  filterBtn: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
  },
  filterPillsScroll: {
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: 16,
  },
  filterPillsRow: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
    paddingRight: 8,
  },
  filterPill: {
    minHeight: 36,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
  },
  filterPillActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
    ...shadows.blueGlow,
  },
  filterPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.slate,
    includeFontPadding: false,
  },
  sectionTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 17.5,
    color: colors.brand.ink,
  },
  seeAllText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.royal,
  },
  carouselScroll: {
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: 18,
  },
  carouselGap: {
    gap: 13,
    paddingVertical: 4,
    paddingRight: 8,
  },
  leadsStateCard: {
    padding: 20,
    alignItems: "center",
  },
  leadsEmptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 18,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  leadsStateTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 15.5,
    color: colors.brand.ink,
    textAlign: "center",
    marginBottom: 4,
  },
  leadsStateSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.brand.slate,
    textAlign: "center",
    marginTop: 4,
  },
  recCard: {
    width: 248,
    borderRadius: 26,
    borderCurve: "continuous",
    padding: 16,
    overflow: "hidden",
    borderWidth: 1.5,
  },
  recCardBlue: {
    borderColor: "rgba(255,255,255,0.4)",
    ...shadows.blueGlow,
  },
  recCardWhite: {
    borderColor: colors.brand.iceBorder,
    ...shadows.card,
  },
  recAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  recClient: {
    fontFamily: "Poppins-Bold",
    fontSize: 13.5,
    color: "#FFFFFF",
  },
  recLoc: {
    fontFamily: "Poppins-Regular",
    fontSize: 11,
    color: "rgba(235, 246, 255, 0.88)",
  },
  ribbonBtn: {
    width: 32,
    height: 32,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  recTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: "#FFFFFF",
  },
  recBudget: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: "rgba(235, 246, 255, 0.9)",
    marginTop: 2,
  },
  miniStackAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  miniStackCount: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    marginLeft: -8,
    alignItems: "center",
    justifyContent: "center",
  },
  miniStackCountText: {
    fontFamily: "Poppins-Bold",
    fontSize: 9.5,
    color: colors.brand.royal,
  },
  recApplyPill: {
    backgroundColor: "rgba(255,255,255,0.26)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.45)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  recApplyText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: "#FFFFFF",
  },
  latestImg: {
    width: 40,
    height: 40,
    borderRadius: 12,
  },
  latestClient: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.ink,
  },
  latestLoc: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  trustedLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: colors.semantic.success,
  },
  latestTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 15.5,
    color: colors.brand.ink,
    marginTop: 2,
  },
  latestPrice: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.royal,
    marginTop: 1,
  },
  latestTag: {
    backgroundColor: colors.brand.iceTint,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  latestTagText: {
    fontFamily: "Poppins-Medium",
    fontSize: 11,
    color: colors.brand.slate,
  },
});
