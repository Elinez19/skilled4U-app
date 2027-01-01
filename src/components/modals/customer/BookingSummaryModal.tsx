import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { colors } from "../../../constants/theme";
import { useMarketplace } from "../../../context/MarketplaceContext";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossySelectDropdown } from "../../motion/GlossyDropdownAction";
import { BaseBottomSheet } from "../common/BaseBottomSheet";
import { BookingScheduleData } from "./ScheduleBookingModal";

interface BookingSummaryModalProps {
  visible: boolean;
  data: BookingScheduleData | null;
  onClose: () => void;
  onBookingConfirmed: () => void;
}

const PROMO_DISCOUNTS: Record<string, number> = {
  NONE: 0,
  FIRSTFIX20: 2500,
  WEEKEND10: 1500,
  LOYALTY5K: 5000,
};

export function BookingSummaryModal({
  visible,
  data,
  onClose,
  onBookingConfirmed,
}: BookingSummaryModalProps) {
  const {
    isAuthenticated,
    customerBalance,
    createBookingAsync,
    payBookingEscrow,
  } = useMarketplace();
  const [paymentMethod, setPaymentMethod] = useState("card");
  const [promoCode, setPromoCode] = useState("NONE");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (!data) return null;

  const basePriceNum = Math.max(
    5000,
    parseInt(data.artisan.hourlyRate.replace(/[^0-9]/g, ""), 10) || 15000
  );
  const diagnosticFee = 1500;
  const promoDiscount = PROMO_DISCOUNTS[promoCode] ?? 0;
  const totalAmount = Math.max(
    5000,
    basePriceNum + diagnosticFee - promoDiscount
  );

  const handleConfirm = async () => {
    if (isSubmitting) return;
    if (isAuthenticated && paymentMethod === "wallet") {
      setSubmitError(
        "Direct wallet debit is coming soon. Please select Debit / Credit Card or Bank Transfer."
      );
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const created = await createBookingAsync({
        artisanId: data.artisan.id,
        categoryId: data.artisan.categoryId || null,
        service: data.artisan.trade,
        artisanName: data.artisan.name,
        artisanTrade: data.artisan.trade,
        dateTime: `${data.dateLabel} • ${data.timeSlot}`,
        bookingMode: "scheduled",
        scheduledDate:
          data.dateISO || new Date().toISOString().split("T")[0],
        scheduledTime: data.timeSlot,
        promoCode: promoCode === "NONE" ? null : promoCode,
        expectedTotal: totalAmount,
        priceNumeric: totalAmount,
        address: data.address,
        notes: data.notes,
        paymentMethod,
      });

      if (
        isAuthenticated &&
        created.isLiveApi &&
        (paymentMethod === "card" || paymentMethod === "bank_transfer")
      ) {
        const payRes = await payBookingEscrow(
          created.id,
          paymentMethod === "bank_transfer" ? "bank_transfer" : "card"
        );
        if (!payRes.isPaid) {
          setSubmitError(
            "Booking slot reserved, but escrow payment is still pending. Complete checkout from My Bookings."
          );
          return;
        }
      }

      onBookingConfirmed();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not confirm booking. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BaseBottomSheet
      visible={visible}
      onClose={onClose}
      title="Booking Summary"
      subtitle="Review schedule & protected payment"
      scrollable
      maxHeight="90%"
      footer={
        <GlossyButton
          title="Confirm & Dispatch Artisan"
          variant="blue"
          size="md"
          loading={isSubmitting}
          rightIcon="arrow-forward"
          onPress={handleConfirm}
        />
      }
    >
      {/* Artisan Summary Banner */}
      <View style={styles.artisanBanner}>
        <Image
          source={data.artisan.avatarSource}
          style={styles.artisanAvatar}
          resizeMode="cover"
        />
        <View className="flex-1 ml-3">
          <Text style={styles.artisanName}>{data.artisan.name}</Text>
          <Text style={styles.artisanMeta}>
            {data.artisan.trade} • {data.dateLabel} • {data.timeSlot}
          </Text>
          <Text style={styles.addressLine} numberOfLines={1}>
            {data.address}
          </Text>
        </View>
      </View>

      {/* Dropdown 1: Payment Method */}
      <GlossySelectDropdown
        label="Payment Method"
        selectedId={paymentMethod}
        onSelect={setPaymentMethod}
        options={[
          {
            id: "card",
            label: "Debit / Credit Card",
            subtitle: "Instant protected card checkout",
            icon: "card-outline",
          },
          {
            id: "bank_transfer",
            label: "Bank Transfer",
            subtitle: "Pay via instant Nigerian bank transfer",
            icon: "business-outline",
          },
          ...(!isAuthenticated
            ? [
                {
                  id: "wallet",
                  label: "Demo Wallet",
                  subtitle: `Available balance: ₦${customerBalance.toLocaleString()}`,
                  icon: "wallet-outline" as const,
                },
              ]
            : []),
        ]}
      />

      {/* Dropdown 2: Promo Code / Credits */}
      <GlossySelectDropdown
        label="Promo & Loyalty Credit"
        selectedId={promoCode}
        onSelect={setPromoCode}
        options={[
          {
            id: "FIRSTFIX20",
            label: "FIRSTFIX20 (-₦2,500)",
            subtitle: "Weekend repair savings applied",
            icon: "sparkles-outline",
          },
          {
            id: "LOYALTY5K",
            label: "LOYALTY5K (-₦5,000)",
            subtitle: "Skilled4U loyalty credit",
            icon: "ribbon-outline",
          },
          {
            id: "WEEKEND10",
            label: "WEEKEND10 (-₦1,500)",
            subtitle: "Priority dispatch discount",
            icon: "flash-outline",
          },
          {
            id: "NONE",
            label: "No Promo Code",
            subtitle: "Standard service pricing",
            icon: "remove-circle-outline",
          },
        ]}
      />

      {/* Transparent Blue & White Price Breakdown */}
      <View style={styles.breakdownCard}>
        <View style={styles.rowBetween}>
          <Text style={styles.rowMuted}>Estimated Labor</Text>
          <Text style={styles.rowVal}>₦{basePriceNum.toLocaleString()}</Text>
        </View>
        <View style={styles.rowBetween}>
          <Text style={styles.rowMuted}>Call-Out & Inspection</Text>
          <Text style={styles.rowVal}>₦{diagnosticFee.toLocaleString()}</Text>
        </View>
        <View style={styles.rowBetween}>
          <Text style={styles.rowMuted}>Escrow Protection</Text>
          <Text style={styles.rowVal}>Included</Text>
        </View>
        {promoDiscount > 0 ? (
          <View style={styles.rowBetween}>
            <Text style={styles.rowBlue}>Promo Savings ({promoCode})</Text>
            <Text style={styles.rowBlueBold}>
              -₦{promoDiscount.toLocaleString()}
            </Text>
          </View>
        ) : null}

        <View style={styles.divider} />

        <View style={styles.rowBetween}>
          <View className="flex-row items-center">
            <Ionicons
              name="shield-checkmark"
              size={16}
              color={colors.brand.royal}
            />
            <Text style={styles.totalLabel}>Total Due</Text>
          </View>
          <Text style={styles.totalValue}>₦{totalAmount.toLocaleString()}</Text>
        </View>
      </View>

      {submitError ? (
        <View
          style={{
            backgroundColor: "#FFF2F2",
            borderColor: "#FECACA",
            borderWidth: 1,
            borderRadius: 14,
            padding: 12,
            marginBottom: 4,
          }}
        >
          <Text
            style={{
              fontFamily: "Poppins-Medium",
              fontSize: 12.5,
              color: "#B91C1C",
            }}
          >
            {submitError}
          </Text>
        </View>
      ) : null}
    </BaseBottomSheet>
  );
}

const styles = StyleSheet.create({
  artisanBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand.iceTint,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 13,
    marginBottom: 16,
  },
  artisanAvatar: {
    width: 50,
    height: 50,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  artisanName: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
  },
  artisanMeta: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: colors.brand.royal,
  },
  addressLine: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  breakdownCard: {
    backgroundColor: "#F6FAFF",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 15,
    marginBottom: 18,
    gap: 7,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowMuted: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
  },
  rowVal: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.ink,
  },
  rowBlue: {
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    color: colors.brand.royal,
  },
  rowBlueBold: {
    fontFamily: "Poppins-Bold",
    fontSize: 12.5,
    color: colors.brand.royal,
  },
  divider: {
    height: 1,
    backgroundColor: colors.brand.iceBorder,
    marginVertical: 4,
  },
  totalLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.ink,
    marginLeft: 6,
  },
  totalValue: {
    fontFamily: "Poppins-Bold",
    fontSize: 19,
    color: colors.brand.royal,
  },
});
