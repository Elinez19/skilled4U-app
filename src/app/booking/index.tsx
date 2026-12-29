import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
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
import { AddressSelectionModal } from "../../components/modals";
import {
  GlossyBackdrop,
  GlossyButton,
  GlossyCard,
  GlossyCheckbox,
  GlossyInput,
  GlossySegmentedControl,
  GlossySelectDropdown,
  RollingNumber,
} from "../../components/motion";
import { BookingCalendar } from "../../components/ui/BookingCalendar";
import { colors, shadows } from "../../constants/theme";
import { BookingMode, useBookingFlow } from "../../context/BookingFlowContext";
import { useMarketplace } from "../../context/MarketplaceContext";
import { ARTISANS } from "../../data/artisans";
import { useArtisanAvailability } from "../../hooks/useBookings";
import { formatLocalYmd } from "../../lib/mappers";
import { triggerSelectionHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";

const ARRIVAL_WINDOWS = [
  {
    id: "10:00 AM",
    label: "Morning Slot • 10:00 AM",
    subtitle: "Arrival window 10:00 AM – 12:00 PM",
    icon: "sunny-outline" as const,
  },
  {
    id: "1:00 PM",
    label: "Midday Slot • 1:00 PM",
    subtitle: "Arrival window 1:00 PM – 3:00 PM",
    icon: "time-outline" as const,
  },
  {
    id: "4:00 PM",
    label: "Evening Slot • 4:00 PM",
    subtitle: "Arrival window 4:00 PM – 6:00 PM",
    icon: "partly-sunny-outline" as const,
  },
];

const QUICK_SLOTS = [
  "9:00 AM",
  "10:00 AM",
  "11:30 AM",
  "1:00 PM",
  "2:30 PM",
  "4:00 PM",
];

const PROPERTY_TYPES = [
  {
    id: "residence",
    label: "Apartment / Residence",
    subtitle: "Home, flat, or duplex",
    icon: "home-outline" as const,
  },
  {
    id: "office",
    label: "Office / Commercial",
    subtitle: "Workspace, shop, or studio",
    icon: "business-outline" as const,
  },
  {
    id: "estate",
    label: "Gated Estate / Compound",
    subtitle: "Security gate pass may apply",
    icon: "shield-outline" as const,
  },
];

export default function BookingDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ artisanId?: string }>();
  const { isAuthenticated, artisans, categories, savedAddress } = useMarketplace();
  const { draft, pricing, startBooking, updateDraft } = useBookingFlow();

  const [addressChoice, setAddressChoice] = useState("primary");
  const [showAddressPicker, setShowAddressPicker] = useState(false);

  const availabilityQuery = useArtisanAvailability(
    draft.artisan.id,
    draft.dateISO,
    isAuthenticated
  );
  const liveAvail = availabilityQuery.data;
  const canExpressNow = liveAvail
    ? liveAvail.canBookExpressNow
    : draft.artisan.isOnline && draft.artisan.availabilityStatus !== "busy_on_job";

  const slotAvailabilityMap = useMemo(() => {
    const map = new Map<string, { available: boolean; reason?: "past" | "booked" }>();
    if (liveAvail?.slots) {
      for (const s of liveAvail.slots) {
        map.set(s.time, { available: s.available, reason: s.reason });
      }
    }
    return map;
  }, [liveAvail?.slots]);

  // Auto-switch to scheduled mode if Express is unavailable for this artisan
  useEffect(() => {
    if (liveAvail && !liveAvail.canBookExpressNow && draft.mode === "express") {
      const firstOpen = liveAvail.slots.find((s) => s.available)?.time ?? "10:00 AM";
      updateDraft({ mode: "scheduled", timeSlot: firstOpen });
    }
  }, [draft.mode, liveAvail, updateDraft]);

  // Auto-advance to tomorrow when today has 0 available slots (e.g. after 4:00 PM),
  // or auto-pick the first available slot if the selected slot is booked/past.
  useEffect(() => {
    if (draft.mode !== "scheduled" || !liveAvail?.slots) return;
    const availableSlots = liveAvail.slots.filter((s) => s.available);
    const todayIso = formatLocalYmd(new Date());

    if (availableSlots.length === 0 && draft.dateISO === todayIso) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      updateDraft({
        dateISO: formatLocalYmd(tomorrow),
        dateLabel: tomorrow.toLocaleDateString("en-US", {
          weekday: "short",
          day: "numeric",
          month: "short",
        }),
        timeSlot: "10:00 AM",
      });
      return;
    }

    const current = slotAvailabilityMap.get(draft.timeSlot);
    if (current && !current.available && availableSlots.length > 0) {
      updateDraft({ timeSlot: availableSlots[0].time });
    }
  }, [
    draft.dateISO,
    draft.mode,
    draft.timeSlot,
    liveAvail?.slots,
    slotAvailabilityMap,
    updateDraft,
  ]);

  const availableArrivalWindows = useMemo(() => {
    if (!liveAvail?.slots) return ARRIVAL_WINDOWS;
    const filtered = ARRIVAL_WINDOWS.filter((w) => {
      const meta = slotAvailabilityMap.get(w.id);
      return !meta || meta.available;
    });
    return filtered;
  }, [liveAvail?.slots, slotAvailabilityMap]);

  const hasValidScheduledSlot = useMemo(() => {
    if (draft.mode !== "scheduled") return canExpressNow;
    if (!liveAvail?.slots) return true;
    const current = slotAvailabilityMap.get(draft.timeSlot);
    return current ? current.available : liveAvail.slots.some((s) => s.available);
  }, [canExpressNow, draft.mode, draft.timeSlot, liveAvail?.slots, slotAvailabilityMap]);

  // Sync if opened directly via deep link with ?artisanId=...
  useEffect(() => {
    if (params.artisanId && draft.artisan.id !== params.artisanId) {
      const pool = artisans.length > 0 ? artisans : ARTISANS;
      const found = pool.find((a) => a.id === params.artisanId);
      if (found) {
        startBooking(found);
      }
    }
  }, [artisans, draft.artisan.id, params.artisanId, startBooking]);

  // Resolve sub-service checkboxes matching the artisan's trade
  const taskChecklist = useMemo(() => {
    const matchedCat = categories.find(
      (c) =>
        c.id === draft.artisan.categoryId ||
        c.title.toLowerCase().includes(draft.artisan.trade.toLowerCase())
    );
    if (matchedCat?.subServices && matchedCat.subServices.length > 0) {
      return matchedCat.subServices.slice(0, 5);
    }
    return draft.artisan.skills.length > 0
      ? draft.artisan.skills
      : [
          "Inspection & Diagnostics",
          "Primary Repair / Fix",
          "Replacement Installation",
          "Safety & Quality Check",
        ];
  }, [categories, draft.artisan.categoryId, draft.artisan.skills, draft.artisan.trade]);

  const toggleSubService = (task: string) => {
    const exists = draft.selectedSubServices.includes(task);
    updateDraft({
      selectedSubServices: exists
        ? draft.selectedSubServices.filter((t) => t !== task)
        : [...draft.selectedSubServices, task],
    });
  };

  const handleModeChange = (mode: BookingMode) => {
    if (mode === "express" && !canExpressNow) {
      return;
    }
    const firstOpen =
      liveAvail?.slots.find((s) => s.available)?.time ?? "10:00 AM";
    updateDraft({
      mode,
      timeSlot: mode === "express" ? "Express (Next 15 mins)" : firstOpen,
    });
  };

  const handleContinue = () => {
    router.push("/booking/summary" as any);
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
            step={1}
            title="Book Service"
            subtitle={draft.artisan.trade}
            onBack={() => router.back()}
          />
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* 1. Artisan Glass Hero Card */}
          <Animated.View entering={FadeInDown.duration(280)}>
            <GlossyCard
              variant="white"
              borderRadius={26}
              style={{ marginBottom: 18 }}
              contentStyle={styles.artisanCardBody}
            >
              <View style={styles.avatarRing}>
                <Image
                  source={draft.artisan.avatarSource}
                  style={styles.artisanAvatar}
                  resizeMode="cover"
                />
              </View>
              <View style={{ flex: 1, marginLeft: 13 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.artisanName} numberOfLines={1}>
                    {draft.artisan.name}
                  </Text>
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color={colors.brand.royal}
                    style={{ marginLeft: 5 }}
                  />
                </View>
                <Text style={styles.artisanMeta}>
                  {draft.artisan.trade} • ★ {draft.artisan.rating} (
                  {draft.artisan.reviews})
                </Text>
                <View style={styles.metaBadgeRow}>
                  <View style={styles.miniBluePill}>
                    <Ionicons
                      name="shield-checkmark"
                      size={11}
                      color={colors.brand.royal}
                    />
                    <Text style={styles.miniBluePillText}>Safe Pay Protected</Text>
                  </View>
                  <Text style={styles.rateTag}>{draft.artisan.hourlyRate}</Text>
                </View>
              </View>
            </GlossyCard>
          </Animated.View>

          {/* 2. Express Now vs Schedule Later Segmented Control */}
          <Animated.View entering={FadeInDown.delay(50).duration(280)}>
            <Text style={styles.sectionTitle}>When do you need help?</Text>
            <GlossySegmentedControl<BookingMode>
              selectedId={draft.mode}
              onSelect={handleModeChange}
              options={[
                {
                  id: "express",
                  label: "Express Now",
                  subtitle: canExpressNow
                    ? "~15 mins • +₦2k"
                    : liveAvail?.availabilityStatus === "busy_on_job"
                      ? "Busy right now"
                      : "Offline now",
                  icon: "flash",
                },
                {
                  id: "scheduled",
                  label: "Schedule Later",
                  subtitle: "Pick date & slot",
                  icon: "calendar-outline",
                },
              ]}
              style={{ marginBottom: 16 }}
            />

            {!canExpressNow ? (
              <GlossyCard
                variant="ice"
                borderRadius={20}
                style={{ marginBottom: 14 }}
                contentStyle={styles.expressBanner}
              >
                <View style={styles.expressIconCircle}>
                  <Ionicons name="time-outline" size={20} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.expressTitle}>
                    {liveAvail?.availabilityStatus === "busy_on_job"
                      ? `${draft.artisan.name.split(" ")[0]} is on an active job`
                      : `${draft.artisan.name.split(" ")[0]} is currently offline`}
                  </Text>
                  <Text style={styles.expressSub}>
                    Express Dispatch is paused for this pro right now. Pick an
                    open scheduled slot below.
                  </Text>
                </View>
              </GlossyCard>
            ) : null}

            {draft.mode === "express" ? (
              <GlossyCard
                variant="ice"
                borderRadius={22}
                style={{ marginBottom: 18 }}
                contentStyle={styles.expressBanner}
              >
                <View style={styles.expressIconCircle}>
                  <Ionicons name="flash" size={20} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.expressTitle}>
                    Priority Express Dispatch
                  </Text>
                  <Text style={styles.expressSub}>
                    {draft.artisan.name.split(" ")[0]} is {draft.artisan.distance}{" "}
                    away and can arrive in ~15 mins.
                  </Text>
                </View>
              </GlossyCard>
            ) : (
              <View style={{ marginBottom: 18 }}>
                <BookingCalendar
                  selectedDate={draft.dateISO}
                  onSelectDate={(iso, formatted) =>
                    updateDraft({ dateISO: iso, dateLabel: formatted })
                  }
                  initialMode="strip"
                />

                {availableArrivalWindows.length > 0 ? (
                  <GlossySelectDropdown
                    label="Preferred Arrival Window"
                    selectedId={
                      availableArrivalWindows.some((w) => w.id === draft.timeSlot)
                        ? draft.timeSlot
                        : availableArrivalWindows[0].id
                    }
                    onSelect={(val) => updateDraft({ timeSlot: val })}
                    options={availableArrivalWindows}
                  />
                ) : (
                  <GlossyCard
                    variant="ice"
                    borderRadius={18}
                    style={{ marginBottom: 14 }}
                    contentStyle={{ padding: 14 }}
                  >
                    <Text style={styles.expressTitle}>
                      No open slots left on {draft.dateLabel}
                    </Text>
                    <Text style={styles.expressSub}>
                      Please select another date above to see available times.
                    </Text>
                  </GlossyCard>
                )}

                <Text style={styles.subFieldLabel}>
                  Or tap an exact time (booked & past slots disabled)
                </Text>
                <View style={styles.slotGrid}>
                  {QUICK_SLOTS.map((slot) => {
                    const active = draft.timeSlot === slot;
                    const slotMeta = slotAvailabilityMap.get(slot);
                    const disabled = slotMeta ? !slotMeta.available : false;
                    return (
                      <Pressable
                        key={slot}
                        disabled={disabled}
                        onPress={() => {
                          triggerSelectionHaptic();
                          playMotionSound("tick");
                          updateDraft({ timeSlot: slot });
                        }}
                        style={[
                          styles.slotPill,
                          active && !disabled && styles.slotPillActive,
                          disabled && { opacity: 0.42, backgroundColor: "#F1F5F9" },
                        ]}
                      >
                        <Text
                          style={[
                            styles.slotPillText,
                            active && !disabled && { color: "#FFFFFF" },
                            disabled && { color: "#94A3B8" },
                          ]}
                        >
                          {disabled && slotMeta?.reason === "booked"
                            ? `${slot} • Taken`
                            : slot}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          </Animated.View>

          {/* 3. Specific Tasks Checkboxes */}
          <Animated.View entering={FadeInDown.delay(90).duration(280)}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>What needs to be done?</Text>
              <Text style={styles.sectionCounter}>
                {draft.selectedSubServices.length} selected
              </Text>
            </View>
            <View style={styles.checkStack}>
              {taskChecklist.map((task) => (
                <GlossyCheckbox
                  key={task}
                  label={task}
                  checked={draft.selectedSubServices.includes(task)}
                  onToggle={() => toggleSubService(task)}
                />
              ))}
            </View>
          </Animated.View>

          {/* 4. Location, Property Type & Notes */}
          <Animated.View
            entering={FadeInDown.delay(130).duration(280)}
            style={{ marginTop: 18 }}
          >
            <Text style={styles.sectionTitle}>Location & Access</Text>

            <GlossySelectDropdown
              label="Service Address"
              selectedId={addressChoice}
              onSelect={(val) => {
                if (val === "pick") {
                  setShowAddressPicker(true);
                } else {
                  setAddressChoice("primary");
                  updateDraft({
                    address: savedAddress || "12 Freedom Street, Wuse 2, Abuja",
                  });
                }
              }}
              options={[
                {
                  id: "primary",
                  label: "Saved Service Address",
                  subtitle:
                    addressChoice === "primary"
                      ? draft.address
                      : savedAddress || "12 Freedom Street, Wuse 2, Abuja",
                  icon: "home-outline",
                },
                {
                  id: "pick",
                  label: "Choose on Live Map...",
                  subtitle: "Open Address Book & GPS Pin",
                  icon: "map-outline",
                },
              ]}
            />

            <GlossySelectDropdown
              label="Property Type"
              selectedId={draft.propertyType}
              onSelect={(val) => updateDraft({ propertyType: val })}
              options={PROPERTY_TYPES}
            />

            <GlossyInput
              label="Gate Code / Landmark"
              optionalTag="(Optional)"
              leftIcon="key-outline"
              value={draft.accessNote}
              onChangeText={(text) => updateDraft({ accessNote: text })}
              placeholder="e.g. Estate Gate 2, Flat 4B, white gate"
            />

            <GlossyInput
              label="Job Notes"
              optionalTag="(Optional)"
              value={draft.notes}
              onChangeText={(text) => updateDraft({ notes: text })}
              placeholder="Describe the issue, tools needed, or symptoms..."
              multiline
              numberOfLines={3}
            />

            {/* Service Preference Checkboxes */}
            <Text style={[styles.sectionTitle, { marginTop: 4 }]}>
              Booking Preferences
            </Text>
            <View style={styles.checkStack}>
              <GlossyCheckbox
                label="Bring basic replacement materials / parts"
                subtitle="Adds ₦3,500 refundable parts allowance"
                rightText="+₦3,500"
                checked={draft.bringMaterials}
                onToggle={(v) => updateDraft({ bringMaterials: v })}
              />
              <GlossyCheckbox
                label="Call me 10 minutes before arrival"
                subtitle="Artisan notifies you ahead of gate check-in"
                checked={draft.notifyBeforeArrival}
                onToggle={(v) => updateDraft({ notifyBeforeArrival: v })}
              />
            </View>
          </Animated.View>
        </ScrollView>

        {/* Pinned Safe-Area Glossy Bottom Dock */}
        <View style={[styles.bottomDock, { paddingBottom: bottomSafePad }]}>
          <View style={styles.dockTopRow}>
            <View>
              <Text style={styles.dockEyebrow}>Estimated Total</Text>
              <RollingNumber
                value={`₦${pricing.totalAmount.toLocaleString()}`}
                fontSize={22}
                color={colors.brand.ink}
              />
            </View>
            <View style={styles.dockRightMeta}>
              <Ionicons
                name="shield-checkmark"
                size={14}
                color={colors.brand.royal}
              />
              <Text style={styles.dockRightText}>
                {draft.mode === "express" ? "Express ~15m" : draft.dateLabel}
              </Text>
            </View>
          </View>

          <GlossyButton
            title={
              hasValidScheduledSlot
                ? "Review & Pay"
                : "Select an Open Date & Slot"
            }
            variant="blue"
            size="lg"
            disabled={!hasValidScheduledSlot}
            rightIcon="arrow-forward"
            onPress={handleContinue}
          />
        </View>
      </KeyboardAvoidingView>

      <AddressSelectionModal
        visible={showAddressPicker}
        role="customer"
        titleOverride="Select Service Address"
        primaryButtonLabel="Use This Address"
        onClose={() => setShowAddressPicker(false)}
        onAddressConfirmed={(addr) => {
          updateDraft({ address: addr.address });
          setAddressChoice("primary");
          setShowAddressPicker(false);
        }}
      />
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
  artisanCardBody: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
  },
  avatarRing: {
    width: 58,
    height: 58,
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 2,
    borderColor: colors.brand.iceTint,
    overflow: "hidden",
    backgroundColor: colors.brand.iceTint,
  },
  artisanAvatar: {
    width: "100%",
    height: "100%",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  artisanName: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: colors.brand.ink,
    flexShrink: 1,
  },
  artisanMeta: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
    marginTop: 1,
  },
  metaBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
  },
  miniBluePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.brand.iceTint,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  miniBluePillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10.5,
    color: colors.brand.royal,
  },
  rateTag: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.royal,
    fontVariant: ["tabular-nums"],
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 15.5,
    color: colors.brand.ink,
    marginBottom: 10,
  },
  sectionCounter: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
    marginBottom: 10,
  },
  expressBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    gap: 12,
  },
  expressIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 16,
    borderCurve: "continuous",
    backgroundColor: colors.brand.royal,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.blueGlow,
  },
  expressTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.ink,
  },
  expressSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    lineHeight: 17.5,
    color: colors.brand.slate,
    marginTop: 1,
  },
  subFieldLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.slate,
    marginBottom: 9,
  },
  slotGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 9,
  },
  slotPill: {
    width: "31.5%",
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    ...shadows.card,
  },
  slotPillActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
    ...shadows.blueGlow,
  },
  slotPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.ink,
    fontVariant: ["tabular-nums"],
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
  dockTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  dockEyebrow: {
    fontFamily: "Poppins-Medium",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  dockRightMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.brand.iceTint,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  dockRightText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.royal,
  },
});
