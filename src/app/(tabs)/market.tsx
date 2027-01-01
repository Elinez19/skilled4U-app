import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { WithdrawFundsModal } from "../../components/modals";
import {
  CelebrationBurst,
  GlossyBackdrop,
  GlossyButton,
  GlossyCard,
  RollingNumber,
  SlideToConfirm,
} from "../../components/motion";
import { colors, gradients, shadows } from "../../constants/theme";
import { useMarketplace } from "../../context/MarketplaceContext";
import { useDynamicIsland } from "../../motion/DynamicIslandContext";
import { triggerSelectionHaptic } from "../../motion/haptics";

type ArtisanSubView = "wallet" | "earnings";
type EarningsPeriod = "This Month" | "Last 3 Months" | "All Time";

const CHART_BARS = [
  { id: 1, heightPct: 28 },
  { id: 2, heightPct: 52 },
  { id: 3, heightPct: 68 },
  { id: 4, heightPct: 48 },
  { id: 5, heightPct: 38 },
  { id: 6, heightPct: 58 },
  { id: 7, heightPct: 82 },
  { id: 8, heightPct: 98 },
];

export default function WalletAndEarningsScreen() {
  const router = useRouter();
  const { showIsland } = useDynamicIsland();
  const {
    isAuthenticated,
    role,
    setRole,
    artisanProfile,
    customerBalance,
    artisanBalance,
    artisanHeldEscrow,
    artisanSettlingTotal,
    transactions,
    bookings,
    payments,
    payBookingEscrow,
    topUpCustomerWallet,
    withdrawArtisanWallet,
    refreshMarketplace,
  } = useMarketplace();

  const [refreshing, setRefreshing] = useState(false);
  const [payingBookingId, setPayingBookingId] = useState<string | null>(null);
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshMarketplace();
    } finally {
      setRefreshing(false);
    }
  }, [refreshMarketplace]);

  const [artisanView, setArtisanView] = useState<ArtisanSubView>("wallet");
  const [earningsPeriod, setEarningsPeriod] =
    useState<EarningsPeriod>("This Month");
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [celebrateTick, setCelebrateTick] = useState(0);

  const customerTx = useMemo(
    () => transactions.filter((t) => t.role === "customer"),
    [transactions]
  );
  const artisanTx = useMemo(
    () => transactions.filter((t) => t.role === "artisan"),
    [transactions]
  );

  const unpaidBookings = useMemo(
    () =>
      isAuthenticated && role === "customer"
        ? bookings.filter(
            (b) =>
              b.isLiveApi &&
              b.tab === "Upcoming" &&
              b.paymentStatus === "unpaid"
          )
        : [],
    [bookings, isAuthenticated, role]
  );

  const customerTotalPaid = useMemo(() => {
    if (!isAuthenticated) return 0;
    return payments
      .filter((p) => p.escrowStatus === "released" || p.status === "settled")
      .reduce((sum, p) => sum + p.amount, 0);
  }, [isAuthenticated, payments]);

  const completedCount = useMemo(
    () => bookings.filter((b) => b.status === "Completed").length,
    [bookings]
  );
  const upcomingCount = useMemo(
    () => bookings.filter((b) => b.tab === "Upcoming").length,
    [bookings]
  );

  const periodCutoffMs = useMemo(() => {
    const now = Date.now();
    if (earningsPeriod === "This Month") {
      return now - 30 * 24 * 60 * 60 * 1000;
    }
    if (earningsPeriod === "Last 3 Months") {
      return now - 90 * 24 * 60 * 60 * 1000;
    }
    return 0;
  }, [earningsPeriod]);

  const periodArtisanEarnings = useMemo(() => {
    if (!isAuthenticated) return artisanBalance;
    return payments
      .filter((p) => {
        if (p.escrowStatus !== "released" && p.status !== "settled") return false;
        const ts = new Date(p.releasedAt || p.createdAt).getTime();
        return Number.isNaN(ts) || ts >= periodCutoffMs;
      })
      .reduce((sum, p) => sum + (p.artisanPayout || p.amount), 0);
  }, [artisanBalance, isAuthenticated, payments, periodCutoffMs]);

  const weeklyChartBars = useMemo(() => {
    if (!isAuthenticated || payments.length === 0) return CHART_BARS;
    const now = Date.now();
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    const buckets = [0, 0, 0, 0, 0, 0, 0, 0];
    for (const p of payments) {
      if (
        p.status !== "settled" &&
        p.status !== "escrowed" &&
        p.status !== "settling"
      ) {
        continue;
      }
      const ts = new Date(p.releasedAt || p.paidAt || p.createdAt).getTime();
      if (Number.isNaN(ts)) continue;
      const weeksAgo = Math.floor((now - ts) / weekMs);
      if (weeksAgo >= 0 && weeksAgo < 8) {
        buckets[7 - weeksAgo] += p.artisanPayout || p.amount;
      }
    }
    const maxVal = Math.max(...buckets, 1);
    return buckets.map((val, idx) => ({
      id: idx + 1,
      heightPct: val > 0 ? Math.max(14, Math.round((val / maxVal) * 96)) : 8,
    }));
  }, [isAuthenticated, payments]);

  const failedPayoutNotice = useMemo(
    () =>
      isAuthenticated
        ? payments.find((p) => Boolean(p.payoutFailureReason))?.payoutFailureReason ??
          null
        : null,
    [isAuthenticated, payments]
  );

  const maskedArtisanNuban = useMemo(() => {
    const raw = artisanProfile?.bankAccountNumber?.trim();
    if (!raw || raw.length < 4) return null;
    return `•••• ${raw.slice(-4)}`;
  }, [artisanProfile?.bankAccountNumber]);

  const handlePayUnpaidBooking = async (bookingId: string) => {
    if (payingBookingId) return;
    setPayingBookingId(bookingId);
    try {
      const res = await payBookingEscrow(bookingId, "card");
      if (res.isPaid) {
        setCelebrateTick((t) => t + 1);
        showIsland({
          title: "Escrow Payment Funded!",
          subtitle: "Your payment is now protected by Skilled4U Escrow",
          tone: "reward",
        });
      } else {
        showIsland({
          title: "Payment Pending",
          subtitle: "Complete checkout in the browser to secure this booking.",
          tone: "warning",
        });
      }
    } catch (err) {
      showIsland({
        title: "Checkout Error",
        subtitle:
          err instanceof Error ? err.message : "Could not initialize payment.",
        tone: "warning",
      });
    } finally {
      setPayingBookingId(null);
    }
  };

  // Demo-only fallbacks when browsing unauthenticated
  const handleTopUpCustomerDemo = () => {
    topUpCustomerWallet(5000, "Demo Top Up");
    setCelebrateTick((t) => t + 1);
    showIsland({
      title: "Demo Wallet Topped Up!",
      subtitle: "Sign in to pay real bookings via Bachs.io",
      badgeText: "+₦5,000",
      tone: "reward",
    });
  };

  const handleWithdrawArtisanDemo = () => {
    const ok = withdrawArtisanWallet(20000, "Demo GTBank •••• 4821");
    if (!ok) {
      showIsland({
        title: "Insufficient Balance",
        subtitle: "Minimum quick demo withdrawal is ₦20,000",
        tone: "warning",
      });
      return;
    }
    setCelebrateTick((t) => t + 1);
    showIsland({
      title: "Demo Withdrawal Sent!",
      subtitle: "Sign in for live automatic bank payouts",
      badgeText: "-₦20,000",
      tone: "success",
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GlossyBackdrop variant="app" />
      <CelebrationBurst triggerKey={celebrateTick} />

      {/* Header */}
      <View className="flex-row items-center justify-between px-5 pt-2 pb-3">
        <View className="flex-row items-center flex-1 min-w-0 mr-2">
          {router.canGoBack() ? (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                router.back();
              }}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={styles.backBtn}
            >
              <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
            </Pressable>
          ) : null}
          <View className="flex-1 min-w-0">
            <Text style={styles.eyebrow} numberOfLines={1}>
              {role === "artisan"
                ? "Automatic 90% Bank Payouts"
                : "Bachs.io Escrow Protection"}
            </Text>
            <Text style={styles.pageTitle} numberOfLines={1}>
              {role === "customer"
                ? "Payments"
                : artisanView === "wallet"
                  ? "Payouts"
                  : "Earnings"}
            </Text>
          </View>
        </View>

        {!isAuthenticated ? (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setRole(role === "customer" ? "artisan" : "customer");
            }}
            style={styles.roleSwitchPill}
          >
            <Ionicons name="swap-horizontal" size={14} color={colors.brand.royal} />
            <Text style={styles.roleSwitchText}>
              {role === "artisan" ? "Artisan" : "Client"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Artisan Sub-View Toggle */}
      {role === "artisan" ? (
        <View className="px-5 mb-4">
          <View style={styles.segmentWrap}>
            {(["wallet", "earnings"] as const).map((v) => {
              const active = artisanView === v;
              return (
                <Pressable
                  key={v}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setArtisanView(v);
                  }}
                  style={styles.segmentBtn}
                >
                  {active ? (
                    <LinearGradient
                      colors={[...gradients.glossyBlue]}
                      style={StyleSheet.absoluteFill}
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? "#FFFFFF" : colors.brand.ink },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                    maxFontSizeMultiplier={1.15}
                  >
                    {v === "wallet" ? "Payouts & Bank" : "Earnings Analytics"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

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
        {role === "customer" ? (
          <>
            {/* Customer Escrow Hero Card */}
            <GlossyCard
              variant="blue"
              style={{ marginBottom: 16 }}
              contentStyle={{ padding: 20 }}
            >
              <Text style={styles.heroCardEyebrow}>
                {isAuthenticated
                  ? "Currently Held Safely in Escrow"
                  : "Demo Balance"}
              </Text>
              <RollingNumber
                value={`₦${customerBalance.toLocaleString()}`}
                fontSize={38}
                color="#FFFFFF"
                style={{ marginBottom: 10 }}
              />
              {isAuthenticated ? (
                <View style={styles.heroBadgeRow}>
                  <View style={styles.heroInfoPill}>
                    <Ionicons
                      name="shield-checkmark"
                      size={14}
                      color="#FFFFFF"
                    />
                    <Text style={styles.heroInfoText}>
                      Released only after Handshake PIN & review
                    </Text>
                  </View>
                </View>
              ) : (
                <SlideToConfirm
                  label="Slide to add ₦5,000 (Demo)"
                  variant="glass"
                  icon="add"
                  onConfirm={handleTopUpCustomerDemo}
                  resetAfterConfirm
                />
              )}
            </GlossyCard>

            {/* Real Escrow Summary Metrics for Authenticated Customers */}
            {isAuthenticated ? (
              <View className="flex-row justify-between mb-5">
                <GlossyCard
                  variant="white"
                  borderRadius={22}
                  style={styles.halfStat}
                  contentStyle={{ padding: 15 }}
                >
                  <Text style={styles.statLabel}>Completed Payments</Text>
                  <Text style={styles.statValueSmall}>
                    ₦{customerTotalPaid.toLocaleString()}
                  </Text>
                </GlossyCard>

                <GlossyCard
                  variant="white"
                  borderRadius={22}
                  style={styles.halfStat}
                  contentStyle={{ padding: 15 }}
                >
                  <Text style={styles.statLabel}>Unpaid Bookings</Text>
                  <Text style={styles.statValueSmall}>
                    {unpaidBookings.length}
                  </Text>
                </GlossyCard>
              </View>
            ) : null}

            {/* Unpaid Bookings Action Queue ("Pay Now") */}
            {unpaidBookings.length > 0 ? (
              <View style={{ marginBottom: 18 }}>
                <Text style={styles.sectionTitle}>Action Required — Pay Escrow</Text>
                {unpaidBookings.map((bk) => (
                  <GlossyCard
                    key={bk.id}
                    variant="white"
                    borderRadius={22}
                    style={{ marginBottom: 10 }}
                    contentStyle={{ padding: 15 }}
                  >
                    <View className="flex-row items-center justify-between mb-3">
                      <View className="flex-1 mr-3">
                        <Text style={styles.txTitle}>{bk.service}</Text>
                        <Text style={styles.txSub}>
                          {bk.artisanName} • {bk.dateTime}
                        </Text>
                      </View>
                      <Text style={[styles.txAmount, { color: colors.brand.royal }]}>
                        {bk.price}
                      </Text>
                    </View>
                    <GlossyButton
                      title="Pay via Bachs.io Escrow"
                      variant="blue"
                      size="sm"
                      leftIcon="card-outline"
                      loading={payingBookingId === bk.id}
                      onPress={() => handlePayUnpaidBooking(bk.id)}
                    />
                  </GlossyCard>
                ))}
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>Payment History</Text>

            {customerTx.length === 0 ? (
              <GlossyCard
                variant="white"
                borderRadius={22}
                contentStyle={{ padding: 20, alignItems: "center" }}
              >
                <Ionicons
                  name="receipt-outline"
                  size={28}
                  color={colors.brand.royal}
                />
                <Text style={[styles.txTitle, { marginTop: 8 }]}>
                  No payments yet
                </Text>
                <Text style={[styles.txSub, { textAlign: "center", marginTop: 4 }]}>
                  Book a verified artisan and fund escrow securely via Card or
                  Bank Transfer.
                </Text>
              </GlossyCard>
            ) : (
              customerTx.map((tx, idx) => (
                <Animated.View
                  key={tx.id}
                  entering={FadeInUp.delay(idx * 40).duration(240)}
                >
                  <GlossyCard
                    variant="white"
                    borderRadius={22}
                    style={{ marginBottom: 10 }}
                    contentStyle={styles.txRow}
                  >
                    <View className="flex-row items-center flex-1 mr-3">
                      <View
                        style={[
                          styles.txIconWrap,
                          {
                            backgroundColor: tx.isCredit
                              ? colors.semantic.successBg
                              : colors.brand.iceTint,
                          },
                        ]}
                      >
                        <Ionicons
                          name={tx.icon}
                          size={19}
                          color={
                            tx.isCredit
                              ? colors.semantic.success
                              : colors.brand.royal
                          }
                        />
                      </View>
                      <View className="flex-1">
                        <Text style={styles.txTitle}>{tx.title}</Text>
                        <Text style={styles.txSub}>{tx.subtitle}</Text>
                        <Text style={styles.txDate}>{tx.dateTime}</Text>
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.txAmount,
                        {
                          color: tx.isCredit
                            ? colors.semantic.success
                            : colors.brand.ink,
                        },
                      ]}
                    >
                      {tx.amount}
                    </Text>
                  </GlossyCard>
                </Animated.View>
              ))
            )}
          </>
        ) : artisanView === "wallet" ? (
          <>
            {/* Artisan Payouts Hero Card */}
            <GlossyCard
              variant="blue"
              style={{ marginBottom: 14 }}
              contentStyle={{ padding: 20 }}
            >
              <Text style={styles.heroCardEyebrow}>
                {isAuthenticated
                  ? "Total Settled to Your Bank (90% Net)"
                  : "Demo Withdrawable Earnings"}
              </Text>
              <RollingNumber
                value={`₦${artisanBalance.toLocaleString()}`}
                fontSize={38}
                color="#FFFFFF"
                style={{ marginBottom: 12 }}
              />
              {isAuthenticated ? (
                <View style={styles.heroInfoPill}>
                  <Ionicons name="business-outline" size={14} color="#FFFFFF" />
                  <Text style={styles.heroInfoText}>
                    Auto-disbursed via Bachs.io NIP on escrow release
                  </Text>
                </View>
              ) : (
                <SlideToConfirm
                  label="Slide to withdraw ₦20,000 (Demo)"
                  variant="glass"
                  icon="arrow-up"
                  onConfirm={handleWithdrawArtisanDemo}
                  resetAfterConfirm
                />
              )}
            </GlossyCard>

            {/* Accurate Artisan Escrow Buckets */}
            {isAuthenticated ? (
              <>
                <View style={[styles.halfStatRow, { marginBottom: 14 }]}>
                  <GlossyCard
                    variant="white"
                    borderRadius={22}
                    style={styles.halfStat}
                    contentStyle={styles.halfStatContent}
                  >
                    <Text style={styles.statLabel}>Held in Escrow</Text>
                    <Text style={styles.statValueSmall}>
                      ₦{artisanHeldEscrow.toLocaleString()}
                    </Text>
                  </GlossyCard>

                  <GlossyCard
                    variant="white"
                    borderRadius={22}
                    style={styles.halfStat}
                    contentStyle={styles.halfStatContent}
                  >
                    <Text style={styles.statLabel}>Processing Bank Transfer</Text>
                    <Text style={styles.statValueSmall}>
                      ₦{artisanSettlingTotal.toLocaleString()}
                    </Text>
                  </GlossyCard>
                </View>

                {/* Payout Failure Alert Banner */}
                {failedPayoutNotice ? (
                  <GlossyCard
                    variant="white"
                    borderRadius={22}
                    style={{ marginBottom: 14, borderColor: "#FCA5A5" }}
                    contentStyle={{ padding: 14, backgroundColor: "#FEF2F2" }}
                  >
                    <View className="flex-row items-start">
                      <Ionicons
                        name="alert-circle"
                        size={18}
                        color="#DC2626"
                        style={{ marginRight: 8, marginTop: 1 }}
                      />
                      <View className="flex-1">
                        <Text
                          style={{
                            fontFamily: "Poppins-Bold",
                            fontSize: 13,
                            color: "#991B1B",
                          }}
                        >
                          Bank Payout Needs Attention
                        </Text>
                        <Text
                          style={{
                            fontFamily: "Poppins-Regular",
                            fontSize: 12,
                            color: "#B91C1C",
                            marginTop: 2,
                          }}
                        >
                          {failedPayoutNotice}
                        </Text>
                      </View>
                    </View>
                  </GlossyCard>
                ) : null}

                {/* Verified Settlement Bank Card */}
                <GlossyCard
                  variant="white"
                  borderRadius={22}
                  style={{ marginBottom: 18 }}
                  contentStyle={{ padding: 16 }}
                >
                  <View className="flex-row items-center justify-between mb-1.5">
                    <Text style={styles.statLabel}>Settlement Bank Account</Text>
                    <View style={styles.verifiedTag}>
                      <Ionicons
                        name={
                          artisanProfile?.bankVerified
                            ? "checkmark-circle"
                            : "time-outline"
                        }
                        size={13}
                        color={colors.brand.royal}
                      />
                      <Text style={styles.verifiedTagText}>
                        {artisanProfile?.bankVerified ? "Verified" : "Pending"}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.txTitle}>
                    {artisanProfile?.bankName
                      ? `${artisanProfile.bankName} ${maskedArtisanNuban || ""}`
                      : "No settlement bank linked yet"}
                  </Text>
                  <Text style={styles.txSub}>
                    {artisanProfile?.bankAccountName ||
                      "Complete KYC verification to receive automatic 90% payouts."}
                  </Text>
                  {!artisanProfile?.bankName ? (
                    <GlossyButton
                      title="Set Up Payout Bank in KYC"
                      variant="whiteBlue"
                      size="sm"
                      onPress={() => router.push("/artisan-kyc" as any)}
                      style={{ marginTop: 12 }}
                    />
                  ) : null}
                </GlossyCard>
              </>
            ) : (
              <GlossyButton
                title="Custom Bank Withdrawal (Demo)"
                variant="whiteBlue"
                size="md"
                leftIcon="business-outline"
                rightIcon="chevron-forward"
                onPress={() => setShowWithdrawModal(true)}
                style={{ marginBottom: 20 }}
              />
            )}

            <Text style={styles.sectionTitle}>Recent Job Payouts</Text>

            {artisanTx.length === 0 ? (
              <GlossyCard
                variant="white"
                borderRadius={22}
                contentStyle={{ padding: 20, alignItems: "center" }}
              >
                <Ionicons
                  name="cash-outline"
                  size={28}
                  color={colors.brand.royal}
                />
                <Text style={[styles.txTitle, { marginTop: 8 }]}>
                  No payouts recorded yet
                </Text>
                <Text style={[styles.txSub, { textAlign: "center", marginTop: 4 }]}>
                  Once customers fund bookings and confirm completion with their
                  4-digit PIN, your 90% payout lands automatically in your bank
                  account.
                </Text>
              </GlossyCard>
            ) : (
              artisanTx.map((tx, idx) => (
                <Animated.View
                  key={tx.id}
                  entering={FadeInUp.delay(idx * 40).duration(240)}
                >
                  <GlossyCard
                    variant="white"
                    borderRadius={22}
                    style={{ marginBottom: 10 }}
                    contentStyle={styles.txRow}
                  >
                    <View className="flex-row items-center flex-1 mr-3">
                      <View
                        style={[
                          styles.txIconWrap,
                          {
                            backgroundColor: tx.isCredit
                              ? colors.brand.iceTint
                              : colors.semantic.errorBg,
                          },
                        ]}
                      >
                        <Ionicons
                          name={tx.icon}
                          size={19}
                          color={
                            tx.isCredit
                              ? colors.brand.royal
                              : colors.semantic.error
                          }
                        />
                      </View>
                      <View className="flex-1">
                        <Text style={styles.txTitle}>{tx.title}</Text>
                        <Text style={styles.txSub}>{tx.subtitle}</Text>
                        <Text style={styles.txDate}>{tx.dateTime}</Text>
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.txAmount,
                        {
                          color: tx.isCredit
                            ? colors.semantic.success
                            : colors.semantic.error,
                        },
                      ]}
                    >
                      {tx.amount}
                    </Text>
                  </GlossyCard>
                </Animated.View>
              ))
            )}
          </>
        ) : (
          <>
            <GlossyCard
              variant="blue"
              style={{ marginBottom: 14 }}
              contentStyle={styles.analyticsHero}
            >
              <View style={{ flex: 1, minWidth: 0, marginRight: 12 }}>
                <Text style={styles.heroCardEyebrow}>Settled Earnings</Text>
                <RollingNumber
                  value={`₦${periodArtisanEarnings.toLocaleString()}`}
                  fontSize={32}
                  color="#FFFFFF"
                />
                <Text style={styles.analyticsPeriodText}>{earningsPeriod}</Text>
              </View>
              <View style={styles.chartBadgeCircle}>
                <MaterialCommunityIcons
                  name="chart-bar"
                  size={28}
                  color="#FFFFFF"
                />
              </View>
            </GlossyCard>

            <View className="flex-row justify-between mb-4">
              {(
                ["This Month", "Last 3 Months", "All Time"] as EarningsPeriod[]
              ).map((period) => {
                const active = earningsPeriod === period;
                return (
                  <Pressable
                    key={period}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setEarningsPeriod(period);
                    }}
                    style={[
                      styles.periodPill,
                      active ? styles.periodPillActive : styles.periodPillIdle,
                    ]}
                  >
                    <Text
                      style={[
                        styles.periodText,
                        { color: active ? "#FFFFFF" : colors.brand.slate },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                      maxFontSizeMultiplier={1.15}
                    >
                      {period}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={[styles.halfStatRow, { marginBottom: 14 }]}>
              <GlossyCard
                variant="white"
                borderRadius={22}
                style={styles.halfStat}
                contentStyle={styles.halfStatContent}
              >
                <Text style={styles.statLabel}>Completed Jobs</Text>
                <Text style={styles.statValue}>{completedCount}</Text>
              </GlossyCard>

              <GlossyCard
                variant="white"
                borderRadius={22}
                style={styles.halfStat}
                contentStyle={styles.halfStatContent}
              >
                <Text style={styles.statLabel}>Active Bookings</Text>
                <Text style={styles.statValue}>{upcomingCount}</Text>
              </GlossyCard>
            </View>

            <GlossyCard
              variant="white"
              borderRadius={24}
              style={{ marginBottom: 14 }}
              contentStyle={{ padding: 18 }}
            >
              <Text style={styles.statLabel}>Weekly Revenue Trend</Text>
              <View style={styles.chartRow}>
                {weeklyChartBars.map((bar, idx) => (
                  <View key={bar.id} style={styles.chartCol}>
                    <View style={styles.chartBarTrack}>
                      <View
                        style={{
                          height: `${bar.heightPct}%`,
                          width: 20,
                          borderTopLeftRadius: 8,
                          borderTopRightRadius: 8,
                          overflow: "hidden",
                        }}
                      >
                        <LinearGradient
                          colors={[...gradients.glossyBlue]}
                          style={StyleSheet.absoluteFill}
                        />
                      </View>
                    </View>
                    <Text style={styles.axisLabel}>{`W${idx + 1}`}</Text>
                  </View>
                ))}
              </View>
            </GlossyCard>
          </>
        )}
      </ScrollView>

      {!isAuthenticated ? (
        <WithdrawFundsModal
          visible={showWithdrawModal}
          availableBalance={artisanBalance}
          onClose={() => setShowWithdrawModal(false)}
          onSuccessWithdrawal={(amt, bank) => {
            setCelebrateTick((t) => t + 1);
            showIsland({
              title: "Demo Withdrawal Sent!",
              subtitle: `₦${amt.toLocaleString()} → ${bank}`,
              tone: "reward",
            });
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    ...shadows.card,
  },
  eyebrow: {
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
  roleSwitchPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.94)",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    ...shadows.card,
  },
  roleSwitchText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.ink,
    marginLeft: 5,
  },
  segmentWrap: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 4,
    ...shadows.card,
  },
  segmentBtn: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  segmentText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    includeFontPadding: false,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 118,
  },
  heroCardEyebrow: {
    fontFamily: "Poppins-Medium",
    fontSize: 13,
    color: "rgba(235, 245, 255, 0.88)",
    marginBottom: 4,
  },
  heroBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  heroInfoPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: "100%",
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  heroInfoText: {
    flexShrink: 1,
    fontFamily: "Poppins-Medium",
    fontSize: 11.5,
    lineHeight: 16,
    color: "#FFFFFF",
  },
  verifiedTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.brand.iceTint,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  verifiedTagText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: colors.brand.royal,
  },
  sectionTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 17,
    color: colors.brand.ink,
    marginBottom: 12,
  },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
  },
  txIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  txTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.ink,
  },
  txSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  txDate: {
    fontFamily: "Poppins-Regular",
    fontSize: 11,
    color: colors.brand.muted,
  },
  txAmount: {
    fontFamily: "Poppins-Bold",
    fontSize: 14.5,
  },
  analyticsHero: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 20,
  },
  analyticsPeriodText: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: "rgba(235,245,255,0.85)",
    marginTop: 2,
  },
  chartBadgeCircle: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  periodPill: {
    width: "31.5%",
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    overflow: "hidden",
  },
  periodPillActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
    ...shadows.blueGlow,
  },
  periodPillIdle: {
    backgroundColor: "rgba(255,255,255,0.92)",
    borderColor: colors.brand.iceBorder,
  },
  periodText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    includeFontPadding: false,
  },
  halfStatRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "stretch",
  },
  halfStat: {
    width: "48.2%",
  },
  halfStatContent: {
    flex: 1,
    padding: 15,
    justifyContent: "space-between",
  },
  chartRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 14,
  },
  chartCol: {
    flex: 1,
    alignItems: "center",
  },
  chartBarTrack: {
    height: 112,
    width: "100%",
    justifyContent: "flex-end",
    alignItems: "center",
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#EEF4FC",
    marginBottom: 8,
  },
  statLabel: {
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    color: colors.brand.slate,
    marginBottom: 4,
  },
  statValue: {
    fontFamily: "Poppins-Bold",
    fontSize: 24,
    color: colors.brand.ink,
  },
  statValueSmall: {
    fontFamily: "Poppins-Bold",
    fontSize: 20,
    color: colors.brand.ink,
  },
  axisLabel: {
    fontFamily: "Poppins-Medium",
    fontSize: 10.5,
    color: colors.brand.muted,
  },
});
