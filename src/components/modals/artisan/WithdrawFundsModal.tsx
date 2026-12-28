import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors, shadows } from "../../../constants/theme";
import { useMarketplace } from "../../../context/MarketplaceContext";
import { useDynamicIsland } from "../../../motion/DynamicIslandContext";
import { triggerSelectionHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossySelectDropdown } from "../../motion/GlossyDropdownAction";
import { GlossyCheckbox } from "../../motion/GlossyFormControls";
import { BaseBottomSheet } from "../common/BaseBottomSheet";

interface WithdrawFundsModalProps {
  visible: boolean;
  availableBalance?: number;
  onClose: () => void;
  onSuccessWithdrawal: (amount: number, bankName: string) => void;
}

const PRESET_AMOUNTS = [10000, 25000, 50000];

const BANK_OPTIONS = [
  {
    id: "GTBank •••• 4821",
    label: "Guaranty Trust Bank (GTB)",
    subtitle: "0129344821 • Emeka Okafor",
    icon: "business-outline" as const,
  },
  {
    id: "Kuda •••• 3441",
    label: "Kuda Microfinance Bank",
    subtitle: "2019883441 • Emeka Okafor",
    icon: "card-outline" as const,
  },
  {
    id: "Access Bank •••• 9910",
    label: "Access Bank PLC",
    subtitle: "0694419910 • Emeka Okafor",
    icon: "wallet-outline" as const,
  },
];

const SPEED_OPTIONS = [
  {
    id: "instant",
    label: "Instant Transfer (₦50 fee)",
    subtitle: "Arrives in under 60 seconds",
    icon: "flash-outline" as const,
  },
  {
    id: "standard",
    label: "Standard Bank Payout (Free)",
    subtitle: "Settles within 24 hours",
    icon: "time-outline" as const,
  },
];

export function WithdrawFundsModal({
  visible,
  availableBalance,
  onClose,
  onSuccessWithdrawal,
}: WithdrawFundsModalProps) {
  const { artisanBalance, withdrawArtisanWallet } = useMarketplace();
  const { showIsland } = useDynamicIsland();

  const liveBalance = availableBalance ?? artisanBalance;
  const [amountStr, setAmountStr] = useState("25000");
  const [selectedBank, setSelectedBank] = useState(BANK_OPTIONS[0].id);
  const [speed, setSpeed] = useState("instant");
  const [saveAsDefault, setSaveAsDefault] = useState(true);

  const amountNum = parseInt(amountStr.replace(/[^0-9]/g, ""), 10) || 0;
  const fee = speed === "instant" ? 50 : 0;
  const netPayout = Math.max(0, amountNum - fee);

  const handleWithdraw = () => {
    if (amountNum < 1000 || amountNum > liveBalance) {
      showIsland({
        title: "Invalid Amount",
        subtitle: `Enter between ₦1,000 and ₦${liveBalance.toLocaleString()}`,
        tone: "warning",
      });
      return;
    }

    withdrawArtisanWallet(amountNum, selectedBank);
    onSuccessWithdrawal(amountNum, selectedBank);
    onClose();
  };

  return (
    <BaseBottomSheet
      visible={visible}
      onClose={onClose}
      title="Withdraw Earnings"
      subtitle={`Available: ₦${liveBalance.toLocaleString()}`}
      maxHeight="88%"
      footer={
        <GlossyButton
          title="Confirm Withdrawal"
          rightBadge={`₦${netPayout.toLocaleString()}`}
          variant="blue"
          size="md"
          rightIcon="arrow-forward"
          onPress={handleWithdraw}
        />
      }
    >
      {/* Amount Input */}
      <Text style={styles.label}>Withdrawal Amount (₦)</Text>
      <View style={styles.amountBox}>
        <Text style={styles.currencySign}>₦</Text>
        <TextInput
          value={amountStr}
          onChangeText={(t) => setAmountStr(t.replace(/[^0-9]/g, ""))}
          keyboardType="numeric"
          placeholder="0"
          placeholderTextColor="#8AA6CC"
          style={styles.amountInput}
        />
      </View>

      {/* Preset Chips */}
      <View style={styles.presetRow}>
        {PRESET_AMOUNTS.map((amt) => {
          const active = amountNum === amt;
          return (
            <Pressable
              key={amt}
              onPress={() => {
                triggerSelectionHaptic();
                playMotionSound("tick");
                setAmountStr(String(amt));
              }}
              style={[styles.presetPill, active && styles.presetActive]}
            >
              <Text
                style={[styles.presetText, active && { color: "#FFFFFF" }]}
              >
                ₦{(amt / 1000).toFixed(0)}k
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            playMotionSound("tick");
            setAmountStr(String(liveBalance));
          }}
          style={[
            styles.presetPill,
            amountNum === liveBalance && styles.presetActive,
          ]}
        >
          <Text
            style={[
              styles.presetText,
              amountNum === liveBalance && { color: "#FFFFFF" },
            ]}
          >
            Max
          </Text>
        </Pressable>
      </View>

      {/* Dropdown 1: Bank Account */}
      <GlossySelectDropdown
        label="Destination Bank Account"
        selectedId={selectedBank}
        onSelect={setSelectedBank}
        options={BANK_OPTIONS}
      />

      {/* Dropdown 2: Payout Speed */}
      <GlossySelectDropdown
        label="Payout Speed"
        selectedId={speed}
        onSelect={setSpeed}
        options={SPEED_OPTIONS}
      />

      {/* Net Summary */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryMuted}>Processing Fee</Text>
          <Text style={styles.summaryVal}>₦{fee}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryBold}>Net Bank Payout</Text>
          <Text style={styles.summaryBlue}>₦{netPayout.toLocaleString()}</Text>
        </View>
      </View>

      <GlossyCheckbox
        label="Set this bank as my default payout account"
        checked={saveAsDefault}
        onToggle={setSaveAsDefault}
      />
    </BaseBottomSheet>
  );
}

const styles = StyleSheet.create({
  label: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
    marginBottom: 7,
  },
  amountBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.glassStrokeStrong,
    borderRadius: 22,
    borderCurve: "continuous",
    paddingHorizontal: 16,
    height: 60,
    marginBottom: 10,
    ...shadows.card,
  },
  currencySign: {
    fontFamily: "Poppins-Bold",
    fontSize: 24,
    color: colors.brand.royal,
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontFamily: "Poppins-Bold",
    fontSize: 24,
    color: colors.brand.ink,
    fontVariant: ["tabular-nums"],
  },
  presetRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  presetPill: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    borderRadius: 999,
    paddingVertical: 9,
    alignItems: "center",
    ...shadows.card,
  },
  presetActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
    ...shadows.blueGlow,
  },
  presetText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
  },
  summaryCard: {
    backgroundColor: colors.brand.iceTint,
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 15,
    marginBottom: 14,
    gap: 6,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryMuted: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
  },
  summaryVal: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.ink,
    fontVariant: ["tabular-nums"],
  },
  summaryBold: {
    fontFamily: "Poppins-Bold",
    fontSize: 13.5,
    color: colors.brand.ink,
  },
  summaryBlue: {
    fontFamily: "Poppins-Bold",
    fontSize: 17,
    color: colors.brand.royal,
    fontVariant: ["tabular-nums"],
  },
});
