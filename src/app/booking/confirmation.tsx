import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BookingStepHeader } from "../../components/booking/BookingStepHeader";
import {
  CelebrationBurst,
  GlossyBackdrop,
  GlossyButton,
  GlossyCard,
  GlossyCheckbox,
} from "../../components/motion";
import { colors, gradients, shadows } from "../../constants/theme";
import { useBookingFlow } from "../../context/BookingFlowContext";
import { useMarketplace } from "../../context/MarketplaceContext";
import { useDynamicIsland } from "../../motion/DynamicIslandContext";
import { triggerSuccessHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_CURVES, MOTION_SPRINGS } from "../../motion/tokens";

export default function BookingConfirmationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { showIsland } = useDynamicIsland();
  const {
    isAuthenticated,
    bookings,
    notifPrefs,
    updateNotifPrefs,
    payBookingEscrow,
    verifyBookingPayment,
  } = useMarketplace();
  const { draft, pricing, confirmedBooking, setConfirmedBooking } = useBookingFlow();

  const [celebrateTick, setCelebrateTick] = useState(0);
  const [isRetryingPayment, setIsRetryingPayment] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  // Sync confirmedBooking paymentStatus automatically when live bookings query updates
  useEffect(() => {
    if (!confirmedBooking?.id) return;
    const liveMatch = bookings.find((b) => b.id === confirmedBooking.id);
    if (
      liveMatch &&
      liveMatch.paymentStatus &&
      liveMatch.paymentStatus !== confirmedBooking.paymentStatus
    ) {
      setConfirmedBooking({
        ...confirmedBooking,
        paymentStatus: liveMatch.paymentStatus,
        status: liveMatch.status,
      });
    }
  }, [bookings, confirmedBooking, setConfirmedBooking]);

  const isPaymentPending = Boolean(
    isAuthenticated &&
      confirmedBooking?.isLiveApi &&
      confirmedBooking.paymentStatus === "unpaid"
  );

  const handleCheckPaymentStatus = async () => {
    if (!confirmedBooking || isCheckingStatus) return;
    setIsCheckingStatus(true);
    try {
      const res = await verifyBookingPayment(confirmedBooking.id);
      if (res.isPaid) {
        setConfirmedBooking({
          ...confirmedBooking,
          paymentStatus: "escrowed",
        });
        setCelebrateTick((t) => t + 1);
        showIsland({
          title: "Escrow Payment Confirmed!",
          subtitle: `${draft.artisan.name} is locked in & protected`,
          tone: "reward",
        });
      } else {
        showIsland({
          title: "Still Awaiting Confirmation",
          subtitle:
            "If you just paid via bank transfer, wait a moment and tap Check Status again.",
          tone: "info",
        });
      }
    } catch (err) {
      showIsland({
        title: "Verification Notice",
        subtitle:
          err instanceof Error
            ? err.message
            : "Could not verify payment status right now.",
        tone: "warning",
      });
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const handleRetryPayment = async () => {
    if (!confirmedBooking || isRetryingPayment) return;
    setIsRetryingPayment(true);
    try {
      const res = await payBookingEscrow(
        confirmedBooking.id,
        draft.paymentMethod === "bank_transfer" ? "bank_transfer" : "card"
      );
      if (res.isPaid) {
        setConfirmedBooking({
          ...confirmedBooking,
          paymentStatus: "escrowed",
        });
        setCelebrateTick((t) => t + 1);
        showIsland({
          title: "Escrow Payment Funded!",
          subtitle: `${draft.artisan.name} is locked in & protected`,
          tone: "reward",
        });
      } else {
        showIsland({
          title: "Payment Still Pending",
          subtitle: "Complete checkout in the browser to lock in escrow protection.",
          tone: "warning",
        });
      }
    } catch (err) {
      showIsland({
        title: "Payment Error",
        subtitle:
          err instanceof Error ? err.message : "Could not resume checkout.",
        tone: "warning",
      });
    } finally {
      setIsRetryingPayment(false);
    }
  };

  const sealScale = useSharedValue(0.6);
  const haloPulse = useSharedValue(0);

  useEffect(() => {
    sealScale.set(
      reducedMotion
        ? 1
        : withDelay(80, withSpring(1, MOTION_SPRINGS.bouncy))
    );

    if (!reducedMotion) {
      haloPulse.set(
        withRepeat(
          withSequence(
            withTiming(1, { duration: 1100, easing: MOTION_CURVES.easeOut }),
            withTiming(0, { duration: 20 })
          ),
          -1,
          false
        )
      );
    }

    if (isPaymentPending) {
      showIsland({
        title: "Payment Pending",
        subtitle: "Complete escrow checkout to lock in your booking",
        avatar: draft.artisan.avatarSource,
        tone: "warning",
      });
      return;
    }

    triggerSuccessHaptic();
    playMotionSound("celebrate");
    setCelebrateTick(1);

    showIsland({
      title: "Booking Confirmed!",
      subtitle: `${draft.artisan.name} is locked in`,
      avatar: draft.artisan.avatarSource,
      tone: "reward",
    });
  }, [
    draft.artisan.avatarSource,
    draft.artisan.name,
    haloPulse,
    isPaymentPending,
    reducedMotion,
    sealScale,
    showIsland,
  ]);

  const sealAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sealScale.get() }],
  }));

  const haloAnimStyle = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - haloPulse.get()),
    transform: [{ scale: 1 + haloPulse.get() * 0.65 }],
  }));

  const bookingRef =
    confirmedBooking?.bookingCode ||
    `S4U-${String(Date.now()).slice(-6)}`;
  const securityPin = confirmedBooking?.securityPin || "----";
  const etaMins = confirmedBooking?.etaMinutes || 15;
  const totalDisplay =
    confirmedBooking?.price || `₦${pricing.totalAmount.toLocaleString()}`;
  const scheduleDisplay =
    confirmedBooking?.dateTime ||
    (draft.mode === "express"
      ? `Today • ${draft.timeSlot}`
      : `${draft.dateLabel} • ${draft.timeSlot}`);

  const bottomSafePad = Math.max(insets.bottom + 14, 24);

  return (
    <View style={styles.root}>
      <GlossyBackdrop variant="app" />
      <CelebrationBurst triggerKey={celebrateTick} />

      <View style={{ paddingTop: Math.max(insets.top + 4, 16) }}>
        <BookingStepHeader
          step={3}
          title={isPaymentPending ? "Payment Pending" : "Booking Confirmed"}
          subtitle={
            isPaymentPending
              ? "Complete Bachs.io checkout to fund escrow"
              : "Payment protected & pro assigned"
          }
          showBack={false}
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Animated Glossy Confirmation Emblem */}
        <View style={styles.heroCenter}>
          <View style={styles.sealStage}>
            <Animated.View style={[styles.haloRing, haloAnimStyle]} />
            <Animated.View style={[styles.sealOrb, sealAnimStyle]}>
              <LinearGradient
                colors={[...gradients.glossyBlue]}
                start={{ x: 0.15, y: 0 }}
                end={{ x: 0.85, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <Ionicons
                name={isPaymentPending ? "time-outline" : "checkmark"}
                size={40}
                color="#FFFFFF"
              />
            </Animated.View>
          </View>

          <Text style={styles.heroTitle}>
            {isPaymentPending
              ? "Complete Escrow Payment"
              : draft.mode === "express"
                ? "Artisan Dispatched!"
                : "Appointment Locked In!"}
          </Text>
          <Text style={styles.heroSub}>
            {isPaymentPending
              ? `Your slot with ${draft.artisan.name} is reserved briefly. Complete payment now so your funds are held safely in escrow.`
              : `${draft.artisan.name} has been notified and your payment is held safely until the job is done.`}
          </Text>
        </View>

        {/* Boarding-Pass Style Digital Receipt Card */}
        <Animated.View entering={FadeInDown.delay(140).duration(320)}>
          <GlossyCard
            variant="white"
            borderRadius={28}
            style={{ marginBottom: 16 }}
            contentStyle={styles.ticketPad}
          >
            {/* Top Reference + Status Row */}
            <View style={styles.ticketHeader}>
              <View>
                <Text style={styles.ticketEyebrow}>BOOKING REFERENCE</Text>
                <Text selectable style={styles.ticketRef}>
                  {bookingRef}
                </Text>
              </View>
              <View style={styles.statusBluePill}>
                <View style={styles.liveWhiteDot} />
                <Text style={styles.statusBlueText}>
                  {draft.mode === "express" ? `ETA ${etaMins}m` : "Scheduled"}
                </Text>
              </View>
            </View>

            {/* Highlighted 4-Digit Handshake PIN Strip */}
            <View style={styles.pinShowcase}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={styles.pinTitle}>Handshake Security PIN</Text>
                <Text style={styles.pinHint}>
                  Share with your artisan only after the job is completed to your satisfaction
                </Text>
              </View>
              <View style={styles.pinDigitsBox}>
                <Text selectable style={styles.pinDigits}>
                  {securityPin}
                </Text>
              </View>
            </View>

            {/* Perforated Ticket Divider */}
            <View style={styles.perfRow}>
              <View style={styles.perfNotchLeft} />
              <View style={styles.perfLine} />
              <View style={styles.perfNotchRight} />
            </View>

            {/* Artisan Info */}
            <View style={styles.artisanRow}>
              <Image
                source={draft.artisan.avatarSource}
                style={styles.artisanAvatar}
                resizeMode="cover"
              />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.artisanName}>{draft.artisan.name}</Text>
                <Text style={styles.artisanTrade}>
                  {draft.artisan.trade} • ★ {draft.artisan.rating}
                </Text>
              </View>
              <View style={styles.priceBadge}>
                <Text style={styles.priceBadgeVal}>{totalDisplay}</Text>
                <Text style={styles.priceBadgeSub}>
                  {isPaymentPending ? "Payment Pending" : "Protected"}
                </Text>
              </View>
            </View>

            {/* Meta Grid */}
            <View style={styles.metaList}>
              <View style={styles.metaItem}>
                <Ionicons
                  name="calendar-outline"
                  size={15}
                  color={colors.brand.royal}
                />
                <Text style={styles.metaText}>{scheduleDisplay}</Text>
              </View>
              <View style={styles.metaItem}>
                <Ionicons
                  name="location-outline"
                  size={15}
                  color={colors.brand.royal}
                />
                <Text style={styles.metaText} numberOfLines={2}>
                  {draft.address}
                </Text>
              </View>
              <View style={styles.metaItem}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={15}
                  color={colors.brand.royal}
                />
                <Text style={styles.metaText}>
                  Payment:{" "}
                  {draft.paymentMethod === "wallet"
                    ? "Skilled4U Wallet"
                    : draft.paymentMethod === "bank_transfer"
                      ? "Bank Transfer"
                      : "Debit / Credit Card"}
                </Text>
              </View>
            </View>
          </GlossyCard>
        </Animated.View>

        {/* Arrival Alert Preferences Checkboxes (Persisted to notifPrefs) */}
        <Animated.View
          entering={FadeInDown.delay(220).duration(320)}
          style={styles.checkStack}
        >
          <GlossyCheckbox
            label="Send live GPS & arrival push alerts"
            subtitle="Track every step from dispatch to gate arrival"
            checked={notifPrefs.liveArrival}
            onToggle={(v) => updateNotifPrefs({ liveArrival: v })}
          />
          <GlossyCheckbox
            label="Receive booking status & reminder alerts"
            checked={notifPrefs.bookings}
            onToggle={(v) => updateNotifPrefs({ bookings: v })}
          />
        </Animated.View>
      </ScrollView>

      {/* Pinned Safe-Area Glossy Bottom Dock */}
      <View style={[styles.bottomDock, { paddingBottom: bottomSafePad }]}>
        {isPaymentPending ? (
          <>
            <GlossyButton
              title="Complete Payment Now"
              variant="blue"
              size="lg"
              loading={isRetryingPayment}
              leftIcon="card-outline"
              rightIcon="arrow-forward"
              onPress={handleRetryPayment}
              style={{ marginBottom: 10 }}
            />
            <GlossyButton
              title="I've Paid — Check Status"
              variant="whiteBlue"
              size="md"
              loading={isCheckingStatus}
              leftIcon="refresh-outline"
              onPress={handleCheckPaymentStatus}
              style={{ marginBottom: 10 }}
            />
          </>
        ) : (
          <GlossyButton
            title="Track Artisan Live"
            variant="blue"
            size="lg"
            leftIcon="navigate"
            rightIcon="arrow-forward"
            onPress={() =>
              router.replace(
                `/booking-tracking/${encodeURIComponent(confirmedBooking?.id || draft.artisan.id)}` as any
              )
            }
            style={{ marginBottom: 10 }}
          />
        )}
        <GlossyButton
          title="View My Bookings"
          variant="whiteBlue"
          size="md"
          onPress={() => router.replace("/(tabs)/jobs" as any)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#F4F9FF",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 26,
  },
  heroCenter: {
    alignItems: "center",
    marginBottom: 20,
  },
  sealStage: {
    width: 108,
    height: 108,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  haloRing: {
    position: "absolute",
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 2.5,
    borderColor: colors.brand.royal,
    backgroundColor: "rgba(22, 100, 246, 0.12)",
  },
  sealOrb: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    ...shadows.blueGlow,
  },
  heroTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 22,
    color: colors.brand.ink,
    textAlign: "center",
  },
  heroSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    lineHeight: 20,
    color: colors.brand.slate,
    textAlign: "center",
    marginTop: 4,
    maxWidth: "88%",
  },
  ticketPad: {
    padding: 18,
  },
  ticketHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  ticketEyebrow: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10,
    letterSpacing: 0.8,
    color: colors.brand.muted,
  },
  ticketRef: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
    fontVariant: ["tabular-nums"],
  },
  statusBluePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 6,
  },
  liveWhiteDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#FFFFFF",
  },
  statusBlueText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: "#FFFFFF",
  },
  pinShowcase: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.brand.iceTint,
    borderRadius: 20,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 14,
  },
  pinTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 13.5,
    color: colors.brand.ink,
  },
  pinHint: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
    marginTop: 1,
  },
  pinDigitsBox: {
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 15,
    borderCurve: "continuous",
    ...shadows.blueGlow,
  },
  pinDigits: {
    fontFamily: "Poppins-Bold",
    fontSize: 19,
    letterSpacing: 3,
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
  perfRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 16,
    marginHorizontal: -18,
  },
  perfNotchLeft: {
    width: 12,
    height: 22,
    borderTopRightRadius: 11,
    borderBottomRightRadius: 11,
    backgroundColor: "#F2F7FF",
  },
  perfLine: {
    flex: 1,
    height: 1,
    borderStyle: "dashed",
    borderWidth: 1,
    borderColor: "rgba(22, 100, 246, 0.16)",
    marginHorizontal: 8,
  },
  perfNotchRight: {
    width: 12,
    height: 22,
    borderTopLeftRadius: 11,
    borderBottomLeftRadius: 11,
    backgroundColor: "#F2F7FF",
  },
  artisanRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  artisanAvatar: {
    width: 50,
    height: 50,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 2,
    borderColor: colors.brand.iceTint,
  },
  artisanName: {
    fontFamily: "Poppins-Bold",
    fontSize: 15.5,
    color: colors.brand.ink,
  },
  artisanTrade: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  priceBadge: {
    alignItems: "flex-end",
  },
  priceBadgeVal: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: colors.brand.royal,
    fontVariant: ["tabular-nums"],
  },
  priceBadgeSub: {
    fontFamily: "Poppins-Medium",
    fontSize: 10.5,
    color: colors.brand.slate,
  },
  metaList: {
    gap: 8,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  metaText: {
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    color: colors.brand.ink,
    flex: 1,
  },
  checkStack: {
    gap: 9,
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
