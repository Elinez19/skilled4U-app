import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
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
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { InteractiveMapCanvas } from "../components/location/InteractiveMapCanvas";
import { AddressSelectionModal } from "../components/modals";
import {
  CelebrationBurst,
  GlossyBackdrop,
  GlossyButton,
  GlossySegmentedControl,
  SlideToConfirm,
} from "../components/motion";
import { images } from "../constants/images";
import { colors, gradients, shadows } from "../constants/theme";
import { useMarketplace } from "../context/MarketplaceContext";
import { ARTISAN_JOB_REQUESTS, ArtisanJobRequest } from "../data/artisans";
import {
  useArtisanOffers,
  useRespondToOfferMutation,
  useUpdateArtisanLocationMutation,
} from "../hooks/useBookings";
import { useJobPostings } from "../hooks/useJobPostings";
import { resolveMediaUrl } from "../lib/apiClient";
import { useDynamicIsland } from "../motion/DynamicIslandContext";
import { triggerLightHaptic, triggerSelectionHaptic } from "../motion/haptics";
import { playMotionSound } from "../motion/sounds";
import { MOTION_CURVES } from "../motion/tokens";

type RadiusOption = "3 km" | "5 km" | "10 km";

const LEAD_PIN_POSITIONS = [
  { top: "24%", left: "18%" },
  { top: "30%", left: "66%" },
  { top: "56%", left: "22%" },
  { top: "52%", left: "62%" },
] as const;

