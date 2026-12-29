import { InteractiveMapCanvas } from "@/components/location/InteractiveMapCanvas";
import {
  CancelBookingModal,
  JobCompletionModal,
  SafetyToolkitModal,
} from "@/components/modals";
import {
  CelebrationBurst,
  GlossyBackdrop,
  GlossyButton,
  RollingNumber,
} from "@/components/motion";
import { colors, gradients, shadows } from "@/constants/theme";
import { BookingStatus, useMarketplace } from "@/context/MarketplaceContext";
import { ARTISANS } from "@/data/artisans";
import { useUpdateArtisanLocationMutation } from "@/hooks/useBookings";
import { useDynamicIsland } from "@/motion/DynamicIslandContext";
import { triggerLightHaptic, triggerSelectionHaptic } from "@/motion/haptics";
import { playMotionSound } from "@/motion/sounds";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const STAGES: {
  label: string;
  eta: string;
  subtitle: string;
  bookingStatus: BookingStatus;
}[] = [
  {
    label: "Matched",
    eta: "15",
    subtitle: "Artisan accepted your request",
    bookingStatus: "Confirmed",
  },
  {
    label: "En Route",
    eta: "12",
    subtitle: "Heading to your location now",
    bookingStatus: "On the Way",
  },
  {
    label: "Arrived",
    eta: "0",
    subtitle: "Artisan is at location • Share PIN only when work is done",
    bookingStatus: "Arrived",
  },
  {
    label: "Working",
    eta: "0",
    subtitle: "Service in progress • Share PIN on completion",
    bookingStatus: "In Progress",
  },
];

