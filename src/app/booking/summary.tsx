import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BookingStepHeader } from "../../components/booking/BookingStepHeader";
import {
  GlossyBackdrop,
  GlossyButton,
  GlossyCard,
  GlossyCheckbox,
  GlossyInput,
  GlossySelectDropdown,
  RollingNumber,
  SlideConfirmStatus,
  SlideToConfirm,
} from "../../components/motion";
import { colors, shadows } from "../../constants/theme";
import {
  BOOKING_PROMO_DISCOUNTS,
  BookingPaymentMethod,
  useBookingFlow,
} from "../../context/BookingFlowContext";
import { LiveBooking, useMarketplace } from "../../context/MarketplaceContext";
import { ApiError } from "../../lib/apiClient";
import { useDynamicIsland } from "../../motion/DynamicIslandContext";
import { playMotionSound } from "../../motion/sounds";

interface AlternativeArtisanSuggestion {
  id: string;
  name: string;
  trade: string;
  rating: number;
  hourlyRate: string;
  isOnline: boolean;
  distance: string;
}

export default function BookingSummaryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { showIsland } = useDynamicIsland();
  const {
    isAuthenticated,
    artisans,
    customerBalance,
    createBookingAsync,
    payBookingEscrow,
  } = useMarketplace();
  const { draft, pricing, startBooking, updateDraft, setConfirmedBooking } =
    useBookingFlow();

  const [customPromo, setCustomPromo] = useState("");
  const [slideStatus, setSlideStatus] = useState<SlideConfirmStatus>("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [alternativePros, setAlternativePros] = useState<
    AlternativeArtisanSuggestion[]
  >([]);
  const isSubmittingRef = useRef(false);
  const createdBookingRef = useRef<{
    idempotencyKey: string;
    booking: LiveBooking;
  } | null>(null);

  const handleApplyCustomPromo = () => {
    const code = customPromo.trim().toUpperCase();
    if (!code) return;
    if (BOOKING_PROMO_DISCOUNTS[code] !== undefined) {
      updateDraft({ promoCode: code });
      playMotionSound("pop");
      showIsland({
        title: `${code} Applied!`,
        subtitle: `Saved ₦${BOOKING_PROMO_DISCOUNTS[code].toLocaleString()}`,
        tone: "reward",
      });
      setCustomPromo("");
    } else {
      showIsland({
        title: "Code Not Found",
        subtitle: "Try FIRSTFIX20, WEEKEND10, LOYALTY5K, or SKILLED25",
        tone: "warning",
      });
    }
  };

  const handleConfirmBooking = async () => {
    // Synchronous ref lock prevents same-frame double-taps across SlideToConfirm + fallback button
    if (isSubmittingRef.current || slideStatus === "loading") return;
    if (!draft.escrowAgreed) {
      setSubmitError("Please confirm the Payment Protection checkbox first.");
      setSlideStatus("idle");
      return;
    }

    if (isAuthenticated && draft.paymentMethod === "wallet") {
      setSubmitError(
        "Direct wallet debit is coming soon. Please select Debit / Credit Card or Bank Transfer for protected escrow checkout."
      );
      setSlideStatus("idle");
      return;
    }

    isSubmittingRef.current = true;
    setSlideStatus("loading");
    setSubmitError(null);
    setAlternativePros([]);

    try {
      const compiledNotes = [
        draft.selectedSubServices.length > 0
          ? `Tasks: ${draft.selectedSubServices.join(", ")}`
          : null,
        draft.accessNote.trim() ? `Access: ${draft.accessNote.trim()}` : null,
        draft.notes.trim() || null,
      ]
        .filter(Boolean)
        .join(" • ");

      const effectivePromoCode =
        pricing.promoIneligibleReason || draft.promoCode === "NONE"
          ? null
          : draft.promoCode;

      const created =
        createdBookingRef.current?.idempotencyKey === draft.idempotencyKey
          ? createdBookingRef.current.booking
          : await createBookingAsync({
              artisanId: draft.artisan.id,
              categoryId: draft.artisan.categoryId || null,
              service:
                draft.selectedSubServices[0] ||
                draft.serviceTitle ||
                draft.artisan.trade,
              artisanName: draft.artisan.name,
              artisanTrade: draft.artisan.trade,
              dateTime:
                draft.mode === "express"
                  ? `Today • ${draft.timeSlot}`
                  : `${draft.dateLabel} • ${draft.timeSlot}`,
              bookingMode: draft.mode,
              scheduledDate: draft.dateISO,
              scheduledTime: draft.timeSlot,
              bringMaterials: draft.bringMaterials,
              promoCode: effectivePromoCode,
              idempotencyKey: draft.idempotencyKey,
              expectedTotal: pricing.totalAmount,
              clientPhone: draft.contactPhone,
              priceNumeric: pricing.totalAmount,
              address: draft.address,
              notes: compiledNotes,
              paymentMethod: draft.paymentMethod,
            });

      createdBookingRef.current = {
        idempotencyKey: draft.idempotencyKey,
        booking: created,
      };

      let finalPaymentStatus = created.paymentStatus;
      if (
        isAuthenticated &&
        created.isLiveApi &&
        (draft.paymentMethod === "card" ||
          draft.paymentMethod === "bank_transfer")
      ) {
        const payRes = await payBookingEscrow(
          created.id,
          draft.paymentMethod === "bank_transfer" ? "bank_transfer" : "card"
        );
        finalPaymentStatus = payRes.isPaid ? "escrowed" : "unpaid";
      }

      setSlideStatus("done");
      setConfirmedBooking({
        ...created,
        paymentStatus: finalPaymentStatus,
      });

      setTimeout(() => {
        router.replace("/booking/confirmation" as any);
      }, 360);
    } catch (err) {
      isSubmittingRef.current = false;
      setSlideStatus("idle");
      if (
        err instanceof ApiError &&
        err.details &&
        typeof err.details === "object" &&
        "alternativeArtisans" in err.details &&
        Array.isArray(
          (err.details as { alternativeArtisans?: unknown }).alternativeArtisans
        )
      ) {
        setAlternativePros(
          (err.details as { alternativeArtisans: AlternativeArtisanSuggestion[] })
            .alternativeArtisans
        );
      }
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not confirm booking. Please try again."
      );
    }
  };

  const bottomSafePad = Math.max(insets.bottom + 14, 24);

  return (
    <View style={styles.root}>
      <GlossyBackdrop variant="app" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={{ paddingTop: Math.max(insets.top + 4, 16) }}>
          <BookingStepHeader
            step={2}
            title="Review & Pay"
            subtitle="Verify details before dispatching"
            onBack={() => router.back()}
          />
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* 1. Appointment Receipt Overview with Quick Edit */}
          <Animated.View entering={FadeInDown.duration(260)}>
            <GlossyCard
              variant="white"
              borderRadius={26}
              style={{ marginBottom: 16 }}
              contentStyle={styles.receiptPad}
            >
              <View style={styles.receiptHeader}>
                <View style={styles.proLeft}>
                  <Image
                    source={draft.artisan.avatarSource}
                    style={styles.proAvatar}
                    resizeMode="cover"
                  />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.proName} numberOfLines={1}>
                      {draft.artisan.name}
                    </Text>
                    <Text style={styles.proTrade}>
                      {draft.artisan.trade} • ★ {draft.artisan.rating}
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => router.back()}
                  style={styles.editPill}
                >
                  <Ionicons
                    name="create-outline"
                    size={13}
                    color={colors.brand.royal}
                  />
                  <Text style={styles.editPillText}>Edit</Text>
                </Pressable>
              </View>

              <View style={styles.receiptDivider} />

              <View style={styles.detailStack}>
                <View style={styles.detailRow}>
                  <Ionicons
                    name={draft.mode === "express" ? "flash" : "calendar"}
                    size={15}
                    color={colors.brand.royal}
                  />
                  <Text style={styles.detailText}>
                    {draft.mode === "express"
                      ? `Express Priority • ${draft.timeSlot}`
                      : `${draft.dateLabel} • ${draft.timeSlot}`}
                  </Text>
                </View>

                <View style={styles.detailRow}>
                  <Ionicons
                    name="location"
                    size={15}
                    color={colors.brand.royal}
                  />
                  <Text style={styles.detailText} numberOfLines={2}>
                    {draft.address}
                  </Text>
                </View>

                {draft.selectedSubServices.length > 0 ? (
                  <View style={styles.taskChipRow}>
                    {draft.selectedSubServices.map((t) => (
                      <View key={t} style={styles.taskChip}>
                        <Text style={styles.taskChipText}>{t}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            </GlossyCard>
          </Animated.View>

          {/* 2. Payment Method Dropdown */}
          <Animated.View entering={FadeInDown.delay(60).duration(260)}>
            <GlossySelectDropdown
              label="Payment Method"
              selectedId={draft.paymentMethod}
              onSelect={(val) =>
                updateDraft({ paymentMethod: val as BookingPaymentMethod })
              }
              options={[
                {
                  id: "card",
                  label: "Debit / Credit Card",
                  subtitle: "Instant protected card checkout via Bachs.io",
                  icon: "card-outline",
                },
                {
                  id: "bank_transfer",
                  label: "Bank Transfer",
                  subtitle: "Pay via instant Nigerian bank transfer (NIP)",
                  icon: "business-outline",
                },
                ...(!isAuthenticated
                  ? [
                      {
                        id: "wallet",
                        label: "Demo Wallet",
                        subtitle: `Demo balance: ₦${customerBalance.toLocaleString()}`,
                        icon: "wallet-outline" as const,
                      },
                    ]
                  : []),
              ]}
            />

            {/* 3. Promo Dropdown + Custom Promo Code Input */}
            <GlossySelectDropdown
              label="Promo & Loyalty Credit"
              selectedId={draft.promoCode}
              onSelect={(val) => updateDraft({ promoCode: val })}
              options={[
                {
                  id: "FIRSTFIX20",
                  label: "FIRSTFIX20 (-₦2,500)",
                  subtitle: "First repair savings applied",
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

            <GlossyInput
              label="Or Enter a Custom Code"
              optionalTag="(Optional)"
              leftIcon="pricetag-outline"
              value={customPromo}
              onChangeText={setCustomPromo}
              autoCapitalize="characters"
              placeholder="e.g. SKILLED25"
              rightElement={
                <Pressable
                  onPress={handleApplyCustomPromo}
                  style={styles.applyCodeBtn}
                >
                  <Text style={styles.applyCodeText}>Apply</Text>
                </Pressable>
              }
            />

            {/* 4. Arrival Contact Phone Field */}
            <GlossyInput
              label="Contact Phone for Arrival"
              leftIcon="call-outline"
              keyboardType="phone-pad"
              value={draft.contactPhone}
              onChangeText={(text) => updateDraft({ contactPhone: text })}
              placeholder="+234 800 000 0000"
            />
          </Animated.View>

          {/* 5. Transparent Price Breakdown Card */}
          <Animated.View entering={FadeInDown.delay(110).duration(260)}>
            <GlossyCard
              variant="white"
              borderRadius={26}
              style={{ marginBottom: 14 }}
              contentStyle={styles.breakdownBody}
            >
              <Text style={styles.breakdownTitle}>Price Breakdown</Text>

              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>Estimated Labor</Text>
                <Text style={styles.priceVal}>
                  ₦{pricing.baseLabor.toLocaleString()}
                </Text>
              </View>
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>Call-Out & Inspection</Text>
                <Text style={styles.priceVal}>
                  ₦{pricing.diagnosticFee.toLocaleString()}
                </Text>
              </View>
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>Escrow Protection</Text>
                <Text style={styles.priceVal}>Included</Text>
              </View>
              {pricing.expressFee > 0 ? (
                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>Express Priority Dispatch</Text>
                  <Text style={styles.priceVal}>
                    ₦{pricing.expressFee.toLocaleString()}
                  </Text>
                </View>
              ) : null}
              {pricing.materialsAllowance > 0 ? (
                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>
                    Refundable Materials Allowance
                  </Text>
                  <Text style={styles.priceVal}>
                    ₦{pricing.materialsAllowance.toLocaleString()}
                  </Text>
                </View>
              ) : null}
              {pricing.promoDiscount > 0 ? (
                <View style={styles.priceRow}>
                  <Text style={styles.promoLabel}>
                    Promo Savings ({draft.promoCode})
                  </Text>
                  <Text style={styles.promoVal}>
                    -₦{pricing.promoDiscount.toLocaleString()}
                  </Text>
                </View>
              ) : pricing.promoIneligibleReason ? (
                <View style={styles.priceRow}>
                  <Text style={[styles.priceLabel, { color: "#B45309", flex: 1 }]}>
                    {pricing.promoIneligibleReason}
                  </Text>
                </View>
              ) : null}

              <View style={styles.receiptDivider} />

              <View style={styles.totalRow}>
                <View style={styles.totalLeft}>
                  <Ionicons
                    name="shield-checkmark"
                    size={17}
                    color={colors.brand.royal}
                  />
                  <Text style={styles.totalLabel}>Total Due</Text>
                </View>
                <RollingNumber
                  value={`₦${pricing.totalAmount.toLocaleString()}`}
                  fontSize={22}
                  color={colors.brand.royal}
                />
              </View>
            </GlossyCard>

            {/* 6. Payment Protection Agreement Checkbox */}
            <GlossyCheckbox
              label="I understand my payment is held safely until completion"
              subtitle="Released only after I share my 4-digit Handshake PIN upon satisfactory completion."
              checked={draft.escrowAgreed}
              onToggle={(v) => {
                setSubmitError(null);
                updateDraft({ escrowAgreed: v });
              }}
            />

            {submitError ? (
              <View style={styles.errorBanner}>
                <Ionicons
                  name="alert-circle"
                  size={18}
                  color={colors.brand.royal}
                  style={{ marginRight: 8 }}
                />
                <Text style={styles.errorText}>{submitError}</Text>
              </View>
            ) : null}

            {alternativePros.length > 0 ? (
              <GlossyCard
                variant="white"
                borderRadius={22}
                style={{ marginTop: 12 }}
                contentStyle={{ padding: 14 }}
              >
                <Text style={[styles.breakdownTitle, { marginBottom: 8 }]}>
                  Available Pros for This Slot
                </Text>
                <View style={{ gap: 8 }}>
                  {alternativePros.map((alt) => (
                    <Pressable
                      key={alt.id}
                      onPress={() => {
                        const fullMatch = artisans.find((a) => a.id === alt.id);
                        if (fullMatch) {
                          startBooking(fullMatch, {
                            serviceTitle: draft.serviceTitle,
                            selectedSubServices: draft.selectedSubServices,
                            mode: draft.mode,
                            address: draft.address,
                            notes: draft.notes,
                          });
                          updateDraft({
                            dateISO: draft.dateISO,
                            dateLabel: draft.dateLabel,
                            timeSlot: draft.timeSlot,
                            promoCode: draft.promoCode,
                            bringMaterials: draft.bringMaterials,
                            paymentMethod: draft.paymentMethod,
                          });
                          setSubmitError(null);
                          setAlternativePros([]);
                          showIsland({
                            title: `Switched to ${fullMatch.name}`,
                            subtitle: `${fullMatch.hourlyRate} • Ready to confirm`,
                            tone: "success",
                          });
                        }
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        backgroundColor: colors.brand.iceTint,
                        borderRadius: 14,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                      }}
                    >
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={styles.proName} numberOfLines={1}>
                          {alt.name}
                        </Text>
                        <Text style={styles.proTrade}>
                          {alt.trade} • ★ {alt.rating} • {alt.distance}
                        </Text>
                      </View>
                      <Text style={styles.promoVal}>{alt.hourlyRate} →</Text>
                    </Pressable>
                  ))}
                </View>
              </GlossyCard>
            ) : null}
          </Animated.View>
        </ScrollView>

        {/* Pinned Safe-Area Glossy Bottom Dock */}
        <View style={[styles.bottomDock, { paddingBottom: bottomSafePad }]}>
          <SlideToConfirm
            label={`Slide to confirm • ₦${pricing.totalAmount.toLocaleString()}`}
            loadingLabel="Confirming & Dispatching..."
            doneLabel="Confirmed!"
            status={slideStatus}
            disabled={!draft.escrowAgreed}
            onConfirm={handleConfirmBooking}
            variant="blue"
            icon="shield-checkmark"
          />

          <GlossyButton
            title="Or Tap to Confirm & Dispatch"
            variant="ghost"
            size="sm"
            disabled={!draft.escrowAgreed || slideStatus === "loading"}
            onPress={handleConfirmBooking}
            style={{ marginTop: 4 }}
          />
        </View>
      </KeyboardAvoidingView>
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
    paddingBottom: 28,
  },
  receiptPad: {
    padding: 16,
  },
  receiptHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  proLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 10,
  },
  proAvatar: {
    width: 48,
    height: 48,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 2,
    borderColor: colors.brand.iceTint,
  },
  proName: {
    fontFamily: "Poppins-Bold",
    fontSize: 15.5,
    color: colors.brand.ink,
  },
  proTrade: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  editPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.brand.iceTint,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  editPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
  },
  receiptDivider: {
    height: 1,
    backgroundColor: "rgba(22, 100, 246, 0.09)",
    marginVertical: 12,
  },
  detailStack: {
    gap: 8,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  detailText: {
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    color: colors.brand.ink,
    flex: 1,
  },
  taskChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  taskChip: {
    backgroundColor: colors.brand.iceTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  taskChipText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: colors.brand.royal,
  },
  applyCodeBtn: {
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    marginLeft: 8,
  },
  applyCodeText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: "#FFFFFF",
  },
  breakdownBody: {
    padding: 18,
    gap: 8,
  },
  breakdownTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 14.5,
    color: colors.brand.ink,
    marginBottom: 4,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  priceLabel: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.slate,
  },
  priceVal: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
    fontVariant: ["tabular-nums"],
  },
  promoLabel: {
    fontFamily: "Poppins-Medium",
    fontSize: 13,
    color: colors.brand.royal,
  },
  promoVal: {
    fontFamily: "Poppins-Bold",
    fontSize: 13,
    color: colors.brand.royal,
    fontVariant: ["tabular-nums"],
  },
  totalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  totalLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  totalLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.royal,
    borderRadius: 18,
    borderCurve: "continuous",
    padding: 13,
    marginTop: 12,
  },
  errorText: {
    flex: 1,
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    color: colors.brand.ink,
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