export default function ArtisanJobRadarScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const { showIsland } = useDynamicIsland();
  const {
    role,
    isAuthenticated,
    isArtisanVerified,
    artisanProfile,
    artisanBalance,
    coords,
    setCoords,
    savedAddress,
    setSavedAddress,
    appliedJobIds,
    applyToJobLead,
    toggleArtisanOnline,
    isTogglingOnline,
    bookings,
    openPendingApprovalModal,
  } = useMarketplace();

  useEffect(() => {
    if (role !== "artisan") {
      router.replace("/booking/instant-dispatch" as any);
    }
  }, [role, router]);

  const isApprovalLocked = isAuthenticated && !isArtisanVerified;

  const artisanOffersQuery = useArtisanOffers(
    isAuthenticated && role === "artisan" && !isApprovalLocked
  );
  const respondOfferMutation = useRespondToOfferMutation();
  const updateLocationMutation = useUpdateArtisanLocationMutation();
  const livePostingsQuery = useJobPostings(
    { lat: coords.lat, lon: coords.lon },
    isAuthenticated && role === "artisan" && !isApprovalLocked
  );
  const activeDispatchOffers = artisanOffersQuery.data ?? [];

  useEffect(() => {
    if (isApprovalLocked) {
      openPendingApprovalModal(
        "Live Job Radar and job leads are locked until an admin approves your application."
      );
    }
  }, [isApprovalLocked, openPendingApprovalModal]);

  const [demoOnline, setDemoOnline] = useState(true);
  const isOnline = isAuthenticated
    ? isArtisanVerified && Boolean(artisanProfile?.isOnline)
    : demoOnline;

  const initialRadius: RadiusOption =
    artisanProfile?.serviceRadiusKm && artisanProfile.serviceRadiusKm >= 10
      ? "10 km"
      : artisanProfile?.serviceRadiusKm && artisanProfile.serviceRadiusKm <= 3
        ? "3 km"
        : "5 km";

  const [serviceRadius, setServiceRadius] =
    useState<RadiusOption>(initialRadius);
  const [mapCoords, setMapCoords] = useState(coords);
  const [selectedJobId, setSelectedJobId] = useState<string>(
    ARTISAN_JOB_REQUESTS[0]?.id ?? "job-1"
  );
  const [showWorkBasePicker, setShowWorkBasePicker] = useState(false);
  const [isAccepting, setIsAccepting] = useState(false);
  const [celebrateTick, setCelebrateTick] = useState(0);

  const livePulse = useSharedValue(0);

  useEffect(() => {
    if (isOnline && !reducedMotion) {
      livePulse.set(
        withRepeat(
          withSequence(
            withTiming(1, { duration: 1100, easing: MOTION_CURVES.easeOut }),
            withTiming(0, { duration: 20 })
          ),
          -1,
          false
        )
      );
    } else {
      livePulse.set(0);
    }
  }, [isOnline, livePulse, reducedMotion]);

  const pulseDotStyle = useAnimatedStyle(() => {
    const p = livePulse.get();
    return {
      opacity: 0.7 * (1 - p),
      transform: [{ scale: 1 + p * 1.4 }],
    };
  });

  const maxRadiusKm = parseInt(serviceRadius, 10) || 5;

  const liveMappedLeads: (ArtisanJobRequest & { isQuoted?: boolean })[] = useMemo(() => {
    if (isAuthenticated && livePostingsQuery.data) {
      return livePostingsQuery.data.map((jp) => {
        const photoUrl = jp.photos?.[0] ? resolveMediaUrl(jp.photos[0]) : null;
        return {
          id: jp.id,
          title: jp.title,
          distance: jp.distance || "2.0 km",
          serviceType: jp.trade,
          budget: `₦${jp.budgetMax.toLocaleString()}`,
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

  const nearbyLeads = useMemo(() => {
    const withinRange = liveMappedLeads.filter(
      (job) => (parseFloat(job.distance) || 0) <= maxRadiusKm
    );
    return withinRange.length > 0 ? withinRange : liveMappedLeads;
  }, [liveMappedLeads, maxRadiusKm]);

  const selectedJob: (ArtisanJobRequest & { isQuoted?: boolean }) | null =
    nearbyLeads.find((j) => j.id === selectedJobId) ?? nearbyLeads[0] ?? null;

  const isSelectedApplied = selectedJob
    ? selectedJob.isQuoted ?? appliedJobIds.includes(selectedJob.id)
    : false;
  const platformFee = selectedJob ? Math.round(selectedJob.budgetNumeric * 0.1) : 0;
  const netTakeHome = selectedJob ? selectedJob.budgetNumeric - platformFee : 0;
  const activeJobsCount = useMemo(
    () => bookings.filter((b) => b.tab === "Upcoming").length,
    [bookings]
  );

  const handleToggleDuty = async () => {
    triggerSelectionHaptic();
    const nextOnline = !isOnline;

    if (!isAuthenticated) {
      setDemoOnline(nextOnline);
      playMotionSound(nextOnline ? "pop" : "tap");
      showIsland({
        title: nextOnline ? "You're Online for Jobs" : "Duty Paused",
        subtitle: nextOnline
          ? `Scanning client requests within ${serviceRadius}`
          : "You won't receive live job alerts",
        tone: nextOnline ? "success" : "info",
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
      playMotionSound(nextOnline ? "pop" : "tap");
      showIsland({
        title: nextOnline ? "Online for Job Leads" : "Duty Paused",
        subtitle: nextOnline
          ? `Visible to clients within ${serviceRadius}`
          : "You won't receive new job dispatches",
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

  const handleAcceptLead = () => {
    if (isAccepting || !selectedJob) return;

    if (isAuthenticated && !isArtisanVerified) {
      openPendingApprovalModal(
        "You cannot apply for or accept jobs until an admin approves your application."
      );
      return;
    }

    if (isAuthenticated && selectedJob.id.startsWith("jp_")) {
      playMotionSound("whoosh");
      router.push(`/job/${encodeURIComponent(selectedJob.id)}` as any);
      return;
    }

    setIsAccepting(true);
    playMotionSound("confirm");

    setTimeout(() => {
      applyToJobLead(
        selectedJob.id,
        selectedJob.title,
        selectedJob.budgetNumeric,
        selectedJob.client.name
      );
      setIsAccepting(false);
      setCelebrateTick((t) => t + 1);
      showIsland({
        title: "Job Lead Accepted!",
        subtitle: `${selectedJob.title} added to your Bookings`,
        badgeText: `₦${netTakeHome.toLocaleString()} net`,
        tone: "reward",
      });
    }, 650);
  };

  const bottomSafePad = Math.max(insets.bottom + 14, 24);
  const mapHeight = Math.round(screenHeight * 0.34);

  if (role !== "artisan") {
    return null;
  }

  if (isApprovalLocked) {
    return (
      <View style={styles.root}>
        <GlossyBackdrop variant="app" />
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            paddingHorizontal: 22,
          }}
        >
          <View
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 28,
              borderWidth: 1,
              borderColor: colors.brand.glassStroke,
              padding: 22,
              alignItems: "center",
              ...shadows.raised,
            }}
          >
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 30,
                backgroundColor: colors.brand.iceTint,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 14,
              }}
            >
              <Ionicons
                name="lock-closed"
                size={28}
                color={colors.brand.royal}
              />
            </View>
            <Text
              style={{
                fontFamily: "Poppins-Bold",
                fontSize: 18,
                color: colors.brand.ink,
                textAlign: "center",
              }}
            >
              Job Radar Locked
            </Text>
            <Text
              style={{
                fontFamily: "Poppins-Regular",
                fontSize: 13,
                lineHeight: 20,
                color: colors.brand.slate,
                textAlign: "center",
                marginTop: 6,
                marginBottom: 18,
              }}
            >
              Admin is yet to approve your artisan application. Browsing nearby
              leads and accepting jobs will unlock automatically once approved.
            </Text>
            <GlossyButton
              title="View Approval Notice"
              variant="blue"
              size="md"
              onPress={() => openPendingApprovalModal()}
              style={{ marginBottom: 10 }}
            />
            <GlossyButton
              title="Back to Dashboard"
              variant="whiteBlue"
              size="sm"
              onPress={() => router.replace("/(tabs)?role=artisan" as any)}
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <GlossyBackdrop variant="app" />
      <CelebrationBurst triggerKey={celebrateTick} />

      {/* Live Artisan Radar Map Stage */}
      <View style={[styles.mapStage, { height: mapHeight }]}>
        <InteractiveMapCanvas
          lat={mapCoords.lat}
          lon={mapCoords.lon}
          zoom={serviceRadius === "10 km" ? 13 : 14}
          mapLayer="streets"
          serviceRadius={serviceRadius}
          pinSize="md"
          defaultDimensions={{ width: screenWidth, height: mapHeight }}
          onPinMoved={(lat, lon) => {
            setMapCoords({ lat, lon });
            setCoords({ lat, lon });
            if (isAuthenticated && isArtisanVerified) {
              updateLocationMutation.mutate({ latitude: lat, longitude: lon });
            }
          }}
          containerStyle={StyleSheet.absoluteFill}
          renderOverlays={() => (
            <>
              {nearbyLeads.map((job, idx) => {
                const pos = LEAD_PIN_POSITIONS[idx % LEAD_PIN_POSITIONS.length];
                const isSelected = selectedJob ? job.id === selectedJob.id : false;
                const isApplied = job.isQuoted ?? appliedJobIds.includes(job.id);
                return (
                  <Pressable
                    key={job.id}
                    onPress={() => {
                      triggerSelectionHaptic();
                      playMotionSound("pop");
                      setSelectedJobId(job.id);
                    }}
                    style={[styles.leadPinWrap, { top: pos.top, left: pos.left }]}
                  >
                    <View
                      style={[
                        styles.leadPinPill,
                        isSelected && styles.leadPinPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.leadPinText,
                          isSelected && { color: "#FFFFFF" },
                        ]}
                      >
                        {isApplied ? `${job.budget} ✓` : job.budget}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.leadPinPointer,
                        isSelected && { backgroundColor: colors.brand.royal },
                      ]}
                    />
                  </Pressable>
                );
              })}
            </>
          )}
        />

        {/* Floating Top Bar */}
        <View
          style={[styles.topOverlay, { top: Math.max(insets.top + 8, 36) }]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close Live Job Radar"
            onPress={() => {
              triggerLightHaptic();
              playMotionSound("tap");
              router.back();
            }}
            style={styles.topCircleBtn}
          >
            <Ionicons name="close" size={20} color={colors.brand.ink} />
          </Pressable>

          <View style={styles.livePill}>
            <View style={styles.liveDotWrap}>
              {isOnline ? (
                <Animated.View style={[styles.liveDotPulse, pulseDotStyle]} />
              ) : null}
              <View
                style={[
                  styles.liveDot,
                  !isOnline && { backgroundColor: colors.brand.muted },
                ]}
              />
            </View>
            <Text style={styles.livePillText}>
              {isOnline ? "Online • Job Radar" : "Live Job Radar"}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Browse All Available Jobs"
            onPress={() => {
              triggerLightHaptic();
              playMotionSound("tap");
              router.push("/available-jobs" as any);
            }}
            style={styles.topCircleBtn}
          >
            <Ionicons
              name="list-outline"
              size={20}
              color={colors.brand.royal}
            />
          </Pressable>
        </View>
      </View>

      {/* Glossy Lower Artisan Control Panel */}
      <View style={styles.panelShell}>
        <View style={styles.panelHandle} />

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.panelScroll}
          showsVerticalScrollIndicator={false}
        >
          {/* 1. Duty / Availability Banner */}
          <Animated.View entering={FadeInDown.duration(240)}>
            <View style={styles.dutyCard}>
              <LinearGradient
                colors={
                  isOnline
                    ? [...gradients.glossyBlue]
                    : ["#FFFFFF", "#F2F7FF"]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />

              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center flex-1 mr-3">
                  <View
                    style={[
                      styles.dutyIconCircle,
                      !isOnline && { backgroundColor: colors.brand.iceTint },
                    ]}
                  >
                    <Ionicons
                      name={isOnline ? "radio" : "pause-circle-outline"}
                      size={20}
                      color={isOnline ? "#FFFFFF" : colors.brand.royal}
                    />
                  </View>
                  <View className="flex-1 min-w-0">
                    <Text
                      style={[
                        styles.dutyTitle,
                        !isOnline && { color: colors.brand.ink },
                      ]}
                      numberOfLines={1}
                    >
                      {isOnline ? "You're Online for Jobs" : "You're Offline"}
                    </Text>
                    <Text
                      style={[
                        styles.dutySub,
                        !isOnline && { color: colors.brand.slate },
                      ]}
                      numberOfLines={1}
                    >
                      {isOnline
                        ? `${nearbyLeads.length} open leads within ${serviceRadius}`
                        : "Go online to receive nearby client requests"}
                    </Text>
                  </View>
                </View>

                <Pressable
                  disabled={isTogglingOnline}
                  onPress={handleToggleDuty}
                  style={[
                    styles.dutyToggleBtn,
                    isOnline
                      ? styles.dutyToggleBtnOnline
                      : styles.dutyToggleBtnOffline,
                  ]}
                >
                  {isTogglingOnline ? (
                    <ActivityIndicator
                      size="small"
                      color={isOnline ? colors.brand.royal : "#FFFFFF"}
                    />
                  ) : (
                    <Text
                      style={[
                        styles.dutyToggleText,
                        { color: isOnline ? colors.brand.royal : "#FFFFFF" },
                      ]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.15}
                    >
                      {isOnline ? "Go Offline" : "Go Online"}
                    </Text>
                  )}
                </Pressable>
              </View>
            </View>
          </Animated.View>

          {/* 1B. LIVE EXCLUSIVE DISPATCH OFFERS (Phase 2 Offer Cascade) */}
          {activeDispatchOffers.length > 0 ? (
            <View style={{ marginBottom: 16 }}>
              {activeDispatchOffers.map((offer) => (
                <View
                  key={offer.id}
                  style={{
                    backgroundColor: "#EDF5FF",
                    borderWidth: 1.5,
                    borderColor: colors.brand.royal,
                    borderRadius: 24,
                    padding: 16,
                    marginBottom: 10,
                    ...shadows.blueGlow,
                  }}
                >
                  <View className="flex-row items-center justify-between mb-1.5">
                    <Text
                      style={{
                        fontFamily: "Poppins-Bold",
                        fontSize: 11,
                        letterSpacing: 0.7,
                        color: colors.brand.royal,
                      }}
                    >
                      LIVE INSTANT DISPATCH OFFER
                    </Text>
                    <Text
                      style={{
                        fontFamily: "Poppins-Bold",
                        fontSize: 14,
                        color: colors.brand.ink,
                      }}
                    >
                      ₦{(offer.booking?.agreedAmount ?? 0).toLocaleString()}
                    </Text>
                  </View>
                  <Text style={styles.leadTitle}>
                    {offer.booking?.serviceTitle || "Service Dispatch"}
                  </Text>
                  <Text style={styles.leadDesc}>
                    {offer.booking?.clientName} • {offer.distanceKm.toFixed(1)} km away •{" "}
                    {offer.booking?.address}
                  </Text>
                  <View className="flex-row gap-2.5 mt-3">
                    <View style={{ flex: 1 }}>
                      <GlossyButton
                        title="Accept Dispatch"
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
                            if (offer.booking?.id) {
                              router.push(
                                `/job/${encodeURIComponent(offer.booking.id)}` as any
                              );
                            }
                          } catch (err) {
                            showIsland({
                              title: "Offer Unavailable",
                              subtitle:
                                err instanceof Error
                                  ? err.message
                                  : "This offer may have expired.",
                              tone: "warning",
                            });
                          }
                        }}
                      />
                    </View>
                    <View style={{ flex: 0.65 }}>
                      <GlossyButton
                        title="Decline"
                        variant="whiteBlue"
                        size="sm"
                        disabled={respondOfferMutation.isPending}
                        onPress={async () => {
                          await respondOfferMutation
                            .mutateAsync({
                              offerId: offer.id,
                              action: "decline",
                            })
                            .catch(() => {});
                          showIsland({
                            title: "Offer Passed",
                            subtitle: "Reassigned to next available pro",
                            tone: "info",
                          });
                        }}
                      />
                    </View>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {/* 2. Quick Stats & Work Base Row */}
          <View className="flex-row items-center gap-2.5 mb-4">
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setShowWorkBasePicker(true);
              }}
              style={styles.workBaseChip}
            >
              <Ionicons
                name="location"
                size={14}
                color={colors.brand.royal}
              />
              <Text style={styles.workBaseText} numberOfLines={1}>
                {savedAddress || "Wuye, Abuja"}
              </Text>
              <Ionicons
                name="chevron-down"
                size={13}
                color={colors.brand.slate}
              />
            </Pressable>

            <Pressable
              onPress={() => router.push("/(tabs)/jobs")}
              style={styles.statChip}
            >
              <Text style={styles.statChipVal}>{activeJobsCount}</Text>
              <Text style={styles.statChipLabel}>Active</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push("/(tabs)/market")}
              style={styles.statChip}
            >
              <Text style={styles.statChipVal}>
                ₦{Math.round(artisanBalance / 1000)}k
              </Text>
              <Text style={styles.statChipLabel}>Wallet</Text>
            </Pressable>
          </View>

          {/* 3. Service Coverage Radius Selector */}
          <Text style={styles.sectionLabel}>Radar Coverage Radius</Text>
          <GlossySegmentedControl<RadiusOption>
            selectedId={serviceRadius}
            onSelect={setServiceRadius}
            options={[
              { id: "3 km", label: "3 km", subtitle: "Closest" },
              { id: "5 km", label: "5 km", subtitle: "Balanced" },
              { id: "10 km", label: "10 km", subtitle: "Wide Area" },
            ]}
            style={{ marginBottom: 18 }}
          />

          {/* 4. Nearby Client Leads Selector */}
          <View className="flex-row items-center justify-between mb-2.5">
            <Text style={styles.sectionLabelInline}>
              Nearby Client Leads ({nearbyLeads.length})
            </Text>
            <Pressable onPress={() => router.push("/available-jobs" as any)}>
              <Text style={styles.seeAllLink}>Full Board »</Text>
            </Pressable>
          </View>

          {nearbyLeads.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.leadChipScroll}
              style={styles.leadChipScrollWrap}
            >
              {nearbyLeads.map((job) => {
                const active = selectedJob ? job.id === selectedJob.id : false;
                const applied = job.isQuoted ?? appliedJobIds.includes(job.id);
                return (
                  <Pressable
                    key={job.id}
                    onPress={() => {
                      triggerSelectionHaptic();
                      playMotionSound("tick");
                      setSelectedJobId(job.id);
                    }}
                    style={[styles.leadTab, active && styles.leadTabActive]}
                  >
                    <Text
                      style={[
                        styles.leadTabTitle,
                        active && { color: "#FFFFFF" },
                      ]}
                      numberOfLines={1}
                    >
                      {job.title}
                    </Text>
                    <Text
                      style={[
                        styles.leadTabMeta,
                        active && { color: "rgba(235, 245, 255, 0.92)" },
                      ]}
                      numberOfLines={1}
                    >
                      {job.budget} • {job.distance}
                      {applied ? " • Applied" : ""}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* 5. Selected Lead Details Card */}
          {selectedJob ? (
            <Animated.View
              key={selectedJob.id}
              entering={FadeInDown.duration(220)}
              style={styles.selectedLeadCard}
            >
              <View className="flex-row items-center justify-between mb-3">
                <View className="flex-row items-center flex-1 mr-2">
                  <Image
                    source={selectedJob.client.avatar}
                    style={styles.clientAvatar}
                    resizeMode="cover"
                  />
                  <View className="flex-1 ml-3">
                    <View className="flex-row items-center">
                      <Text style={styles.clientName} numberOfLines={1}>
                        {selectedJob.client.name}
                      </Text>
                      <Ionicons
                        name="checkmark-circle"
                        size={14}
                        color={colors.brand.royal}
                        style={{ marginLeft: 4 }}
                      />
                    </View>
                    <Text style={styles.clientMeta}>
                      ★ {selectedJob.client.rating} ({selectedJob.client.reviews}{" "}
                      hires) • {selectedJob.distance} away
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => {
                    playMotionSound("whoosh");
                    router.push(`/job/${encodeURIComponent(selectedJob.id)}` as any);
                  }}
                  style={styles.briefPill}
                >
                  <Text style={styles.briefPillText}>Full Brief →</Text>
                </Pressable>
              </View>

              <Text style={styles.leadTitle}>{selectedJob.title}</Text>
              <Text style={styles.leadDesc} numberOfLines={2}>
                {selectedJob.description}
              </Text>

              <View style={styles.payoutStrip}>
                <View style={styles.payoutCol}>
                  <Text style={styles.payoutLabel} numberOfLines={1}>
                    Client Budget
                  </Text>
                  <Text
                    style={styles.payoutGross}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}
                  >
                    {selectedJob.budget}
                  </Text>
                </View>
                <View style={styles.payoutDivider} />
                <View style={styles.payoutCol}>
                  <Text style={styles.payoutLabel} numberOfLines={1}>
                    Est. Net (90%)
                  </Text>
                  <Text
                    style={styles.payoutNet}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}
                  >
                    ₦{netTakeHome.toLocaleString()}
                  </Text>
                </View>
                <View style={styles.escrowPill}>
                  <Ionicons
                    name="shield-checkmark"
                    size={12}
                    color={colors.brand.royal}
                  />
                  <Text style={styles.escrowPillText}>Safe Pay</Text>
                </View>
              </View>
            </Animated.View>
          ) : (
            <View style={styles.selectedLeadCard}>
              <Text style={styles.leadTitle}>No open job postings right now</Text>
              <Text style={styles.leadDesc}>
                Stay online to receive live instant dispatch offers and new customer job briefs.
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Pinned Safe-Area Footer Dock */}
        <View style={[styles.footerDock, { paddingBottom: bottomSafePad }]}>
          {isAuthenticated && !isArtisanVerified ? (
            <GlossyButton
              title="Complete KYC to Accept Jobs"
              variant="blue"
              size="lg"
              rightIcon="shield-checkmark-outline"
              onPress={() => router.push("/artisan-status" as any)}
            />
          ) : !selectedJob ? (
            <GlossyButton
              title="Browse Job Board"
              variant="whiteBlue"
              size="md"
              onPress={() => router.push("/available-jobs" as any)}
            />
          ) : isSelectedApplied ? (
            <View style={{ gap: 10 }}>
              <GlossyButton
                title={
                  isAuthenticated ? "View / Update My Quote" : "Open Accepted Job Brief"
                }
                rightBadge={selectedJob.budget}
                variant="blue"
                size="lg"
                rightIcon="arrow-forward"
                onPress={() =>
                  router.push(`/job/${encodeURIComponent(selectedJob.id)}` as any)
                }
              />
              <GlossyButton
                title="Browse All Open Jobs"
                variant="whiteBlue"
                size="sm"
                onPress={() => router.push("/available-jobs" as any)}
              />
            </View>
          ) : (
            <SlideToConfirm
              label={
                isAuthenticated && selectedJob.id.startsWith("jp_")
                  ? `Slide to send quote • up to ₦${netTakeHome.toLocaleString()} net`
                  : `Slide to accept lead • ₦${netTakeHome.toLocaleString()} net`
              }
              loadingLabel="Opening Brief..."
              status={isAccepting ? "loading" : "idle"}
              variant="blue"
              icon="checkmark-circle"
              onConfirm={handleAcceptLead}
            />
          )}
        </View>
      </View>

      <AddressSelectionModal
        visible={showWorkBasePicker}
        role="artisan"
        titleOverride="Update Work Base Location"
        primaryButtonLabel="Set Work Base"
        onClose={() => setShowWorkBasePicker(false)}
        onAddressConfirmed={(addr) => {
          setSavedAddress(addr.address);
          setCoords({ lat: addr.latitude, lon: addr.longitude });
          setMapCoords({ lat: addr.latitude, lon: addr.longitude });
          if (isAuthenticated && isArtisanVerified) {
            updateLocationMutation.mutate({
              latitude: addr.latitude,
              longitude: addr.longitude,
            });
          }
          setShowWorkBasePicker(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  mapStage: {
    width: "100%",
    position: "relative",
  },
  topOverlay: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 20,
  },
  topCircleBtn: {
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
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 15,
    paddingVertical: 9,
    ...shadows.raised,
  },
  liveDotWrap: {
    width: 12,
    height: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 7,
  },
  liveDotPulse: {
    position: "absolute",
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.brand.skyLight,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brand.royal,
  },
  livePillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.ink,
  },
  leadPinWrap: {
    position: "absolute",
    alignItems: "center",
    zIndex: 12,
  },
  leadPinPill: {
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.royal,
    paddingHorizontal: 10,
    paddingVertical: 5,
    ...shadows.card,
  },
  leadPinPillActive: {
    backgroundColor: colors.brand.royal,
    borderColor: "#FFFFFF",
    ...shadows.blueGlow,
  },
  leadPinText: {
    fontFamily: "Poppins-Bold",
    fontSize: 11,
    color: colors.brand.ink,
    fontVariant: ["tabular-nums"],
  },
  leadPinPointer: {
    width: 8,
    height: 8,
    backgroundColor: "#FFFFFF",
    transform: [{ rotate: "45deg" }],
    marginTop: -4,
  },
  panelShell: {
    flex: 1,
    marginTop: -26,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderCurve: "continuous",
    borderTopWidth: 1,
    borderColor: colors.brand.glassStroke,
    overflow: "hidden",
    ...shadows.raised,
  },
  panelHandle: {
    width: 44,
    height: 5,
    borderRadius: 99,
    backgroundColor: "rgba(22, 100, 246, 0.20)",
    alignSelf: "center",
    marginTop: 12,
    marginBottom: 8,
  },
  panelScroll: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 24,
  },
  dutyCard: {
    borderRadius: 24,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStrokeStrong,
    padding: 14,
    overflow: "hidden",
    marginBottom: 14,
    ...shadows.card,
  },
  dutyIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  dutyTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 14.5,
    color: "#FFFFFF",
  },
  dutySub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: "rgba(235, 246, 255, 0.9)",
  },
  dutyToggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    minWidth: 90,
    alignItems: "center",
    justifyContent: "center",
  },
  dutyToggleBtnOnline: {
    backgroundColor: "#FFFFFF",
  },
  dutyToggleBtnOffline: {
    backgroundColor: colors.brand.royal,
    ...shadows.blueGlow,
  },
  dutyToggleText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
  },
  workBaseChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F9FF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 6,
  },
  workBaseText: {
    flex: 1,
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: colors.brand.ink,
  },
  statChip: {
    backgroundColor: "#F5F9FF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 11,
    paddingVertical: 6,
    alignItems: "center",
  },
  statChipVal: {
    fontFamily: "Poppins-Bold",
    fontSize: 12.5,
    color: colors.brand.royal,
    fontVariant: ["tabular-nums"],
  },
  statChipLabel: {
    fontFamily: "Poppins-Regular",
    fontSize: 10,
    color: colors.brand.slate,
  },
  sectionLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
    marginBottom: 8,
  },
  sectionLabelInline: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  seeAllLink: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
  },
  leadChipScrollWrap: {
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: 14,
  },
  leadChipScroll: {
    gap: 9,
    paddingVertical: 4,
    paddingRight: 8,
  },
  leadTab: {
    width: 176,
    backgroundColor: "#F5F9FF",
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  leadTabActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
    ...shadows.blueGlow,
  },
  leadTabTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.ink,
  },
  leadTabMeta: {
    fontFamily: "Poppins-Regular",
    fontSize: 11,
    color: colors.brand.slate,
    marginTop: 2,
  },
  selectedLeadCard: {
    backgroundColor: "#F5F9FF",
    borderRadius: 24,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 15,
    ...shadows.card,
  },
  clientAvatar: {
    width: 46,
    height: 46,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  clientName: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.ink,
  },
  clientMeta: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
    marginTop: 1,
  },
  briefPill: {
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.glassStrokeStrong,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  briefPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: colors.brand.royal,
  },
  leadTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: colors.brand.ink,
  },
  leadDesc: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.brand.slate,
    marginTop: 3,
    marginBottom: 12,
  },
  payoutStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  payoutCol: {
    flex: 1,
    minWidth: 0,
  },
  payoutLabel: {
    fontFamily: "Poppins-Regular",
    fontSize: 10,
    color: colors.brand.slate,
  },
  payoutGross: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
    fontVariant: ["tabular-nums"],
  },
  payoutDivider: {
    width: 1,
    height: 26,
    backgroundColor: colors.brand.iceBorder,
    flexShrink: 0,
  },
  payoutNet: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.royal,
    fontVariant: ["tabular-nums"],
  },
  escrowPill: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
    gap: 4,
    backgroundColor: colors.brand.iceTint,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  escrowPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10.5,
    color: colors.brand.royal,
  },
  footerDock: {
    backgroundColor: "rgba(255, 255, 255, 0.97)",
    borderTopWidth: 1,
    borderTopColor: "rgba(22, 100, 246, 0.09)",
    paddingHorizontal: 20,
    paddingTop: 14,
  },
});
