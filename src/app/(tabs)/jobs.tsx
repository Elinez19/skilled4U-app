import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  CancelBookingModal,
  JobCompletionModal,
  JobStatusActionModal,
  LiveTrackingModal,
  TrackingData,
} from "../../components/modals";
import {
  CelebrationBurst,
  DeckCardItem,
  DeckModeSwitcher,
  DeckViewMode,
  GlossyBackdrop,
  GlossyButton,
  GlossyCard,
  InteractiveDeck,
  SlideConfirmStatus,
  SlideToConfirm,
} from "../../components/motion";
import { colors, gradients, shadows } from "../../constants/theme";
import {
  BookingTab,
  LiveBooking,
  useMarketplace,
} from "../../context/MarketplaceContext";
import { useDynamicIsland } from "../../motion/DynamicIslandContext";
import { triggerLightHaptic, triggerSelectionHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";

type LayoutSurface = "deck" | "board";

const TONES: DeckCardItem["tone"][] = ["blue", "cobalt", "sky", "ice"];

export default function BookingsScreen() {
  const { showIsland } = useDynamicIsland();
  const params = useLocalSearchParams<{ view?: string }>();
  const {
    role,
    setRole,
    isAuthenticated,
    isArtisanVerified,
    bookings,
    isBookingsLoading,
    bookingsError,
    activeBooking,
    updateBookingStatus,
    updateBookingStatusAsync,
    verifyBookingPinAsync,
    cancelBooking,
    payBookingEscrow,
    refreshMarketplace,
    openPendingApprovalModal,
  } = useMarketplace();

  const isArtisanLocked =
    isAuthenticated && role === "artisan" && !isArtisanVerified;

  const [refreshing, setRefreshing] = useState(false);
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshMarketplace();
    } finally {
      setRefreshing(false);
    }
  }, [refreshMarketplace]);

  const [activeTab, setActiveTab] = useState<BookingTab>("Upcoming");
  const [deckMode, setDeckMode] = useState<DeckViewMode>("Slant");
  const [surface, setSurface] = useState<LayoutSurface>("deck");

  // Physical Action Board state (Video 00:33–00:39)
  const [boardIndex, setBoardIndex] = useState(0);
  const [boardSlideStatus, setBoardSlideStatus] =
    useState<SlideConfirmStatus>("idle");
  const [completedBoardIds, setCompletedBoardIds] = useState<string[]>([]);
  const [celebrateTick, setCelebrateTick] = useState(0);

  // Modals
  const [trackingData, setTrackingData] = useState<TrackingData | null>(null);
  const [selectedArtisanJob, setSelectedArtisanJob] =
    useState<LiveBooking | null>(null);
  const [completingArtisanJob, setCompletingArtisanJob] =
    useState<LiveBooking | null>(null);
  const [cancellingBooking, setCancellingBooking] =
    useState<LiveBooking | null>(null);

  useEffect(() => {
    if (params.view === "tracking" && activeBooking) {
      setTrackingData({
        id: activeBooking.id,
        artisanName: activeBooking.artisanName,
        artisanTrade: activeBooking.artisanTrade,
        service: activeBooking.service,
        avatar: activeBooking.avatar,
        status:
          activeBooking.status === "On the Way" ? "On the Way" : "Confirmed",
        etaMinutes: activeBooking.etaMinutes,
        securityCode: activeBooking.securityPin,
        address: activeBooking.address,
        price: activeBooking.price,
      });
    }
  }, [activeBooking, params.view]);

  const filteredBookings = useMemo(
    () => bookings.filter((b) => b.tab === activeTab),
    [activeTab, bookings]
  );

  // Convert active bookings into DeckCardItem[] for our 4-Mode InteractiveDeck
  const deckItems: DeckCardItem[] = useMemo(() => {
    return filteredBookings.map((b, idx) => ({
      id: b.id,
      title: b.service,
      subtitle: role === "artisan" ? b.clientName : b.artisanName,
      meta: role === "artisan" ? b.distance : b.address.split(",")[0],
      amountLabel: b.price,
      statusLabel:
        role === "customer" && b.isLiveApi && b.tab === "Upcoming" && b.paymentStatus === "unpaid"
          ? "Payment Pending"
          : role === "customer" && b.status === "Completed" && b.hasReview
            ? `Rated ★ ${(b.reviewRating ?? 5).toFixed(1)}`
            : b.status,
      progress:
        b.status === "Completed"
          ? 1
          : b.status === "In Progress"
            ? 0.85
            : b.status === "On the Way" || b.status === "Arrived"
              ? 0.72
              : b.status === "Confirmed"
                ? 0.48
                : 0.24,
      progressHint: b.dateTime,
      slideLabel:
        role === "artisan"
          ? b.status === "Completed"
            ? "Slide to view receipt"
            : b.status === "In Progress"
              ? "Slide to enter PIN & complete"
              : "Slide to update job stage"
          : b.isLiveApi && b.tab === "Upcoming" && b.paymentStatus === "unpaid"
            ? "Slide to pay escrow"
            : b.status === "Completed"
              ? b.hasReview
                ? `Rated ★ ${(b.reviewRating ?? 5).toFixed(1)} · Edit review`
                : "Slide to rate service"
              : "Slide to track live",
      tone: TONES[idx % TONES.length],
      avatar: role === "artisan" ? b.jobImage : b.avatar,
      icon:
        role === "artisan"
          ? "construct"
          : b.service.toLowerCase().includes("electr") ||
              b.service.toLowerCase().includes("fan")
            ? "flash"
            : b.service.toLowerCase().includes("carpent")
              ? "hammer"
              : "water",
    }));
  }, [filteredBookings, role]);

  const handleDeckCardPress = (item: DeckCardItem) => {
    const found = bookings.find((b) => b.id === item.id);
    if (!found) return;
    playMotionSound("whoosh");

    if (role === "artisan") {
      if (found.status === "Completed" || found.status === "Cancelled") {
        router.push(`/job/${found.jobId}` as any);
      } else {
        setSelectedArtisanJob(found);
      }
      return;
    }

    if (found.isLiveApi && found.tab === "Upcoming" && found.paymentStatus === "unpaid") {
      void payBookingEscrow(found.id, "card")
        .then((res) => {
          showIsland({
            title: res.isPaid ? "Escrow Payment Funded!" : "Payment Still Pending",
            subtitle: res.isPaid
              ? `${found.service} is now protected in escrow`
              : "Complete checkout in the browser to fund escrow.",
            tone: res.isPaid ? "reward" : "warning",
          });
        })
        .catch((err) => {
          showIsland({
            title: "Payment Error",
            subtitle: err instanceof Error ? err.message : "Could not launch checkout.",
            tone: "warning",
          });
        });
      return;
    }

    if (found.status === "Completed") {
      router.push(`/booking/rate?bookingId=${encodeURIComponent(found.id)}` as any);
    } else {
      router.push(`/job/${found.jobId}` as any);
    }
  };

  const handleDeckSlideConfirm = (item: DeckCardItem) => {
    const found = bookings.find((b) => b.id === item.id);
    if (!found) return;

    if (role === "artisan") {
      if (found.status === "Completed" || found.status === "Cancelled") {
        router.push(`/job/${found.jobId}` as any);
        return;
      }
      // Backend POST /verify-pin requires status === "in_progress";
      // otherwise open JobStatusActionModal to advance stage first.
      if (found.status === "In Progress") {
        setCompletingArtisanJob(found);
      } else {
        setSelectedArtisanJob(found);
      }
      return;
    }

    if (found.isLiveApi && found.tab === "Upcoming" && found.paymentStatus === "unpaid") {
      void payBookingEscrow(found.id, "card")
        .then((res) => {
          showIsland({
            title: res.isPaid ? "Escrow Payment Funded!" : "Payment Still Pending",
            subtitle: res.isPaid
              ? `${found.service} is now protected in escrow`
              : "Complete checkout in the browser to fund escrow.",
            tone: res.isPaid ? "reward" : "warning",
          });
        })
        .catch((err) => {
          showIsland({
            title: "Payment Error",
            subtitle: err instanceof Error ? err.message : "Could not launch checkout.",
            tone: "warning",
          });
        });
      return;
    }

    if (found.status === "Completed") {
      router.push(`/booking/rate?bookingId=${encodeURIComponent(found.id)}` as any);
    } else {
      showIsland({
        title: `${found.artisanName} • Live GPS`,
        subtitle: `Arriving in ${found.etaMinutes} mins • ${found.service}`,
        avatar: found.avatar,
        tone: "info",
      });
      router.push(`/booking-tracking/${encodeURIComponent(found.id)}` as any);
    }
  };

  // Physical Action Board Slide-to-Complete Flow (Video 00:34–00:39)
  const boardItems = deckItems;
  const activeBoardItem =
    boardItems[boardIndex % Math.max(boardItems.length, 1)];
  const activeBoardBooking = bookings.find((b) => b.id === activeBoardItem?.id);
  const allBoardDone =
    boardItems.length > 0 &&
    boardItems.every((it) => completedBoardIds.includes(it.id));

  const handleBoardSlideConfirm = async () => {
    if (!activeBoardItem || !activeBoardBooking) return;

    if (role === "artisan") {
      if (activeBoardBooking.status === "Completed" || activeBoardBooking.status === "Cancelled") {
        router.push(`/job/${activeBoardBooking.jobId}` as any);
      } else if (activeBoardBooking.status === "In Progress") {
        setCompletingArtisanJob(activeBoardBooking);
      } else {
        setSelectedArtisanJob(activeBoardBooking);
      }
      setBoardSlideStatus("idle");
      return;
    }

    // Customer: if unpaid live booking, launch escrow payment checkout
    if (
      activeBoardBooking.isLiveApi &&
      activeBoardBooking.tab === "Upcoming" &&
      activeBoardBooking.paymentStatus === "unpaid"
    ) {
      setBoardSlideStatus("loading");
      try {
        const res = await payBookingEscrow(activeBoardBooking.id, "card");
        showIsland({
          title: res.isPaid ? "Escrow Payment Funded!" : "Payment Pending",
          subtitle: res.isPaid
            ? `${activeBoardBooking.service} is now protected in escrow`
            : "Complete checkout in the browser to fund escrow.",
          tone: res.isPaid ? "reward" : "warning",
        });
      } catch (err) {
        showIsland({
          title: "Payment Error",
          subtitle:
            err instanceof Error ? err.message : "Could not launch checkout.",
          tone: "warning",
        });
      } finally {
        setBoardSlideStatus("idle");
      }
      return;
    }

    // Customer: only "In Progress" bookings can transition to "Completed"
    if (activeBoardBooking.status !== "In Progress") {
      setBoardSlideStatus("idle");
      if (activeBoardBooking.status === "Completed") {
        router.push(
          `/booking/rate?bookingId=${encodeURIComponent(activeBoardBooking.id)}` as any
        );
      } else {
        router.push(
          `/booking-tracking/${encodeURIComponent(activeBoardBooking.id)}` as any
        );
      }
      return;
    }

    setBoardSlideStatus("loading");
    showIsland({
      title: "Confirming completion...",
      subtitle: activeBoardItem.title,
      tone: "loading",
    });

    try {
      await updateBookingStatusAsync(activeBoardBooking.id, "Completed");
      setBoardSlideStatus("done");
      setCelebrateTick((t) => t + 1);
      setCompletedBoardIds((prev) =>
        prev.includes(activeBoardItem.id)
          ? prev
          : [...prev, activeBoardItem.id]
      );
      showIsland({
        title: "Job Completed!",
        subtitle: "Rate your pro & confirm escrow payout",
        badgeText: activeBoardItem.amountLabel,
        tone: "reward",
      });
      setTimeout(() => {
        setBoardSlideStatus("idle");
        router.push(
          `/booking/rate?bookingId=${encodeURIComponent(activeBoardBooking.id)}` as any
        );
      }, 600);
    } catch (err) {
      setBoardSlideStatus("idle");
      showIsland({
        title: "Could Not Complete",
        subtitle:
          err instanceof Error
            ? err.message
            : "Unable to confirm completion right now.",
        tone: "warning",
      });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GlossyBackdrop variant="app" />
      <CelebrationBurst triggerKey={celebrateTick} />

      {/* Top Header with 4-Mode Deck Switcher (Video 00:14–00:32) */}
      <View className="flex-row items-center justify-between px-5 pt-2 pb-3">
        <View>
          <Text style={styles.eyebrowText}>
            {deckItems.length} {activeTab.toLowerCase()} •{" "}
            {role === "artisan" ? "Artisan" : "Client"}
          </Text>
          <Text style={styles.pageTitle}>Bookings</Text>
        </View>

        <View className="flex-row items-center gap-2">
          {!isAuthenticated ? (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setRole(role === "customer" ? "artisan" : "customer");
                setBoardIndex(0);
              }}
              style={styles.smallGlassPill}
            >
              <Ionicons name="swap-horizontal" size={14} color={colors.brand.royal} />
            </Pressable>
          ) : null}

          {surface === "deck" ? (
            <DeckModeSwitcher mode={deckMode} onChange={setDeckMode} />
          ) : null}
        </View>
      </View>

      {/* Surface Switcher: 4-Mode Interactive Deck <-> Action Board (Video 00:33) */}
      <View className="px-5 mb-3">
        <View style={styles.surfaceSegment}>
          {(
            [
              { id: "deck", label: "Interactive Deck", icon: "layers-outline" },
              { id: "board", label: "Action Board", icon: "checkmark-done-outline" },
            ] as const
          ).map((tab) => {
            const active = surface === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  triggerSelectionHaptic();
                  setSurface(tab.id);
                }}
                style={styles.surfaceTab}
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
                    styles.surfaceTabText,
                    { color: active ? "#FFFFFF" : colors.brand.ink },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  maxFontSizeMultiplier={1.15}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Status Filter Pills: Upcoming | Completed | Cancelled */}
      <View className="flex-row justify-between px-5 mb-4">
        {(["Upcoming", "Completed", "Cancelled"] as BookingTab[]).map(
          (tab) => {
            const isActive = activeTab === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => {
                  triggerSelectionHaptic();
                  setActiveTab(tab);
                  setBoardIndex(0);
                }}
                style={[
                  styles.statusPill,
                  isActive ? styles.statusPillActive : styles.statusPillIdle,
                ]}
              >
                <Text
                  style={[
                    styles.statusPillLabel,
                    { color: isActive ? "#FFFFFF" : colors.brand.slate },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  maxFontSizeMultiplier={1.15}
                >
                  {tab}
                </Text>
              </Pressable>
            );
          }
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
        {bookingsError ? (
          <GlossyCard
            variant="white"
            style={{ marginBottom: 12 }}
            contentStyle={{ padding: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
          >
            <Text style={{ fontFamily: "Poppins-Medium", fontSize: 12.5, color: "#B91C1C", flex: 1, marginRight: 8 }}>
              {bookingsError}
            </Text>
            <Pressable onPress={handleRefresh}>
              <Text style={{ fontFamily: "Poppins-SemiBold", fontSize: 12.5, color: colors.brand.royal }}>
                Retry
              </Text>
            </Pressable>
          </GlossyCard>
        ) : null}

        {isArtisanLocked ? (
          <GlossyCard variant="white" contentStyle={styles.emptyCard}>
            <LinearGradient
              colors={[...gradients.glossyBlue]}
              style={styles.emptyIconCircle}
            >
              <Ionicons name="lock-closed" size={26} color="#FFFFFF" />
            </LinearGradient>
            <Text style={styles.emptyTitle}>Pending Admin Approval</Text>
            <Text style={styles.emptySub}>
              Job bookings and applications will unlock here once an admin
              approves your artisan application.
            </Text>
            <View style={{ width: "100%", marginTop: 16 }}>
              <GlossyButton
                title="View Approval Notice"
                variant="blue"
                size="md"
                onPress={() => openPendingApprovalModal()}
              />
            </View>
          </GlossyCard>
        ) : isBookingsLoading && deckItems.length === 0 ? (
          <GlossyCard variant="white" contentStyle={styles.emptyCard}>
            <ActivityIndicator size="large" color={colors.brand.royal} />
            <Text style={[styles.emptySub, { marginTop: 12 }]}>
              Loading your bookings...
            </Text>
          </GlossyCard>
        ) : deckItems.length === 0 ? (
          <GlossyCard variant="white" contentStyle={styles.emptyCard}>
            <LinearGradient
              colors={[...gradients.glossyBlue]}
              style={styles.emptyIconCircle}
            >
              <Ionicons
                name={role === "artisan" ? "briefcase-outline" : "calendar-outline"}
                size={28}
                color="#FFFFFF"
              />
            </LinearGradient>
            <Text style={styles.emptyTitle}>No {activeTab.toLowerCase()} bookings</Text>
            <Text style={styles.emptySub}>
              {role === "artisan"
                ? activeTab === "Upcoming"
                  ? "Accepted client bookings and active jobs will appear here. Open Live Job Radar to find nearby requests."
                  : `You have no ${activeTab.toLowerCase()} jobs yet.`
                : activeTab === "Upcoming"
                  ? "Book a verified pro near you or check another status tab."
                  : `You have no ${activeTab.toLowerCase()} bookings yet.`}
            </Text>
            {activeTab === "Upcoming" ? (
              <View style={{ width: "100%", marginTop: 16 }}>
                <GlossyButton
                  title={
                    role === "artisan"
                      ? "Open Live Job Radar"
                      : "Instant Pro Dispatch"
                  }
                  variant="blue"
                  size="md"
                  rightIcon={
                    role === "artisan" ? "radio-outline" : "flash-outline"
                  }
                  onPress={() => {
                    if (role === "artisan") {
                      router.push("/job-radar" as any);
                    } else {
                      router.push("/booking/instant-dispatch" as any);
                    }
                  }}
                />
              </View>
            ) : null}
          </GlossyCard>
        ) : surface === "deck" ? (
          <InteractiveDeck
            items={deckItems}
            mode={deckMode}
            onModeChange={setDeckMode}
            onCardPress={handleDeckCardPress}
            onSlideConfirm={handleDeckSlideConfirm}
            onNewActionPress={() => {
              if (role === "artisan") {
                router.push("/job-radar" as any);
              } else {
                router.push("/booking/instant-dispatch" as any);
              }
            }}
            newActionLabel={
              role === "artisan" ? "Open Live Job Radar" : "Instant Pro Dispatch"
            }
          />
        ) : (
          /* ============================================================
             PHYSICAL ACTION BOARD (Faithful to Video 00:33–00:39!)
             Glossy tactile board with handle accent, live SlideToConfirm,
             completion badge gallery, and bottom mini switcher strip.
             ============================================================ */
          <Animated.View
            entering={FadeInDown.duration(260)}
            layout={LinearTransition.springify()}
            style={styles.actionBoardCard}
          >
            {/* Right-Edge Glossy Handle Accent (matching Video 00:33) */}
            <View pointerEvents="none" style={styles.boardSideHandle} />

            {allBoardDone ? (
              <View style={styles.allDoneWrap}>
                <View style={styles.stickerCluster}>
                  {boardItems.slice(0, 4).map((b, idx) => (
                    <LinearGradient
                      key={b.id}
                      colors={
                        idx % 2 === 0
                          ? [...gradients.glossyBlue]
                          : [...gradients.glossySky]
                      }
                      style={[
                        styles.doneBadgeOrb,
                        {
                          transform: [
                            { rotate: `${(idx - 1.5) * 10}deg` },
                          ],
                        },
                      ]}
                    >
                      <Ionicons name={b.icon} size={26} color="#FFFFFF" />
                    </LinearGradient>
                  ))}
                </View>

                <Text style={styles.allDoneTitle}>All done!</Text>
                <Text style={styles.allDoneSub}>
                  Every active booking is confirmed. Great work!
                </Text>

                {!isAuthenticated ? (
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      setCompletedBoardIds([]);
                      setBoardIndex(0);
                    }}
                    style={styles.resetBoardBtn}
                  >
                    <Text style={styles.resetBoardBtnText}>Reset Demo Board</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : activeBoardItem ? (
              <>
                {/* Hero Visual Sticker */}
                <View style={styles.boardHeroStage}>
                  <LinearGradient
                    colors={[...gradients.glossyBlue]}
                    style={styles.boardAvatarOuter}
                  >
                    {activeBoardItem.avatar ? (
                      <Image
                        source={activeBoardItem.avatar}
                        style={styles.boardAvatarImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <Ionicons
                        name={activeBoardItem.icon}
                        size={48}
                        color="#FFFFFF"
                      />
                    )}
                  </LinearGradient>

                  <Pressable
                    onPress={() => {
                      if (activeBoardBooking) {
                        playMotionSound("whoosh");
                        router.push(`/job/${activeBoardBooking.jobId}` as any);
                      }
                    }}
                    style={styles.boardFloatingPill}
                  >
                    <Ionicons
                      name="shield-checkmark"
                      size={13}
                      color={colors.brand.royal}
                    />
                    <Text style={styles.boardFloatingText}>
                      {activeBoardItem.statusLabel} • Details →
                    </Text>
                  </Pressable>
                </View>

                {/* Title + Price */}
                <View className="flex-row items-baseline justify-between mb-1">
                  <Text style={styles.boardTitle} numberOfLines={1}>
                    {activeBoardItem.title}
                  </Text>
                  <Text style={styles.boardPrice}>
                    {activeBoardItem.amountLabel}
                  </Text>
                </View>
                <Text style={styles.boardQuote}>
                  &ldquo;{activeBoardItem.subtitle} • {activeBoardItem.progressHint}&rdquo;
                </Text>

                {/* Tactile Slide-to-Complete Pill */}
                <SlideToConfirm
                  label={
                    role === "artisan"
                      ? activeBoardBooking?.status === "In Progress"
                        ? "Slide to enter PIN & complete"
                        : "Slide to update job stage"
                      : activeBoardBooking?.isLiveApi &&
                          activeBoardBooking?.paymentStatus === "unpaid"
                        ? "Slide to fund escrow"
                        : activeBoardBooking?.status === "In Progress"
                          ? "Slide to confirm completion"
                          : activeBoardBooking?.status === "Completed"
                            ? "Slide to rate pro"
                            : "Slide to track live"
                  }
                  loadingLabel={
                    role === "artisan" ? "Updating..." : "Processing..."
                  }
                  doneLabel="Completed!"
                  status={boardSlideStatus}
                  onConfirm={handleBoardSlideConfirm}
                  variant="blue"
                  style={{ marginTop: 16, marginBottom: 18 }}
                />

                {/* Bottom Mini Job Switcher Strip (Video 00:33) */}
                <View style={styles.miniStripRow}>
                  {boardItems.slice(0, 4).map((it, idx) => {
                    const isFocused = idx === boardIndex;
                    const isDone = completedBoardIds.includes(it.id);
                    return (
                      <Pressable
                        key={it.id}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setBoardIndex(idx);
                          setBoardSlideStatus("idle");
                        }}
                        style={[
                          styles.miniThumbCard,
                          isFocused && styles.miniThumbActive,
                        ]}
                      >
                        <View style={styles.miniThumbCircle}>
                          <Ionicons
                            name={isDone ? "checkmark" : it.icon}
                            size={16}
                            color={
                              isDone
                                ? colors.semantic.success
                                : colors.brand.royal
                            }
                          />
                        </View>
                        <Text
                          style={styles.miniThumbPrice}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.75}
                          maxFontSizeMultiplier={1.1}
                        >
                          {isDone ? "✓ Done" : it.amountLabel}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}
          </Animated.View>
        )}
      </ScrollView>

      {/* ============================================================
          MODALS
         ============================================================ */}
      <LiveTrackingModal
        visible={!!trackingData}
        data={trackingData}
        onClose={() => setTrackingData(null)}
        onCallArtisan={() => {
          const matched = bookings.find((b) => b.id === trackingData?.id);
          const phone = matched?.artisanPhone?.trim();
          if (phone) {
            void Linking.openURL(`tel:${phone.replace(/\s+/g, "")}`);
          } else {
            showIsland({
              title: "Phone Unavailable",
              subtitle: "Use in-app messaging to contact your pro",
              icon: "chatbubble-ellipses",
              tone: "info",
            });
          }
        }}
        onChatArtisan={(name) => {
          const targetBookingId = trackingData?.id;
          const matched = bookings.find((b) => b.id === targetBookingId);
          setTrackingData(null);
          router.push({
            pathname: "/(tabs)/support",
            params: {
              tab: "messages",
              artisanName: name,
              ...(matched?.isLiveApi
                ? { chatBookingId: matched.id }
                : matched?.artisanId
                  ? { artisanId: matched.artisanId }
                  : {}),
            },
          } as any);
        }}
      />

      <JobStatusActionModal
        visible={!!selectedArtisanJob}
        jobTitle={selectedArtisanJob?.service}
        clientName={selectedArtisanJob?.clientName}
        currentStatus={
          selectedArtisanJob?.status === "Cancelled"
            ? "Pending"
            : (selectedArtisanJob?.status ?? "Confirmed")
        }
        onClose={() => setSelectedArtisanJob(null)}
        onUpdateStatus={(newStatus) => {
          if (selectedArtisanJob) {
            updateBookingStatus(selectedArtisanJob.id, newStatus);
          }
          setSelectedArtisanJob(null);
          showIsland({
            title: `Status: ${newStatus}`,
            subtitle: "Client notified in real time",
            tone: "info",
          });
        }}
        onRequestCompletionCode={() => {
          const target = selectedArtisanJob;
          setSelectedArtisanJob(null);
          if (target) setCompletingArtisanJob(target);
        }}
        onCallClient={() => {
          const phone = selectedArtisanJob?.clientPhone?.trim();
          if (phone) {
            void Linking.openURL(`tel:${phone.replace(/\s+/g, "")}`);
          } else {
            showIsland({
              title: "Phone Unavailable",
              subtitle: "Use in-app chat to contact the client",
              icon: "chatbubble-ellipses",
              tone: "info",
            });
          }
        }}
        onChatClient={() => {
          const target = selectedArtisanJob;
          setSelectedArtisanJob(null);
          router.push({
            pathname: "/(tabs)/support",
            params: {
              tab: "messages",
              ...(target?.isLiveApi ? { chatBookingId: target.id } : {}),
            },
          } as any);
        }}
      />

      <JobCompletionModal
        visible={!!completingArtisanJob}
        jobTitle={completingArtisanJob?.service || "Service Job"}
        clientName={completingArtisanJob?.clientName || "Client"}
        expectedPin={completingArtisanJob?.securityPin}
        onClose={() => setCompletingArtisanJob(null)}
        onVerifyPin={async (pin) => {
          if (!completingArtisanJob) return;
          await verifyBookingPinAsync(completingArtisanJob.id, pin);
        }}
        onSuccessCompletion={() => {
          setCompletingArtisanJob(null);
          setCelebrateTick((t) => t + 1);
          showIsland({
            title: "Job Completed!",
            subtitle: "Handshake PIN verified",
            badgeText: completingArtisanJob?.price ?? "+₦15,000",
            tone: "reward",
          });
        }}
      />

      <CancelBookingModal
        visible={!!cancellingBooking}
        artisanName={cancellingBooking?.artisanName}
        onClose={() => setCancellingBooking(null)}
        onConfirmCancel={(reason) => {
          if (cancellingBooking) {
            cancelBooking(cancellingBooking.id, reason);
          }
          setCancellingBooking(null);
          showIsland({
            title: "Booking Cancelled",
            subtitle: "Escrow refund initiated via Bachs.io",
            tone: "warning",
          });
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  eyebrowText: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: colors.brand.slate,
  },
  pageTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 28,
    lineHeight: 34,
    color: colors.brand.ink,
  },
  smallGlassPill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.94)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  surfaceSegment: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.88)",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 4,
    ...shadows.card,
  },
  surfaceTab: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 999,
    overflow: "hidden",
  },
  surfaceTabText: {
    flexShrink: 1,
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    marginLeft: 5,
    includeFontPadding: false,
  },
  statusPill: {
    width: "31.5%",
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    overflow: "hidden",
  },
  statusPillActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
    ...shadows.blueGlow,
  },
  statusPillIdle: {
    backgroundColor: "rgba(255,255,255,0.9)",
    borderColor: colors.brand.iceBorder,
  },
  statusPillLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    includeFontPadding: false,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 118,
  },
  emptyCard: {
    alignItems: "center",
    padding: 28,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 17,
    color: colors.brand.ink,
    marginBottom: 4,
  },
  emptySub: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.slate,
    textAlign: "center",
  },
  // Physical Action Board (Video 00:33–00:39)
  actionBoardCard: {
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderRadius: 34,
    borderCurve: "continuous",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    padding: 22,
    paddingRight: 28,
    position: "relative",
    ...shadows.raised,
  },
  boardSideHandle: {
    position: "absolute",
    right: 10,
    top: 38,
    width: 8,
    height: 128,
    borderRadius: 99,
    backgroundColor: "#DCEBFF",
    borderWidth: 1,
    borderColor: "#FFFFFF",
  },
  boardHeroStage: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    marginBottom: 20,
  },
  boardAvatarOuter: {
    width: 138,
    height: 138,
    borderRadius: 69,
    borderWidth: 5,
    borderColor: "#FFFFFF",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    ...shadows.blueGlow,
  },
  boardAvatarImg: {
    width: "100%",
    height: "100%",
  },
  boardFloatingPill: {
    marginTop: -16,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 14,
    paddingVertical: 5,
    ...shadows.card,
  },
  boardFloatingText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.ink,
    marginLeft: 5,
  },
  boardTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 20,
    color: colors.brand.ink,
    flex: 1,
    marginRight: 10,
  },
  boardPrice: {
    fontFamily: "Poppins-Bold",
    fontSize: 20,
    color: colors.brand.royal,
  },
  boardQuote: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.slate,
  },
  miniStripRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  miniThumbCard: {
    flex: 1,
    backgroundColor: "#F5F9FF",
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: "center",
  },
  miniThumbActive: {
    backgroundColor: "#FFFFFF",
    borderColor: colors.brand.royal,
    ...shadows.card,
  },
  miniThumbCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  miniThumbPrice: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10.5,
    color: colors.brand.ink,
  },
  allDoneWrap: {
    alignItems: "center",
    paddingVertical: 28,
  },
  stickerCluster: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
    marginBottom: 20,
  },
  doneBadgeOrb: {
    width: 64,
    height: 64,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    ...shadows.blueGlow,
  },
  allDoneTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 24,
    color: colors.brand.ink,
    marginBottom: 4,
  },
  allDoneSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 13.5,
    color: colors.brand.slate,
    textAlign: "center",
    marginBottom: 16,
  },
  resetBoardBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.iceBorderStrong,
  },
  resetBoardBtnText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.royal,
  },
});
