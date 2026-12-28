import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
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
import { triggerLightHaptic, triggerSelectionHaptic } from "../../motion/haptics";

type ArtisanSubView = "wallet" | "earnings";
type EarningsPeriod = "This Month" | "Last 3 Months" | "All Time";

const CUSTOMER_WALLET_ACTIONS = [
  { id: "send", label: "Send", icon: "paper-plane-outline" as const },
  { id: "receive", label: "Receive", icon: "download-outline" as const },
  { id: "transaction", label: "History", icon: "receipt-outline" as const },
  { id: "cards", label: "Cards", icon: "card-outline" as const },
];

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
  const { showIsland } = useDynamicIsland();
  const {
    role,
    setRole,
    customerBalance,
    artisanBalance,
    transactions,
    bookings,
    topUpCustomerWallet,
    withdrawArtisanWallet,
    refreshMarketplace,
  } = useMarketplace();

  const [refreshing, setRefreshing] = useState(false);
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

  const completedCount = useMemo(
    () => bookings.filter((b) => b.status === "Completed").length,
    [bookings]
  );
  const upcomingCount = useMemo(
    () => bookings.filter((b) => b.tab === "Upcoming").length,
    [bookings]
  );

  const handleTopUpCustomer = () => {
    topUpCustomerWallet(5000, "Instant Glossy Funding");
    setCelebrateTick((t) => t + 1);
    showIsland({
      title: "Wallet Topped Up!",
      subtitle: "Ready for instant bookings",
      badgeText: "+₦5,000",
      tone: "reward",
    });
  };

  const handleWithdrawArtisan = () => {
    const ok = withdrawArtisanWallet(20000, "GTBank •••• 4821");
    if (!ok) {
      showIsland({
        title: "Insufficient Balance",
        subtitle: "Minimum quick withdrawal is ₦20,000",
        tone: "warning",
      });
      return;
    }
    setCelebrateTick((t) => t + 1);
    showIsland({
      title: "Withdrawal Sent!",
      subtitle: "Arriving in your bank account",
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
        <View>
          <Text style={styles.eyebrow}>
            {role === "artisan" ? "Wallet & Payouts" : "Skilled4U Wallet"}
          </Text>
          <Text style={styles.pageTitle}>
            {role === "customer"
              ? "Wallet"
              : artisanView === "wallet"
                ? "Wallet"
                : "Earnings"}
          </Text>
        </View>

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
                    {v === "wallet" ? "Wallet & Withdraw" : "Earnings Analytics"}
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
            {/* Glossy Blue Hero Wallet Card with RollingNumber + SlideToConfirm */}
            <GlossyCard
              variant="blue"
              style={{ marginBottom: 18 }}
              contentStyle={{ padding: 20 }}
            >
              <Text style={styles.heroCardEyebrow}>Available Balance</Text>
              <RollingNumber
                value={`₦${customerBalance.toLocaleString()}`}
                fontSize={38}
                color="#FFFFFF"
                style={{ marginBottom: 14 }}
              />
              <SlideToConfirm
                label="Slide to add ₦5,000"
                variant="glass"
                icon="add"
                onConfirm={handleTopUpCustomer}
                resetAfterConfirm
              />
            </GlossyCard>

            {/* 4 Glossy Quick Actions */}
            <View className="flex-row justify-between mb-6">
              {CUSTOMER_WALLET_ACTIONS.map((action) => (
                <GlossyCard
                  key={action.id}
                  variant="white"
                  borderRadius={20}
                  onPress={() => {
                    triggerLightHaptic();
                    showIsland({
                      title: action.label,
                      subtitle: `Skilled4U ${action.label} ready`,
                      tone: "info",
                    });
                  }}
                  style={styles.actionCard}
                  contentStyle={styles.actionInner}
                >
                  <View style={styles.actionIconWrap}>
                    <Ionicons
                      name={action.icon}
                      size={20}
                      color={colors.brand.royal}
                    />
                  </View>
                  <Text style={styles.actionLabel}>{action.label}</Text>
                </GlossyCard>
              ))}
            </View>

            <Text style={styles.sectionTitle}>This Week</Text>

            {customerTx.map((tx, idx) => (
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
            ))}
          </>
        ) : artisanView === "wallet" ? (
          <>
            <GlossyCard
              variant="blue"
              style={{ marginBottom: 14 }}
              contentStyle={{ padding: 20 }}
            >
              <Text style={styles.heroCardEyebrow}>Withdrawable Earnings</Text>
              <RollingNumber
                value={`₦${artisanBalance.toLocaleString()}`}
                fontSize={38}
                color="#FFFFFF"
                style={{ marginBottom: 14 }}
              />
              <SlideToConfirm
                label="Slide to withdraw ₦20,000"
                variant="glass"
                icon="arrow-up"
                onConfirm={handleWithdrawArtisan}
                resetAfterConfirm
              />
            </GlossyCard>

            <GlossyButton
              title="Custom Bank Withdrawal"
              variant="whiteBlue"
              size="md"
              leftIcon="business-outline"
              rightIcon="chevron-forward"
              onPress={() => setShowWithdrawModal(true)}
              style={{ marginBottom: 20 }}
            />

            <Text style={styles.sectionTitle}>Recent Payouts</Text>

            {artisanTx.map((tx, idx) => (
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
            ))}
          </>
        ) : (
          <>
            <GlossyCard
              variant="blue"
              style={{ marginBottom: 14 }}
              contentStyle={styles.analyticsHero}
            >
              <View>
                <Text style={styles.heroCardEyebrow}>Total Earnings</Text>
                <RollingNumber
                  value={`₦${artisanBalance.toLocaleString()}`}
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

            <View className="flex-row justify-between mb-3.5">
              <GlossyCard
                variant="white"
                borderRadius={22}
                style={styles.halfStat}
                contentStyle={{ padding: 16 }}
              >
                <Text style={styles.statLabel}>Completed Jobs</Text>
                <Text style={styles.statValue}>{completedCount}</Text>
              </GlossyCard>

              <GlossyCard
                variant="white"
                borderRadius={22}
                style={styles.halfStat}
                contentStyle={{ padding: 16 }}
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
              <View className="flex-row items-end justify-between h-32 pt-4 pb-2 border-b border-[#EEF4FC]">
                {CHART_BARS.map((bar) => (
                  <View
                    key={bar.id}
                    style={{
                      height: `${bar.heightPct}%`,
                      width: 22,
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
                ))}
              </View>
              <View className="flex-row justify-between pt-2">
                {["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8"].map((lbl) => (
                  <Text key={lbl} style={styles.axisLabel}>
                    {lbl}
                  </Text>
                ))}
              </View>
            </GlossyCard>
          </>
        )}
      </ScrollView>

      <WithdrawFundsModal
        visible={showWithdrawModal}
        availableBalance={artisanBalance}
        onClose={() => setShowWithdrawModal(false)}
        onSuccessWithdrawal={(amt, bank) => {
          setCelebrateTick((t) => t + 1);
          showIsland({
            title: "Withdrawal Sent!",
            subtitle: `₦${amt.toLocaleString()} → ${bank}`,
            tone: "reward",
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
  actionCard: {
    width: "23.5%",
  },
  actionInner: {
    alignItems: "center",
    paddingVertical: 13,
    paddingHorizontal: 4,
  },
  actionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 7,
  },
  actionLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: colors.brand.ink,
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
  halfStat: {
    width: "48.2%",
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
  axisLabel: {
    fontFamily: "Poppins-Medium",
    fontSize: 10.5,
    color: colors.brand.muted,
  },
});
