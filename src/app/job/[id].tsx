import {
  CustomQuoteModal,
  JobCompletionModal,
  JobStatusActionModal,
  SafetyToolkitModal,
} from "@/components/modals";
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
import { ARTISAN_JOB_REQUESTS, ARTISANS } from "@/data/artisans";
import {
  useBookingAdjustments,
  useCreateBookingAdjustmentMutation,
  useRespondBookingAdjustmentMutation,
} from "@/hooks/useBookings";
import {
  useAcceptJobQuoteMutation,
  useJobPosting,
  useSubmitJobQuoteMutation,
} from "@/hooks/useJobPostings";
import { useSavedItems } from "@/hooks/useSavedItems";
import { resolveMediaUrl } from "@/lib/apiClient";
import { useDynamicIsland } from "@/motion/DynamicIslandContext";
import { triggerLightHaptic, triggerSelectionHaptic } from "@/motion/haptics";
import { playMotionSound } from "@/motion/sounds";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient as ExpoLinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

const TIMELINE_STEPS = ["Posted", "Matched", "En Route", "Completed"];

// Detailed Job Details Screen — Exact Reference Style (Fading Hero + Split Dropdown + Thumbnails + Specs + Curved Wave Bar)
// Fully tailored for BOTH Artisan and Customer roles and connected to MarketplaceContext.
export default function JobDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: SCREEN_WIDTH } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { showIsland } = useDynamicIsland();
  const { startBooking } = useBookingFlow();
  const { isJobSaved, toggleSavedJob } = useSavedItems();
  const {
    role,
    setRole,
    isAuthenticated,
    isArtisanVerified,
    artisans,
    bookings,
    appliedJobIds,
    applyToJobLead,
    updateBookingStatus,
    updateBookingStatusAsync,
    verifyBookingPinAsync,
    cancelBooking,
    payBookingEscrow,
    savedAddress,
    triggerLiveAlert,
    openPendingApprovalModal,
  } = useMarketplace();

  const linkedBooking = useMemo(
    () => bookings.find((b) => b.id === id || b.jobId === id),
    [bookings, id]
  );

  const isJobPostingId = Boolean(id && id.startsWith("jp_"));
  const jobPostingQuery = useJobPosting(
    id,
    isAuthenticated && isJobPostingId
  );
  const liveJobPosting = jobPostingQuery.data ?? null;
  const submitQuoteMutation = useSubmitJobQuoteMutation();
  const acceptQuoteMutation = useAcceptJobQuoteMutation();

  const adjustmentsQuery = useBookingAdjustments(
    linkedBooking?.id,
    isAuthenticated && Boolean(linkedBooking?.isLiveApi)
  );
  const createAdjustmentMutation = useCreateBookingAdjustmentMutation();
  const respondAdjustmentMutation = useRespondBookingAdjustmentMutation();
  const bookingAdjustments = adjustmentsQuery.data ?? [];

  const job = useMemo(() => {
    if (liveJobPosting) {
      const base = ARTISAN_JOB_REQUESTS[0];
      const firstPhoto = liveJobPosting.photos?.[0]
        ? resolveMediaUrl(liveJobPosting.photos[0])
        : null;
      return {
        ...base,
        id: liveJobPosting.id,
        title: liveJobPosting.title,
        serviceType: liveJobPosting.trade,
        budget: `₦${liveJobPosting.budgetMin.toLocaleString()} – ₦${liveJobPosting.budgetMax.toLocaleString()}`,
        budgetNumeric: liveJobPosting.budgetMax,
        distance: liveJobPosting.distance || "Nearby",
        postedAgo: new Date(liveJobPosting.createdAt).toLocaleDateString(
          "en-US",
          { month: "short", day: "numeric" }
        ),
        description: liveJobPosting.description,
        image: firstPhoto ? { uri: firstPhoto } : images.featuredSinkPipes,
        detailImage: firstPhoto ? { uri: firstPhoto } : images.jobSinkRepair,
        client: {
          ...base.client,
          name: liveJobPosting.clientName,
        },
        requirements:
          liveJobPosting.requirements.length > 0
            ? liveJobPosting.requirements
            : base.requirements,
      };
    }

    const staticMatch = ARTISAN_JOB_REQUESTS.find((j) => j.id === id);
    if (staticMatch) return staticMatch;

    if (linkedBooking) {
      const base = ARTISAN_JOB_REQUESTS[0];
      return {
        ...base,
        id: linkedBooking.id,
        title: linkedBooking.service,
        serviceType: linkedBooking.artisanTrade || "Home Service",
        budget: linkedBooking.price,
        budgetNumeric: linkedBooking.priceNumeric,
        distance: linkedBooking.distance || "2.0 km",
        postedAgo: linkedBooking.dateTime,
        description:
          linkedBooking.notes ||
          `Scheduled ${linkedBooking.service} at ${linkedBooking.address}.`,
        image: linkedBooking.jobImage,
        detailImage: linkedBooking.jobImage,
        client: {
          ...base.client,
          name: linkedBooking.clientName,
        },
      };
    }

    return ARTISAN_JOB_REQUESTS[0];
  }, [id, linkedBooking, liveJobPosting]);

  const matchedArtisan = useMemo(() => {
    const pool = artisans.length > 0 ? artisans : ARTISANS;
    if (linkedBooking) {
      const byBooking = pool.find(
        (a) =>
          a.id === linkedBooking.artisanId ||
          a.name === linkedBooking.artisanName
      );
      if (byBooking) return byBooking;
    }
    if (
      job.title.toLowerCase().includes("fan") ||
      job.title.toLowerCase().includes("wiring")
    ) {
      return pool[1] ?? ARTISANS[1];
    }
    if (job.title.toLowerCase().includes("tile")) {
      return pool[2] ?? ARTISANS[2];
    }
    return pool[0] ?? ARTISANS[0];
  }, [artisans, job.title, linkedBooking]);

  const gallery = useMemo(
    () => [
      job.detailImage || images.jobSinkRepair,
      job.image || images.featuredSinkPipes,
      matchedArtisan.recentWork[0] ?? images.plumberWork1,
      matchedArtisan.recentWork[1] ?? images.plumberWork2,
      images.electricianWork1,
    ],
    [job, matchedArtisan]
  );

  const [selectedMediaIdx, setSelectedMediaIdx] = useState(0);
  const [showCustomQuote, setShowCustomQuote] = useState(false);
  const [quoteModalMode, setQuoteModalMode] = useState<"quote" | "adjustment">(
    "quote"
  );
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [isPayingEscrow, setIsPayingEscrow] = useState(false);
  const [acceptingQuoteId, setAcceptingQuoteId] = useState<string | null>(null);
  const [celebrateTick, setCelebrateTick] = useState(0);

  const isUnpaidLiveBooking = Boolean(
    role !== "artisan" &&
      isAuthenticated &&
      linkedBooking?.isLiveApi &&
      linkedBooking.tab === "Upcoming" &&
      linkedBooking.paymentStatus === "unpaid"
  );

  const handlePayLinkedBooking = async () => {
    if (!linkedBooking || isPayingEscrow) return;
    setIsPayingEscrow(true);
    try {
      const res = await payBookingEscrow(linkedBooking.id, "card");
      if (res.isPaid) {
        setCelebrateTick((t) => t + 1);
        showIsland({
          title: "Escrow Payment Funded!",
          subtitle: "Your payment is held safely until completion",
          tone: "reward",
        });
      } else {
        showIsland({
          title: "Payment Pending",
          subtitle: "Complete Bachs.io checkout to fund escrow protection.",
          tone: "warning",
        });
      }
    } catch (err) {
      showIsland({
        title: "Payment Error",
        subtitle:
          err instanceof Error ? err.message : "Could not launch checkout.",
        tone: "warning",
      });
    } finally {
      setIsPayingEscrow(false);
    }
  };

  const saved = isJobSaved(job.id);
  const isApplied = appliedJobIds.includes(job.id);
  const isArtisan = role === "artisan";
  const isApprovalLocked = isAuthenticated && isArtisan && !isArtisanVerified;

  useEffect(() => {
    if (isApprovalLocked) {
      openPendingApprovalModal(
        "You cannot view or apply for jobs until an admin approves your artisan application."
      );
    }
  }, [isApprovalLocked, openPendingApprovalModal]);

  const platformFee =
    linkedBooking?.pricingBreakdown?.platformFee ??
    Math.round(job.budgetNumeric * 0.1);
  const artisanNetPayout =
    linkedBooking?.pricingBreakdown?.artisanPayout ??
    job.budgetNumeric - platformFee;
  // Live bookings already store the authoritative server total (including call-out fee)
  const customerTotal = linkedBooking
    ? linkedBooking.priceNumeric
    : job.budgetNumeric + 1500;
  const visibleCustomerPin =
    !isArtisan && linkedBooking?.securityPin ? linkedBooking.securityPin : null;
  const trackingTargetId = linkedBooking?.id || matchedArtisan.id;

  const activeTimelineIdx =
    linkedBooking?.status === "Completed"
      ? 3
      : linkedBooking?.status === "On the Way" || linkedBooking?.status === "In Progress"
        ? 2
        : isApplied || linkedBooking
          ? 1
          : 0;

  const specTiles = [
    { icon: "location-outline" as const, label: job.distance },
    { icon: "time-outline" as const, label: "2–3 Hours" },
    { icon: "shield-checkmark-outline" as const, label: "Safe Pay" },
    { icon: "construct-outline" as const, label: "Tools Req." },
    { icon: "flash-outline" as const, label: "Same Day" },
    { icon: "ribbon-outline" as const, label: "ID Verified" },
  ];

  const scopeChecklist = [
    ...job.requirements,
    "Full post-work pressure / safety inspection",
    "4-digit Handshake PIN verification for payment release",
  ];

  const bottomWaveHeight = 94 + Math.max(insets.bottom, 10);
  const wavePath = `
    M 0 28
    Q ${SCREEN_WIDTH * 0.25} 4, ${SCREEN_WIDTH * 0.52} 20
    Q ${SCREEN_WIDTH * 0.78} 34, ${SCREEN_WIDTH} 10
    L ${SCREEN_WIDTH} ${bottomWaveHeight}
    L 0 ${bottomWaveHeight}
    Z
  `;

  const handleArtisanAccept = async () => {
    if (isApprovalLocked) {
      openPendingApprovalModal(
        "You cannot apply for jobs until an admin approves your artisan application."
      );
      return;
    }
    if (linkedBooking?.isLiveApi && linkedBooking.status === "Pending") {
      try {
        await updateBookingStatusAsync(linkedBooking.id, "Confirmed");
        setCelebrateTick((t) => t + 1);
        showIsland({
          title: "Booking Accepted!",
          subtitle: `${linkedBooking.service} confirmed for ${linkedBooking.clientName}`,
          badgeText: linkedBooking.price,
          tone: "reward",
        });
      } catch (err) {
        showIsland({
          title: "Could Not Accept",
          subtitle:
            err instanceof Error ? err.message : "Please refresh and try again.",
          tone: "warning",
        });
      }
      return;
    }
    applyToJobLead(job.id, job.title, job.budgetNumeric, job.client.name);
    setCelebrateTick((t) => t + 1);
    showIsland({
      title: "Job Lead Accepted!",
      subtitle: `${job.title} added to Bookings`,
      badgeText: job.budget,
      tone: "reward",
    });
  };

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
          <View style={[styles.whiteCard, { alignItems: "center", padding: 22 }]}>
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
              Pending Admin Approval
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
              You cannot browse job details or apply for jobs until an admin
              approves your artisan application.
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

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomWaveHeight + 28 }}
      >
        {/* ============================================================
            1. FULL-BLEED FADING HERO MEDIA HEADER (Uploaded Reference Style)
           ============================================================ */}
        <View style={styles.heroWrap}>
          <Image
            source={gallery[selectedMediaIdx]}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />

          <ExpoLinearGradient
            colors={["rgba(244,249,255,0.92)", "rgba(244,249,255,0)"]}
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
                style={[styles.headerCircleBtn, { marginRight: 8 }]}
              >
                <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
              </Pressable>

              <Text style={styles.headerTitle} numberOfLines={1}>
                {job.title}
              </Text>
              <Ionicons
                name="checkmark-circle"
                size={17}
                color={colors.brand.royal}
                style={{ marginLeft: 5 }}
              />
            </View>

            <View className="flex-row items-center gap-2">
              {!isAuthenticated ? (
                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    playMotionSound("tick");
                    setRole(isArtisan ? "customer" : "artisan");
                  }}
                  style={styles.rolePillBtn}
                >
                  <Ionicons
                    name="swap-horizontal"
                    size={13}
                    color={colors.brand.royal}
                  />
                  <Text style={styles.rolePillText}>
                    {isArtisan ? "Artisan" : "Client"}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => {
                  const added = toggleSavedJob(job.id);
                  showIsland({
                    title: added ? "Job Saved" : "Removed from Saved",
                    subtitle: job.title,
                    tone: added ? "success" : "info",
                  });
                }}
                style={styles.headerCircleBtn}
              >
                <Ionicons
                  name={saved ? "bookmark" : "bookmark-outline"}
                  size={18}
                  color={saved ? colors.brand.royal : colors.brand.ink}
                />
              </Pressable>
            </View>
          </View>

          {/* Center Translucent Gallery Preview Button */}
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              playMotionSound("pop");
              setSelectedMediaIdx((prev) => (prev + 1) % gallery.length);
            }}
            style={styles.playOverlayBtn}
          >
            <Ionicons
              name="play"
              size={24}
              color="#FFFFFF"
              style={{ marginLeft: 3 }}
            />
          </Pressable>
        </View>

        {/* ============================================================
            2. BOLD DISTANCE + SPLIT DROPDOWN ACTION PILL (Uploaded Reference Style)
           ============================================================ */}
        <View style={styles.bodyPad}>
          <View style={styles.distanceActionRow}>
            <View className="flex-row items-center flex-1 min-w-0 mr-2.5">
              <Ionicons name="location" size={24} color={colors.brand.ink} />
              <Text
                style={styles.distanceHero}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.78}
              >
                {job.distance}
              </Text>
            </View>

            <GlossySplitDropdown
              primaryLabel={isArtisan ? "Navigate" : "Track Live"}
              primaryIcon="navigate"
              onPrimaryPress={() =>
                router.push(
                  `/booking-tracking/${encodeURIComponent(trackingTargetId)}` as any
                )
              }
              options={
                isArtisan
                  ? [
                      {
                        id: "map",
                        label: "Open Live Radar Map",
                        subtitle: "View client pin & route",
                        icon: "map-outline",
                        onPress: () => router.push("/explore" as any),
                      },
                      {
                        id: "quote",
                        label:
                          linkedBooking?.isLiveApi &&
                          (linkedBooking.status === "Arrived" ||
                            linkedBooking.status === "In Progress")
                            ? "Request On-Site Add-On"
                            : "Send Custom Quote",
                        subtitle:
                          linkedBooking?.isLiveApi &&
                          (linkedBooking.status === "Arrived" ||
                            linkedBooking.status === "In Progress")
                            ? "Propose extra parts or labor"
                            : "Adjust labor & materials",
                        icon: "pricetag-outline",
                        onPress: () => {
                          setQuoteModalMode(
                            linkedBooking?.isLiveApi &&
                              (linkedBooking.status === "Arrived" ||
                                linkedBooking.status === "In Progress")
                              ? "adjustment"
                              : "quote"
                          );
                          setShowCustomQuote(true);
                        },
                      },
                      {
                        id: "status",
                        label: "Update Job Stage",
                        subtitle: "En route, arrived, working",
                        icon: "layers-outline",
                        onPress: () => setShowStatusModal(true),
                      },
                      {
                        id: "chat",
                        label: `Message ${job.client.name}`,
                        subtitle: "Open direct chat thread",
                        icon: "chatbubble-ellipses-outline",
                        onPress: () =>
                          router.push({
                            pathname: "/(tabs)/support",
                            params: {
                              tab: "messages",
                              ...(linkedBooking?.isLiveApi
                                ? { chatBookingId: linkedBooking.id }
                                : {
                                    artisanId: matchedArtisan.id,
                                    artisanName: job.client.name,
                                  }),
                            },
                          } as any),
                      },
                    ]
                  : [
                      {
                        id: "schedule",
                        label: "Schedule / Reschedule",
                        subtitle: "Pick arrival window",
                        icon: "calendar-outline",
                        onPress: () => {
                          startBooking(matchedArtisan, {
                            serviceTitle: job.title,
                            mode: "scheduled",
                            address: savedAddress,
                          });
                          router.push("/booking" as any);
                        },
                      },
                      {
                        id: "pro",
                        label: "Inspect Assigned Pro",
                        subtitle: `${matchedArtisan.name} • ★ ${matchedArtisan.rating}`,
                        icon: "person-outline",
                        onPress: () =>
                          router.push(`/artisan/${matchedArtisan.id}` as any),
                      },
                      {
                        id: "safety",
                        label: "Safety Shield & PIN",
                        subtitle: visibleCustomerPin
                          ? `Handshake PIN ${visibleCustomerPin}`
                          : "Escrow & safety protection",
                        icon: "shield-checkmark-outline",
                        onPress: () => setShowSafetyModal(true),
                      },
                      ...(!isAuthenticated
                        ? [
                            {
                              id: "alert",
                              label: "Simulate Arrival Alert",
                              subtitle: "Preview live arrival modal",
                              icon: "notifications-outline" as const,
                              onPress: () =>
                                triggerLiveAlert({
                                  id: `al-${Date.now()}`,
                                  eyebrow: "LIVE ARRIVAL ALERT",
                                  title: `${matchedArtisan.name} Has Arrived!`,
                                  message: `Your ${matchedArtisan.trade.toLowerCase()} is outside ${savedAddress}. Share your Handshake PIN only after work is completed.`,
                                  badgeText: job.title,
                                  securityPin: visibleCustomerPin ?? undefined,
                                  avatar: matchedArtisan.avatarSource,
                                  primaryLabel: "Open Live Tracker",
                                  primaryRoute: `/booking-tracking/${encodeURIComponent(trackingTargetId)}`,
                                  secondaryLabel: "Close",
                                }),
                            },
                          ]
                        : []),
                    ]
              }
            />
          </View>

          <Text style={styles.addressText}>
            {liveJobPosting?.address || linkedBooking?.address || savedAddress}
          </Text>

          <View className="flex-row items-center justify-between mt-1.5 mb-5">
            <View className="flex-row items-center flex-1 mr-2">
              <Text style={styles.statusBlue}>
                {linkedBooking?.status || "Active Now"}
              </Text>
              <Text style={styles.hoursMuted} numberOfLines={1}>
                {" "}
                • {job.postedAgo} • Safe Pay
              </Text>
            </View>

            <View className="flex-row items-center">
              <Ionicons name="star" size={14} color={colors.brand.royal} />
              <Text style={styles.ratingBold}>
                {" "}
                {isArtisan ? job.client.rating : matchedArtisan.rating}{" "}
                <Text style={styles.ratingMuted}>
                  ({isArtisan ? job.client.reviews : matchedArtisan.reviews})
                </Text>
              </Text>
            </View>
          </View>

          {/* ============================================================
              3. INTERACTIVE 5-THUMBNAIL SITE PHOTO GALLERY
             ============================================================ */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbStrip}
            style={styles.horizontalStrip}
          >
            {gallery.map((img, idx) => {
              const active = idx === selectedMediaIdx;
              return (
                <Pressable
                  key={`jgal-${idx}`}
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
              4. HORIZONTAL GLOSSY SPEC / FACILITIES TILES (6 Detailed Specs)
             ============================================================ */}
          <View className="flex-row items-center justify-between mb-3">
            <Text style={styles.sectionHeading}>Job Specifications</Text>
            <Text style={styles.seeAllLink}>{job.serviceType}</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.specStrip}
            style={styles.horizontalStrip}
          >
            {specTiles.map((tile) => (
              <View key={tile.label} style={styles.facilityTile}>
                <View style={styles.facilityIconBox}>
                  <Ionicons
                    name={tile.icon}
                    size={19}
                    color={colors.brand.royal}
                  />
                </View>
                <Text style={styles.facilityLabel}>{tile.label}</Text>
              </View>
            ))}
          </ScrollView>

          {/* ============================================================
              5. LIVE PROGRESS TIMELINE (Connected to Tracking & Bookings)
             ============================================================ */}
          <View className="flex-row items-center justify-between mb-2.5">
            <Text style={styles.sectionHeading}>Job Progress</Text>
            <Pressable
              onPress={() =>
                router.push(
                  `/booking-tracking/${encodeURIComponent(trackingTargetId)}` as any
                )
              }
            >
              <Text style={styles.seeAllLink}>Live Tracker »</Text>
            </Pressable>
          </View>

          <View style={styles.whiteCard}>
            <View style={styles.timelineRow}>
              {TIMELINE_STEPS.map((st, idx) => {
                const done = idx <= activeTimelineIdx;
                return (
                  <View key={st} style={styles.timelineStep}>
                    <View
                      style={[
                        styles.timelineBar,
                        done && { backgroundColor: colors.brand.royal },
                      ]}
                    />
                    <Text
                      style={[
                        styles.timelineLabel,
                        done && { color: colors.brand.royal },
                      ]}
                    >
                      {st}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* ============================================================
              6. DETAILED SCOPE OF WORK & CHECKLIST
             ============================================================ */}
          <Text style={[styles.sectionHeading, { marginBottom: 10 }]}>
            Scope of Work & Checklist
          </Text>
          <View style={styles.whiteCard}>
            <Text style={styles.aboutText}>{job.description}</Text>

            <View style={styles.checklistWrap}>
              {scopeChecklist.map((item) => (
                <View key={item} className="flex-row items-start">
                  <View style={styles.checkDot}>
                    <Ionicons name="checkmark" size={11} color="#FFFFFF" />
                  </View>
                  <Text style={styles.checkText}>{item}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* ============================================================
              7. TRANSPARENT COST / ESCROW / NET PAYOUT BREAKDOWN
             ============================================================ */}
          <Text style={[styles.sectionHeading, { marginBottom: 10 }]}>
            {isArtisan ? "Artisan Payout Breakdown" : "Price & Protection Breakdown"}
          </Text>
          <View style={styles.whiteCard}>
            {isArtisan ? (
              <>
                <View style={styles.costRow}>
                  <Text style={styles.costMuted}>Client Job Budget</Text>
                  <Text style={styles.costVal}>{job.budget}</Text>
                </View>
                <View style={styles.costRow}>
                  <Text style={styles.costMuted}>Platform Service Fee (10%)</Text>
                  <Text style={styles.costVal}>
                    -₦{platformFee.toLocaleString()}
                  </Text>
                </View>
                <View style={styles.costDivider} />
                <View style={styles.costRow}>
                  <Text style={styles.costTotalLabel}>Net Take-Home Payout</Text>
                  <Text style={styles.costTotalVal}>
                    ₦{artisanNetPayout.toLocaleString()}
                  </Text>
                </View>
              </>
            ) : linkedBooking?.pricingBreakdown ? (
              <>
                <View style={styles.costRow}>
                  <Text style={styles.costMuted}>Base Labor</Text>
                  <Text style={styles.costVal}>
                    ₦{linkedBooking.pricingBreakdown.baseLabor.toLocaleString()}
                  </Text>
                </View>
                <View style={styles.costRow}>
                  <Text style={styles.costMuted}>Call-Out &amp; Inspection</Text>
                  <Text style={styles.costVal}>
                    ₦{linkedBooking.pricingBreakdown.diagnosticFee.toLocaleString()}
                  </Text>
                </View>
                {linkedBooking.pricingBreakdown.expressFee > 0 ? (
                  <View style={styles.costRow}>
                    <Text style={styles.costMuted}>Express Dispatch</Text>
                    <Text style={styles.costVal}>
                      ₦{linkedBooking.pricingBreakdown.expressFee.toLocaleString()}
                    </Text>
                  </View>
                ) : null}
                {linkedBooking.pricingBreakdown.materialsAllowance > 0 ? (
                  <View style={styles.costRow}>
                    <Text style={styles.costMuted}>Materials Allowance</Text>
                    <Text style={styles.costVal}>
                      ₦{linkedBooking.pricingBreakdown.materialsAllowance.toLocaleString()}
                    </Text>
                  </View>
                ) : null}
                {linkedBooking.pricingBreakdown.promoDiscount > 0 ? (
                  <View style={styles.costRow}>
                    <Text style={styles.costMuted}>
                      Promo ({linkedBooking.pricingBreakdown.promoCode})
                    </Text>
                    <Text style={styles.costVal}>
                      -₦{linkedBooking.pricingBreakdown.promoDiscount.toLocaleString()}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.costDivider} />
                <View style={styles.costRow}>
                  <Text style={styles.costTotalLabel}>Total Protected</Text>
                  <Text style={styles.costTotalVal}>
                    ₦{customerTotal.toLocaleString()}
                  </Text>
                </View>
              </>
            ) : (
              <>
                <View style={styles.costRow}>
                  <Text style={styles.costMuted}>
                    {linkedBooking ? "Agreed Service Total" : "Estimated Labor"}
                  </Text>
                  <Text style={styles.costVal}>{job.budget}</Text>
                </View>
                {!linkedBooking ? (
                  <View style={styles.costRow}>
                    <Text style={styles.costMuted}>Call-Out &amp; Inspection</Text>
                    <Text style={styles.costVal}>₦1,500</Text>
                  </View>
                ) : null}
                <View style={styles.costRow}>
                  <Text style={styles.costMuted}>Escrow Protection</Text>
                  <Text style={styles.costVal}>Included</Text>
                </View>
                <View style={styles.costDivider} />
                <View style={styles.costRow}>
                  <Text style={styles.costTotalLabel}>Total Protected</Text>
                  <Text style={styles.costTotalVal}>
                    ₦{customerTotal.toLocaleString()}
                  </Text>
                </View>
              </>
            )}
          </View>

          {/* ============================================================
              8. COUNTERPARTY CARD (Client for Artisan / Assigned Pro for Customer)
             ============================================================ */}
          <Text style={[styles.sectionHeading, { marginBottom: 10 }]}>
            {isArtisan ? "Verified Client" : "Matched Artisan"}
          </Text>

          <Pressable
            onPress={() => {
              playMotionSound("whoosh");
              if (!isArtisan) {
                router.push(`/artisan/${matchedArtisan.id}` as any);
              } else {
                router.push({
                  pathname: "/(tabs)/support",
                  params: {
                    tab: "messages",
                    ...(linkedBooking?.isLiveApi
                      ? { chatBookingId: linkedBooking.id }
                      : {}),
                  },
                } as any);
              }
            }}
            style={styles.counterpartyCard}
          >
            <Image
              source={isArtisan ? job.client.avatar : matchedArtisan.avatarSource}
              style={styles.counterAvatar}
              resizeMode="cover"
            />
            <View className="flex-1 ml-3">
              <View className="flex-row items-center">
                <Text style={styles.counterName}>
                  {isArtisan ? job.client.name : matchedArtisan.name}
                </Text>
                <Ionicons
                  name="checkmark-circle"
                  size={15}
                  color={colors.brand.royal}
                  style={{ marginLeft: 5 }}
                />
              </View>
              <Text style={styles.counterSub}>
                {isArtisan
                  ? `★ ${job.client.rating} • ${job.client.reviews} verified hires • Fast payer`
                  : `${matchedArtisan.trade} • ★ ${matchedArtisan.rating} (${matchedArtisan.reviews})`}
              </Text>
            </View>

            <View style={styles.counterChevron}>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={colors.brand.royal}
              />
            </View>
          </Pressable>

          {/* ============================================================
              8B. PHASE 3 — LIVE ARTISAN QUOTES (On Customer Job Postings)
             ============================================================ */}
          {liveJobPosting ? (
            <View style={{ marginBottom: 16 }}>
              <View className="flex-row items-center justify-between mb-2.5">
                <Text style={styles.sectionHeading}>
                  {isArtisan
                    ? "Your Submitted Quote"
                    : `Artisan Quotes (${liveJobPosting.quotes.length})`}
                </Text>
                <Text style={styles.seeAllLink}>
                  {liveJobPosting.status.toUpperCase()}
                </Text>
              </View>

              {liveJobPosting.quotes.length === 0 ? (
                <View style={styles.whiteCard}>
                  <Text style={styles.aboutText}>
                    {isArtisan
                      ? "You haven't submitted a quote on this job yet. Tap 'Send Quote' below to send your itemized labor and materials proposal."
                      : "Verified artisans near you have been notified. Quotes will appear here as they respond."}
                  </Text>
                </View>
              ) : (
                liveJobPosting.quotes.map((q) => (
                  <View key={q.id} style={styles.whiteCard}>
                    <View className="flex-row items-center justify-between mb-2">
                      <View className="flex-1 mr-2">
                        <Text style={styles.counterName}>{q.artisanName}</Text>
                        <Text style={styles.counterSub}>
                          {q.artisanTrade} • ★ {q.artisanRating.toFixed(1)} •{" "}
                          {q.estimatedDuration}
                        </Text>
                      </View>
                      <Text style={styles.costTotalVal}>
                        ₦{q.totalAmount.toLocaleString()}
                      </Text>
                    </View>
                    <View style={styles.costRow}>
                      <Text style={styles.costMuted}>Labor</Text>
                      <Text style={styles.costVal}>
                        ₦{q.laborFee.toLocaleString()}
                      </Text>
                    </View>
                    <View style={styles.costRow}>
                      <Text style={styles.costMuted}>Materials</Text>
                      <Text style={styles.costVal}>
                        ₦{q.materialsFee.toLocaleString()}
                      </Text>
                    </View>
                    {q.note ? (
                      <Text style={[styles.aboutText, { marginTop: 6 }]}>
                        {q.note}
                      </Text>
                    ) : null}

                    {!isArtisan &&
                    liveJobPosting.status === "open" &&
                    q.status === "pending" ? (
                      <View style={{ marginTop: 12 }}>
                        <GlossyButton
                          title={`Accept Quote & Fund Escrow • ₦${q.totalAmount.toLocaleString()}`}
                          variant="blue"
                          size="sm"
                          loading={acceptingQuoteId === q.id}
                          onPress={async () => {
                            if (acceptingQuoteId) return;
                            setAcceptingQuoteId(q.id);
                            try {
                              const accepted =
                                await acceptQuoteMutation.mutateAsync({
                                  postingId: liveJobPosting.id,
                                  payload: {
                                    quoteId: q.id,
                                    timezoneOffsetMinutes:
                                      -new Date().getTimezoneOffset(),
                                  },
                                });
                              const payRes = await payBookingEscrow(
                                accepted.booking.id,
                                "card"
                              );
                              setCelebrateTick((t) => t + 1);
                              showIsland({
                                title: payRes.isPaid
                                  ? "Quote Accepted & Funded!"
                                  : "Quote Accepted — Pay Escrow",
                                subtitle: `${q.artisanName} assigned (${accepted.booking.bookingCode})`,
                                tone: payRes.isPaid ? "reward" : "info",
                              });
                              router.replace(
                                `/job/${encodeURIComponent(accepted.booking.id)}` as any
                              );
                            } catch (err) {
                              showIsland({
                                title: "Could Not Accept Quote",
                                subtitle:
                                  err instanceof Error
                                    ? err.message
                                    : "Please try again.",
                                tone: "warning",
                              });
                            } finally {
                              setAcceptingQuoteId(null);
                            }
                          }}
                        />
                      </View>
                    ) : (
                      <View style={{ marginTop: 8 }}>
                        <Text style={styles.seeAllLink}>
                          Status: {q.status.toUpperCase()}
                        </Text>
                      </View>
                    )}
                  </View>
                ))
              )}
            </View>
          ) : null}

          {/* ============================================================
              8C. PHASE 2 — ON-SITE SCOPE ADJUSTMENTS / CHANGE ORDERS
             ============================================================ */}
          {bookingAdjustments.length > 0 && linkedBooking ? (
            <View style={{ marginBottom: 16 }}>
              <Text style={[styles.sectionHeading, { marginBottom: 10 }]}>
                On-Site Scope Adjustments ({bookingAdjustments.length})
              </Text>
              {bookingAdjustments.map((adj) => (
                <View key={adj.id} style={styles.whiteCard}>
                  <View className="flex-row items-center justify-between mb-1">
                    <Text style={styles.counterName}>
                      +₦{adj.deltaAmount.toLocaleString()} Add-On
                    </Text>
                    <Text style={styles.seeAllLink}>
                      {adj.status.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.aboutText}>{adj.reason}</Text>
                  <Text style={[styles.costMuted, { marginTop: 4 }]}>
                    Labor: ₦{adj.extraLabor.toLocaleString()} • Materials: ₦
                    {adj.extraMaterials.toLocaleString()}
                  </Text>
                  {!isArtisan && adj.status === "pending" ? (
                    <View className="flex-row gap-2.5 mt-3">
                      <View style={{ flex: 1 }}>
                        <GlossyButton
                          title="Approve Add-On"
                          variant="blue"
                          size="sm"
                          loading={respondAdjustmentMutation.isPending}
                          onPress={async () => {
                            await respondAdjustmentMutation.mutateAsync({
                              bookingId: linkedBooking.id,
                              adjustmentId: adj.id,
                              action: "approve",
                            });
                            showIsland({
                              title: "Adjustment Approved",
                              subtitle: `Booking total updated by +₦${adj.deltaAmount.toLocaleString()}`,
                              tone: "success",
                            });
                          }}
                        />
                      </View>
                      <View style={{ flex: 0.7 }}>
                        <GlossyButton
                          title="Decline"
                          variant="whiteBlue"
                          size="sm"
                          disabled={respondAdjustmentMutation.isPending}
                          onPress={async () => {
                            await respondAdjustmentMutation.mutateAsync({
                              bookingId: linkedBooking.id,
                              adjustmentId: adj.id,
                              action: "reject",
                            });
                            showIsland({
                              title: "Adjustment Declined",
                              subtitle: "Original agreed price remains unchanged",
                              tone: "info",
                            });
                          }}
                        />
                      </View>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}

          {/* ============================================================
              9. HANDSHAKE PIN & SAFETY PROTECTION CARD
             ============================================================ */}
          <Pressable
            onPress={() => setShowSafetyModal(true)}
            style={styles.safetyStrip}
          >
            <View className="flex-row items-center flex-1 mr-2">
              <View style={styles.safetyIconBox}>
                <Ionicons
                  name="shield-checkmark"
                  size={19}
                  color={colors.brand.royal}
                />
              </View>
              <View className="flex-1">
                <Text style={styles.safetyTitle}>
                  Safe Pay &amp; Handshake PIN Protection
                </Text>
                <Text style={styles.safetySub}>
                  {isArtisan
                    ? "Ask the client for their 4-digit PIN once the work is complete"
                    : "Share your 4-digit PIN only after the job is completed"}
                </Text>
              </View>
            </View>
            {visibleCustomerPin ? (
              <View style={styles.pinPill}>
                <Text selectable style={styles.pinPillText}>
                  {visibleCustomerPin}
                </Text>
              </View>
            ) : null}
          </Pressable>

          {/* Customer Unpaid Escrow CTA */}
          {isUnpaidLiveBooking ? (
            <Pressable
              disabled={isPayingEscrow}
              onPress={handlePayLinkedBooking}
              style={[
                styles.safetyStrip,
                {
                  marginTop: 12,
                  borderColor: colors.brand.royal,
                  backgroundColor: colors.brand.iceTint,
                },
              ]}
            >
              <View className="flex-row items-center flex-1 mr-2">
                <View style={styles.safetyIconBox}>
                  <Ionicons name="card" size={19} color={colors.brand.royal} />
                </View>
                <View className="flex-1">
                  <Text style={styles.safetyTitle}>
                    Payment Pending — Fund Escrow
                  </Text>
                  <Text style={styles.safetySub}>
                    Complete Bachs.io checkout to lock in your appointment
                  </Text>
                </View>
              </View>
              <View style={styles.pinPill}>
                <Text style={styles.pinPillText}>
                  {isPayingEscrow ? "..." : "Pay Now"}
                </Text>
              </View>
            </Pressable>
          ) : null}

          {/* Customer Review CTA for Completed Bookings */}
          {!isArtisan && linkedBooking?.status === "Completed" ? (
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                router.push(
                  `/booking/rate?bookingId=${encodeURIComponent(linkedBooking.id)}` as any
                );
              }}
              style={[styles.safetyStrip, { marginTop: 12 }]}
            >
              <View className="flex-row items-center flex-1 mr-2">
                <View style={styles.safetyIconBox}>
                  <Ionicons name="star" size={19} color={colors.brand.royal} />
                </View>
                <View className="flex-1">
                  <Text style={styles.safetyTitle}>
                    {linkedBooking.hasReview
                      ? `You rated this job ${(linkedBooking.reviewRating ?? 5).toFixed(1)}★`
                      : "Rate & Review Your Pro"}
                  </Text>
                  <Text style={styles.safetySub}>
                    {linkedBooking.hasReview
                      ? "Tap to view or update your review & photos"
                      : "Share stars, photos & feedback to help neighbors"}
                  </Text>
                </View>
              </View>
              <View style={styles.pinPill}>
                <Text style={styles.pinPillText}>
                  {linkedBooking.hasReview ? "Edit" : "Rate"}
                </Text>
              </View>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      {/* ============================================================
          10. BOTTOM CURVED GLOSSY WAVE PRICE & SPLIT ACTION BAR (Uploaded Reference Style)
         ============================================================ */}
      <View style={[styles.bottomWaveWrap, { height: bottomWaveHeight }]}>
        <Svg
          width={SCREEN_WIDTH}
          height={bottomWaveHeight}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <Defs>
            <LinearGradient id="jobWave" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#D7EAFF" stopOpacity="0.98" />
              <Stop offset="55%" stopColor="#EFF6FF" stopOpacity="0.98" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Path d={wavePath} fill="url(#jobWave)" />
        </Svg>

        <View
          style={[
            styles.bottomWaveContent,
            { paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.bottomPriceEyebrow}>
              {isArtisan ? "Net Payout" : "Total Estimate"}
            </Text>
            <Text
              style={styles.bottomPriceValue}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              maxFontSizeMultiplier={1.15}
            >
              ₦{(isArtisan ? artisanNetPayout : customerTotal).toLocaleString()}
            </Text>
          </View>

          <GlossySplitDropdown
            primaryLabel={
              isArtisan
                ? liveJobPosting
                  ? liveJobPosting.hasSubmittedQuote
                    ? "Update Quote"
                    : "Send Quote"
                  : linkedBooking?.isLiveApi
                    ? linkedBooking.status === "Pending"
                      ? "Accept Booking"
                      : linkedBooking.status === "In Progress"
                        ? "Complete w/ PIN"
                        : "Update Stage"
                    : isApplied
                      ? "Update Stage"
                      : "Accept Job"
                : liveJobPosting
                  ? liveJobPosting.bookingId
                    ? "Open Booking"
                    : "Compare Quotes"
                  : isUnpaidLiveBooking
                    ? isPayingEscrow
                      ? "Opening..."
                      : "Pay Escrow"
                    : "Book Service"
            }
            primaryIcon={
              isArtisan
                ? liveJobPosting
                  ? "pricetag-outline"
                  : linkedBooking?.status === "In Progress"
                    ? "shield-checkmark-outline"
                    : isApplied ||
                        (linkedBooking?.isLiveApi &&
                          linkedBooking.status !== "Pending")
                      ? "layers-outline"
                      : "checkmark-circle-outline"
                : isUnpaidLiveBooking
                  ? "card-outline"
                  : "arrow-forward"
            }
            menuDirection="up"
            alignMenu="right"
            onPrimaryPress={() => {
              if (isArtisan) {
                if (liveJobPosting) {
                  setQuoteModalMode("quote");
                  setShowCustomQuote(true);
                } else if (linkedBooking?.isLiveApi) {
                  if (linkedBooking.status === "Pending") {
                    void handleArtisanAccept();
                  } else if (linkedBooking.status === "In Progress") {
                    setShowCompletionModal(true);
                  } else {
                    setShowStatusModal(true);
                  }
                } else if (isApplied) {
                  setShowStatusModal(true);
                } else {
                  void handleArtisanAccept();
                }
              } else if (liveJobPosting) {
                if (liveJobPosting.bookingId) {
                  router.push(
                    `/job/${encodeURIComponent(liveJobPosting.bookingId)}` as any
                  );
                } else {
                  showIsland({
                    title: `${liveJobPosting.quotes.length} Quote(s) Received`,
                    subtitle: "Scroll up to compare and accept an artisan quote",
                    tone: "info",
                  });
                }
              } else if (isUnpaidLiveBooking) {
                void handlePayLinkedBooking();
              } else {
                startBooking(matchedArtisan, {
                  serviceTitle: job.title,
                  address: savedAddress,
                });
                router.push("/booking" as any);
              }
            }}
            options={
              isArtisan
                ? [
                    {
                      id: "quote",
                      label: "Submit Custom Quote",
                      subtitle: "Propose labor & parts",
                      icon: "pricetag-outline",
                      onPress: () => setShowCustomQuote(true),
                    },
                    {
                      id: "chat",
                      label: "Message Client",
                      subtitle: job.client.name,
                      icon: "chatbubble-ellipses-outline",
                      onPress: () =>
                        router.push({
                          pathname: "/(tabs)/support",
                          params: {
                            tab: "messages",
                            ...(linkedBooking?.isLiveApi
                              ? { chatBookingId: linkedBooking.id }
                              : {}),
                          },
                        } as any),
                    },
                    {
                      id: "bookings",
                      label: "View My Bookings",
                      subtitle: "Go to active schedule",
                      icon: "calendar-outline",
                      onPress: () => router.push("/(tabs)/jobs"),
                    },
                  ]
                : [
                    {
                      id: "track",
                      label: "Open Live GPS Tracker",
                      subtitle: "View artisan ETA",
                      icon: "navigate-outline",
                      onPress: () =>
                        router.push(
                          `/booking-tracking/${encodeURIComponent(trackingTargetId)}` as any
                        ),
                    },
                    {
                      id: "artisan",
                      label: "View Artisan Profile",
                      subtitle: matchedArtisan.name,
                      icon: "person-outline",
                      onPress: () =>
                        router.push(`/artisan/${matchedArtisan.id}` as any),
                    },
                    {
                      id: "safety",
                      label: "Safety Shield",
                      subtitle: "PIN & 24/7 support",
                      icon: "shield-checkmark-outline",
                      onPress: () => setShowSafetyModal(true),
                    },
                    ...(linkedBooking && linkedBooking.isLiveApi
                      ? [
                          {
                            id: "dispute",
                            label: "Report Payment Issue",
                            subtitle: "Escalate to Trust & Safety",
                            icon: "shield-outline" as const,
                            onPress: () =>
                              router.push(
                                `/(tabs)/support?tab=disputes&bookingId=${encodeURIComponent(
                                  linkedBooking.id
                                )}` as any
                              ),
                          },
                        ]
                      : []),
                    ...(linkedBooking && linkedBooking.tab === "Upcoming"
                      ? [
                          {
                            id: "cancel",
                            label: "Cancel Booking",
                            subtitle: "Cancel this live appointment",
                            icon: "close-circle-outline" as const,
                            onPress: () => {
                              cancelBooking(
                                linkedBooking.id,
                                "Cancelled by customer from booking details"
                              );
                              showIsland({
                                title: "Booking Cancelled",
                                subtitle: linkedBooking.service,
                                tone: "warning",
                              });
                              router.replace("/(tabs)/jobs");
                            },
                          },
                        ]
                      : []),
                  ]
            }
          />
        </View>
      </View>

      {/* CONNECTED MODALS */}
      <CustomQuoteModal
        visible={showCustomQuote}
        job={job}
        onClose={() => setShowCustomQuote(false)}
        onSubmitQuote={async (quote) => {
          const total = quote.laborFee + quote.materialsFee;

          if (
            isAuthenticated &&
            quoteModalMode === "adjustment" &&
            linkedBooking?.isLiveApi
          ) {
            try {
              await createAdjustmentMutation.mutateAsync({
                bookingId: linkedBooking.id,
                payload: {
                  reason:
                    quote.note.trim() ||
                    "Additional on-site labor or replacement parts required",
                  extraLabor: quote.laborFee,
                  extraMaterials: quote.materialsFee,
                },
              });
              setCelebrateTick((t) => t + 1);
              showIsland({
                title: "On-Site Add-On Sent!",
                subtitle: `Client notified to approve +₦${total.toLocaleString()}`,
                tone: "reward",
              });
            } catch (err) {
              showIsland({
                title: "Add-On Failed",
                subtitle:
                  err instanceof Error
                    ? err.message
                    : "Could not submit on-site adjustment.",
                tone: "warning",
              });
            }
            setShowCustomQuote(false);
            return;
          }

          if (isAuthenticated && liveJobPosting) {
            try {
              await submitQuoteMutation.mutateAsync({
                postingId: liveJobPosting.id,
                payload: {
                  laborFee: quote.laborFee,
                  materialsFee: quote.materialsFee,
                  estimatedDuration: quote.duration,
                  warrantyDays: 14,
                  note: quote.note,
                },
              });
              setCelebrateTick((t) => t + 1);
              showIsland({
                title: "Quote Sent to Client!",
                subtitle: `${liveJobPosting.clientName} notified`,
                badgeText: `₦${total.toLocaleString()}`,
                tone: "reward",
              });
            } catch (err) {
              showIsland({
                title: "Quote Failed",
                subtitle:
                  err instanceof Error
                    ? err.message
                    : "Could not submit quote.",
                tone: "warning",
              });
            }
            setShowCustomQuote(false);
            return;
          }

          applyToJobLead(job.id, job.title, total, job.client.name);
          setCelebrateTick((t) => t + 1);
          showIsland({
            title: "Custom Quote Sent!",
            subtitle: `Sent to ${job.client.name}`,
            badgeText: `₦${total.toLocaleString()}`,
            tone: "reward",
          });
          setShowCustomQuote(false);
        }}
      />

      <JobStatusActionModal
        visible={showStatusModal}
        jobTitle={job.title}
        clientName={job.client.name}
        currentStatus={
          linkedBooking?.status === "Cancelled"
            ? "Pending"
            : (linkedBooking?.status ?? "Confirmed")
        }
        onClose={() => setShowStatusModal(false)}
        onUpdateStatus={(nextStatus) => {
          if (linkedBooking) {
            updateBookingStatus(linkedBooking.id, nextStatus);
          }
          showIsland({
            title: `Job: ${nextStatus}`,
            subtitle: `${job.client.name} notified live`,
            tone: "success",
          });
        }}
        onRequestCompletionCode={() => {
          setShowStatusModal(false);
          if (linkedBooking) {
            setShowCompletionModal(true);
          }
        }}
        onCallClient={() => {
          const phone = linkedBooking?.clientPhone?.trim();
          if (phone) {
            void Linking.openURL(`tel:${phone.replace(/\s+/g, "")}`);
          } else {
            showIsland({
              title: "Phone Unavailable",
              subtitle: "Use in-app messaging to contact the client",
              icon: "chatbubble-ellipses",
              tone: "info",
            });
          }
        }}
        onChatClient={() =>
          router.push({
            pathname: "/(tabs)/support",
            params: {
              tab: "messages",
              ...(linkedBooking?.isLiveApi
                ? { chatBookingId: linkedBooking.id }
                : {}),
            },
          } as any)
        }
      />

      <JobCompletionModal
        visible={showCompletionModal}
        jobTitle={linkedBooking?.service || job.title}
        clientName={linkedBooking?.clientName || job.client.name}
        expectedPin={linkedBooking?.securityPin}
        onClose={() => setShowCompletionModal(false)}
        onVerifyPin={async (pin) => {
          if (!linkedBooking) return;
          await verifyBookingPinAsync(linkedBooking.id, pin);
        }}
        onSuccessCompletion={() => {
          setShowCompletionModal(false);
          setCelebrateTick((t) => t + 1);
          showIsland({
            title: "Job Completed!",
            subtitle: "Handshake PIN verified",
            badgeText: `+₦${artisanNetPayout.toLocaleString()}`,
            tone: "reward",
          });
        }}
      />

      <SafetyToolkitModal
        visible={showSafetyModal}
        artisanName={matchedArtisan.name}
        securityPin={visibleCustomerPin ?? undefined}
        onClose={() => setShowSafetyModal(false)}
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
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 10,
  },
  headerCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.94)",
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  headerTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 16.5,
    color: colors.brand.ink,
    flexShrink: 1,
  },
  rolePillBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.94)",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 4,
    ...shadows.card,
  },
  rolePillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: colors.brand.royal,
  },
  playOverlayBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "rgba(22, 100, 246, 0.36)",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  bodyPad: {
    paddingHorizontal: 20,
  },
  distanceActionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    zIndex: 45,
  },
  distanceHero: {
    flexShrink: 1,
    fontFamily: "Poppins-Bold",
    fontSize: 28,
    color: colors.brand.ink,
    marginLeft: 6,
  },
  addressText: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.slate,
  },
  statusBlue: {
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
  horizontalStrip: {
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: 18,
  },
  thumbStrip: {
    gap: 10,
    paddingVertical: 4,
    paddingRight: 8,
  },
  specStrip: {
    gap: 10,
    paddingVertical: 4,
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
    fontSize: 16.5,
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
    paddingVertical: 13,
    paddingHorizontal: 8,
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
    fontSize: 11.5,
    color: colors.brand.ink,
  },
  whiteCard: {
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 15,
    marginBottom: 18,
    ...shadows.card,
  },
  timelineRow: {
    flexDirection: "row",
    gap: 8,
  },
  timelineStep: {
    flex: 1,
  },
  timelineBar: {
    height: 5,
    borderRadius: 99,
    backgroundColor: colors.brand.iceTint,
    marginBottom: 6,
  },
  timelineLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10.5,
    color: colors.brand.muted,
    textAlign: "center",
  },
  aboutText: {
    fontFamily: "Poppins-Regular",
    fontSize: 13.5,
    lineHeight: 21,
    color: colors.brand.slate,
  },
  checklistWrap: {
    marginTop: 12,
    gap: 9,
  },
  checkDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.brand.royal,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
    marginTop: 2,
  },
  checkText: {
    flex: 1,
    fontFamily: "Poppins-Medium",
    fontSize: 13,
    color: colors.brand.ink,
    lineHeight: 19,
  },
  costRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  costMuted: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.slate,
  },
  costVal: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  costDivider: {
    height: 1,
    backgroundColor: colors.brand.iceBorder,
    marginVertical: 6,
  },
  costTotalLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.ink,
  },
  costTotalVal: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    color: colors.brand.royal,
  },
  counterpartyCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 13,
    marginBottom: 14,
    ...shadows.card,
  },
  counterAvatar: {
    width: 50,
    height: 50,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.brand.iceTint,
  },
  counterName: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
  },
  counterSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  counterChevron: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
  },
  safetyStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.brand.iceTint,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorderStrong,
    padding: 13,
    marginBottom: 10,
  },
  safetyIconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  safetyTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  safetySub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  pinPill: {
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  pinPillText: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    letterSpacing: 2,
    color: "#FFFFFF",
  },
  bottomWaveWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 30,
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
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  bottomPriceValue: {
    fontFamily: "Poppins-Bold",
    fontSize: 22,
    color: colors.brand.ink,
  },
});