// Full-Screen Uber-Style Live Artisan Arrival & Dispatch Tracker
export default function LiveBookingTrackingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { showIsland } = useDynamicIsland();
  const {
    isAuthenticated,
    role,
    artisans,
    bookings,
    activeBooking,
    coords: userCoords,
    updateBookingStatus,
    updateBookingStatusAsync,
    verifyBookingPinAsync,
    cancelBooking,
    payBookingEscrow,
    triggerLiveAlert,
  } = useMarketplace();

  // Resolve booking by bookingId first, falling back to artisanId for legacy deep links
  const liveBooking = useMemo(
    () =>
      bookings.find((b) => b.id === id) ??
      bookings.find((b) => b.artisanId === id && b.tab === "Upcoming") ??
      activeBooking,
    [activeBooking, bookings, id]
  );

  const artisan = useMemo(() => {
    const pool = artisans.length > 0 ? artisans : ARTISANS;
    const targetArtisanId = liveBooking?.artisanId || id;
    return (
      pool.find((a) => a.id === targetArtisanId) ??
      ARTISANS.find((a) => a.id === targetArtisanId) ??
      pool[0]
    );
  }, [artisans, id, liveBooking?.artisanId]);

  const derivedStageIdx = useMemo(() => {
    switch (liveBooking?.status) {
      case "In Progress":
      case "Completed":
        return 3;
      case "Arrived":
        return 2;
      case "On the Way":
        return 1;
      default:
        return 0;
    }
  }, [liveBooking?.status]);

  const [coords, setCoords] = useState(userCoords);
  const [stageIdx, setStageIdx] = useState(derivedStageIdx);
  const [showSafety, setShowSafety] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [celebrateTick, setCelebrateTick] = useState(0);
  const updateLocationMutation = useUpdateArtisanLocationMutation();

  // Periodic GPS heartbeat every 20s while an authenticated artisan is en route
  useEffect(() => {
    if (!isAuthenticated || role !== "artisan" || stageIdx !== 1) return;
    let active = true;

    const pushHeartbeat = async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (!perm.granted || !active) return;
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!active) return;
        setCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        updateLocationMutation.mutate({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      } catch {
        // Ignore transient GPS errors
      }
    };

    void pushHeartbeat();
    const timer = setInterval(() => {
      void pushHeartbeat();
    }, 20_000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isAuthenticated, role, stageIdx, updateLocationMutation]);

  useEffect(() => {
    setCoords(userCoords);
  }, [userCoords]);

  useEffect(() => {
    setStageIdx(derivedStageIdx);
  }, [derivedStageIdx]);

  const currentStage = STAGES[stageIdx] ?? STAGES[0];
  const displayPin =
    role !== "artisan" && liveBooking?.securityPin ? liveBooking.securityPin : "";
  const isCustomerUnpaid = Boolean(
    role !== "artisan" &&
      isAuthenticated &&
      liveBooking?.isLiveApi &&
      liveBooking.tab === "Upcoming" &&
      liveBooking.paymentStatus === "unpaid"
  );
  const canCustomerCancel = Boolean(
    role !== "artisan" &&
      liveBooking &&
      (liveBooking.status === "Pending" ||
        liveBooking.status === "Confirmed" ||
        liveBooking.status === "On the Way")
  );
  const counterpartyPhone =
    role === "artisan"
      ? liveBooking?.clientPhone
      : liveBooking?.artisanPhone || artisan.phone;

  const handleStageSelect = (idx: number) => {
    // Only artisans can advance dispatch stages; customers view live server state read-only
    if (role !== "artisan") {
      showIsland({
        title: "Live Status Synced",
        subtitle: `Current stage: ${currentStage.label}. Your artisan updates arrival progress live.`,
        tone: "info",
      });
      return;
    }
    triggerSelectionHaptic();
    playMotionSound("tick");
    setStageIdx(idx);
    const stage = STAGES[idx];
    if (liveBooking) {
      updateBookingStatus(liveBooking.id, stage.bookingStatus);
    }
    if (idx === 2) {
      triggerLiveAlert({
        id: `arrived-${Date.now()}`,
        eyebrow: "ARTISAN ARRIVED",
        title: `${artisan.name} is outside`,
        message: `Share your verified Handshake PIN after ${liveBooking?.service || "service"} is completed.`,
        badgeText: "AT GATE",
        securityPin: displayPin,
        avatar: artisan.avatarSource,
        primaryLabel: "Got It",
        primaryRoute: `/booking-tracking/${liveBooking?.id || artisan.id}`,
      });
    } else if (idx === 3) {
      setCelebrateTick((t) => t + 1);
      showIsland({
        title: "Work Started!",
        subtitle: `${artisan.name} is now working on your job`,
        tone: "success",
      });
    }
  };

  return (
    <View style={styles.root}>
      <GlossyBackdrop variant="app" />
      <CelebrationBurst triggerKey={celebrateTick} />

      {/* Full-Screen Live GPS Map */}
      <InteractiveMapCanvas
        lat={coords.lat}
        lon={coords.lon}
        zoom={15}
        mapLayer="streets"
        pinSize="md"
        defaultDimensions={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.65 }}
        onPinMoved={(lat, lon) => setCoords({ lat, lon })}
        containerStyle={styles.mapFill}
        renderOverlays={() => (
          <>
            <View pointerEvents="none" style={styles.vehicleBadgeWrap}>
              <LinearGradient
                colors={[...gradients.glossyBlue]}
                style={styles.vehicleBadge}
              >
                <Ionicons name="car" size={18} color="#FFFFFF" />
              </LinearGradient>
            </View>
          </>
        )}
      />

      {/* Top Floating Back + Live ETA Pill + Safety Shield */}
      <View style={[styles.topOverlay, { top: Math.max(insets.top + 8, 42) }]}>
        <Pressable
          onPress={() => {
            triggerLightHaptic();
            playMotionSound("tap");
            router.back();
          }}
          style={styles.topCircleBtn}
        >
          <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
        </Pressable>

        <View style={styles.etaFloatingPill}>
          <View style={styles.liveDot} />
          <Text style={styles.etaFloatingText}>
            {currentStage.label} •{" "}
            {stageIdx < 2 ? `${currentStage.eta} mins ETA` : "At Location"}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            playMotionSound("pop");
            setShowSafety(true);
          }}
          style={styles.safetyCircleBtn}
        >
          <Ionicons name="shield-checkmark" size={19} color={colors.brand.royal} />
        </Pressable>
      </View>

      {/* Bottom Uber-Style Glossy Arrival Sheet */}
      <View
        style={[
          styles.bottomSheet,
          { paddingBottom: Math.max(insets.bottom + 14, 24) },
        ]}
      >
        <View style={styles.handlePill} />

        {/* Live ETA + Security PIN Row */}
        <View className="flex-row items-center justify-between mb-4">
          <View>
            <Text style={styles.stageEyebrow}>{currentStage.subtitle}</Text>
            <RollingNumber
              value={stageIdx < 2 ? currentStage.eta : "00"}
              suffix={stageIdx < 2 ? "mins away" : "arrived"}
              fontSize={30}
              color={colors.brand.ink}
            />
          </View>

          {displayPin ? (
            <Pressable
              onPress={() => setShowSafety(true)}
              style={styles.pinBadge}
            >
              <Text style={styles.pinLabel}>PIN</Text>
              <Text selectable style={styles.pinCode}>
                {displayPin}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Interactive 4-Step Progress Bar (tap to simulate live progress) */}
        <View style={styles.stepperRow}>
          {STAGES.map((st, idx) => {
            const done = idx <= stageIdx;
            return (
              <Pressable
                key={st.label}
                onPress={() => handleStageSelect(idx)}
                style={styles.stepItem}
              >
                <View
                  style={[
                    styles.stepBar,
                    done && { backgroundColor: colors.brand.royal },
                  ]}
                />
                <Text
                  style={[
                    styles.stepLabel,
                    done && { color: colors.brand.royal },
                  ]}
                >
                  {st.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Artisan Card with Quick Call & Chat */}
        <View style={styles.proRow}>
          <Image
            source={artisan.avatarSource}
            style={styles.proAvatar}
            resizeMode="cover"
          />
          <View className="flex-1 ml-3">
            <Text style={styles.proName}>{artisan.name}</Text>
            <Text style={styles.proTrade}>
              {artisan.trade} • ★ {artisan.rating}
            </Text>
          </View>

          <View className="flex-row gap-2">
            <Pressable
              onPress={() => {
                playMotionSound("tap");
                if (counterpartyPhone) {
                  void Linking.openURL(
                    `tel:${counterpartyPhone.replace(/\s+/g, "")}`
                  );
                } else {
                  showIsland({
                    title: "Phone Unavailable",
                    subtitle: "Use in-app chat to message directly",
                    icon: "chatbubble-ellipses",
                    tone: "info",
                  });
                }
              }}
              style={styles.commCircle}
            >
              <Ionicons name="call" size={18} color={colors.brand.royal} />
            </Pressable>

            <Pressable
              onPress={() => {
                playMotionSound("tap");
                router.push({
                  pathname: "/(tabs)/support",
                  params: {
                    tab: "messages",
                    ...(liveBooking?.isLiveApi
                      ? { chatBookingId: liveBooking.id }
                      : {
                          artisanId: artisan.id,
                          artisanName: artisan.name,
                        }),
                  },
                } as any);
              }}
              style={styles.commCircle}
            >
              <Ionicons
                name="chatbubble-ellipses"
                size={18}
                color={colors.brand.royal}
              />
            </Pressable>
          </View>
        </View>

        {/* Bottom Actions — Role-Aware */}
        <View className="flex-row gap-2.5 mt-4">
          <View style={{ flex: 0.42, minWidth: 0 }}>
            <GlossyButton
              title={canCustomerCancel ? "Cancel" : "Safety"}
              variant="whiteBlue"
              size="md"
              leftIcon={
                canCustomerCancel
                  ? "close-circle-outline"
                  : "shield-checkmark-outline"
              }
              onPress={() => {
                if (canCustomerCancel) {
                  setShowCancelModal(true);
                } else {
                  setShowSafety(true);
                }
              }}
            />
          </View>
          <View style={{ flex: 0.58, minWidth: 0 }}>
            {role === "artisan" ? (
              <GlossyButton
                title={
                  stageIdx < 3
                    ? `Mark ${STAGES[stageIdx + 1].label}`
                    : "Enter PIN & Complete"
                }
                variant="blue"
                size="md"
                rightIcon={
                  stageIdx < 3
                    ? "chevron-forward"
                    : "shield-checkmark-outline"
                }
                onPress={() => {
                  if (stageIdx < 3) {
                    handleStageSelect(stageIdx + 1);
                    playMotionSound("confirm");
                  } else {
                    setShowPinModal(true);
                  }
                }}
              />
            ) : isCustomerUnpaid ? (
              <GlossyButton
                title="Pay Escrow Now"
                variant="blue"
                size="md"
                loading={isPaying}
                leftIcon="card-outline"
                onPress={async () => {
                  if (!liveBooking || isPaying) return;
                  setIsPaying(true);
                  try {
                    const res = await payBookingEscrow(liveBooking.id, "card");
                    showIsland({
                      title: res.isPaid
                        ? "Escrow Funded!"
                        : "Payment Still Pending",
                      subtitle: res.isPaid
                        ? "Your booking is now protected"
                        : "Complete checkout in browser to fund escrow",
                      tone: res.isPaid ? "reward" : "warning",
                    });
                  } catch (err) {
                    showIsland({
                      title: "Payment Error",
                      subtitle:
                        err instanceof Error
                          ? err.message
                          : "Could not launch checkout.",
                      tone: "warning",
                    });
                  } finally {
                    setIsPaying(false);
                  }
                }}
              />
            ) : liveBooking?.status === "In Progress" ||
              liveBooking?.status === "Completed" ? (
              <GlossyButton
                title={
                  liveBooking.status === "Completed"
                    ? "Rate Your Pro"
                    : "Complete & Rate"
                }
                variant="blue"
                size="md"
                loading={isCompleting}
                rightIcon="chevron-forward"
                onPress={async () => {
                  if (isCompleting) return;
                  setIsCompleting(true);
                  try {
                    if (liveBooking && liveBooking.status !== "Completed") {
                      await updateBookingStatusAsync(
                        liveBooking.id,
                        "Completed"
                      );
                    }
                    setCelebrateTick((t) => t + 1);
                    showIsland({
                      title: "Job Completed!",
                      subtitle: "Rate your pro & confirm escrow payout",
                      tone: "reward",
                    });
                    router.replace(
                      `/booking/rate?bookingId=${encodeURIComponent(liveBooking?.id || "")}` as any
                    );
                  } catch (err) {
                    showIsland({
                      title: "Could Not Complete",
                      subtitle:
                        err instanceof Error
                          ? err.message
                          : "Please try marking the job completed again.",
                      tone: "warning",
                    });
                  } finally {
                    setIsCompleting(false);
                  }
                }}
              />
            ) : (
              <GlossyButton
                title="View Booking Details"
                variant="blue"
                size="md"
                rightIcon="chevron-forward"
                onPress={() =>
                  router.push(
                    `/job/${encodeURIComponent(liveBooking?.id || artisan.id)}` as any
                  )
                }
              />
            )}
          </View>
        </View>
      </View>

      <SafetyToolkitModal
        visible={showSafety}
        artisanName={artisan.name}
        securityPin={displayPin || undefined}
        onClose={() => setShowSafety(false)}
      />

      <CancelBookingModal
        visible={showCancelModal}
        artisanName={artisan.name}
        onClose={() => setShowCancelModal(false)}
        onConfirmCancel={(reason) => {
          if (liveBooking) {
            cancelBooking(liveBooking.id, reason);
          }
          setShowCancelModal(false);
          router.replace("/(tabs)/jobs");
        }}
      />

      <JobCompletionModal
        visible={showPinModal}
        jobTitle={liveBooking?.service || "Service Job"}
        clientName={liveBooking?.clientName || "Client"}
        expectedPin={liveBooking?.securityPin}
        onClose={() => setShowPinModal(false)}
        onVerifyPin={async (pin) => {
          if (!liveBooking) return;
          await verifyBookingPinAsync(liveBooking.id, pin);
        }}
        onSuccessCompletion={() => {
          setShowPinModal(false);
          setCelebrateTick((t) => t + 1);
          showIsland({
            title: "Job Completed!",
            subtitle: "Handshake PIN verified",
            tone: "reward",
          });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#E4F0FF",
  },
  mapFill: {
    width: "100%",
    height: "62%",
  },
  vehicleBadgeWrap: {
    position: "absolute",
    top: "38%",
    left: "34%",
    zIndex: 15,
  },
  vehicleBadge: {
    width: 42,
    height: 42,
    borderRadius: 15,
    borderWidth: 2.5,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    ...shadows.blueGlow,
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
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  safetyCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorderStrong,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  etaFloatingPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 14,
    paddingVertical: 9,
    ...shadows.raised,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brand.royal,
    marginRight: 7,
  },
  etaFloatingText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.ink,
  },
  bottomSheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(255,255,255,0.98)",
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderCurve: "continuous",
    borderTopWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 20,
    paddingTop: 12,
    ...shadows.raised,
  },
  handlePill: {
    width: 44,
    height: 5,
    borderRadius: 99,
    backgroundColor: "rgba(22, 100, 246, 0.22)",
    alignSelf: "center",
    marginBottom: 14,
  },
  stageEyebrow: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: colors.brand.slate,
  },
  pinBadge: {
    backgroundColor: colors.brand.iceTint,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStrokeStrong,
    paddingHorizontal: 14,
    paddingVertical: 7,
    alignItems: "center",
  },
  pinLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10,
    color: colors.brand.slate,
  },
  pinCode: {
    fontFamily: "Poppins-Bold",
    fontSize: 17,
    letterSpacing: 2,
    color: colors.brand.royal,
  },
  stepperRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  stepItem: {
    flex: 1,
  },
  stepBar: {
    height: 5,
    borderRadius: 99,
    backgroundColor: colors.brand.iceTint,
    marginBottom: 5,
  },
  stepLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10.5,
    color: colors.brand.muted,
    textAlign: "center",
  },
  proRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F6FAFF",
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 13,
  },
  proAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  proName: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
  },
  proTrade: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  commCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
});
