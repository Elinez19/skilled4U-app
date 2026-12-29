import { Ionicons } from "@expo/vector-icons";
import * as Crypto from "expo-crypto";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { InteractiveMapCanvas } from "../../components/location/InteractiveMapCanvas";
import { AddressSelectionModal } from "../../components/modals";
import {
  GlossyBackdrop,
  GlossyButton,
  GlossyCheckbox,
  GlossyInput,
  GlossySegmentedControl,
  GlossySelectDropdown,
  SlideToConfirm,
} from "../../components/motion";
import { colors, gradients, shadows } from "../../constants/theme";
import { useBookingFlow } from "../../context/BookingFlowContext";
import { useMarketplace } from "../../context/MarketplaceContext";
import { Artisan, ARTISANS } from "../../data/artisans";
import { useMatchArtisansMutation } from "../../hooks/useBookings";
import { useDynamicIsland } from "../../motion/DynamicIslandContext";
import { triggerLightHaptic, triggerSelectionHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_CURVES } from "../../motion/tokens";

const DISPATCH_SERVICES = [
  {
    id: "plumbing",
    label: "Plumbing",
    icon: "water" as const,
    artisan: ARTISANS[0],
    price: "₦15,000",
    eta: "10 mins",
  },
  {
    id: "electrical",
    label: "Electrical",
    icon: "flash" as const,
    artisan: ARTISANS[1],
    price: "₦12,000",
    eta: "12 mins",
  },
  {
    id: "carpentry",
    label: "Carpentry",
    icon: "hammer" as const,
    artisan: ARTISANS[2],
    price: "₦20,000",
    eta: "15 mins",
  },
  {
    id: "ac",
    label: "AC Repair",
    icon: "snow" as const,
    artisan: ARTISANS[3],
    price: "₦14,000",
    eta: "14 mins",
  },
];

export default function InstantDispatchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const { showIsland } = useDynamicIsland();
  const {
    isAuthenticated,
    role,
    artisans,
    coords,
    savedAddress,
    createBookingAsync,
    payBookingEscrow,
  } = useMarketplace();
  const { startBooking, setConfirmedBooking } = useBookingFlow();
  const matchMutation = useMatchArtisansMutation();

  useEffect(() => {
    if (role === "artisan") {
      router.replace("/job-radar" as any);
    }
  }, [role, router]);

  const [mapCoords, setMapCoords] = useState(coords);
  const [selectedServiceId, setSelectedServiceId] = useState("plumbing");
  const [tier, setTier] = useState<"express" | "standard">("express");
  const [addressChoice, setAddressChoice] = useState("primary");
  const [dispatchAddress, setDispatchAddress] = useState(
    savedAddress || "12 Freedom Street, Wuse 2, Abuja"
  );
  const [landmark, setLandmark] = useState("");
  const [prioritizeVerified, setPrioritizeVerified] = useState(true);
  const [showAddressPicker, setShowAddressPicker] = useState(false);
  const [stage, setStage] = useState<"configure" | "matching" | "matched">(
    "configure"
  );
  const [isDispatching, setIsDispatching] = useState(false);
  const [liveMatchedArtisan, setLiveMatchedArtisan] = useState<Artisan | null>(
    null
  );
  const [liveEtaText, setLiveEtaText] = useState<string | null>(null);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const isDispatchingRef = useRef(false);
  const dispatchIdemRef = useRef(`bk_disp_${Date.now()}`);

  const radarPulse = useSharedValue(0);

  useEffect(() => {
    if (stage === "matching" && !reducedMotion) {
      radarPulse.set(
        withRepeat(
          withSequence(
            withTiming(1, { duration: 950, easing: MOTION_CURVES.easeOut }),
            withTiming(0, { duration: 15 })
          ),
          -1,
          false
        )
      );
    } else {
      radarPulse.set(0);
    }
  }, [radarPulse, reducedMotion, stage]);

  const pulseRingStyle = useAnimatedStyle(() => {
    const p = radarPulse.get();
    return {
      opacity: 0.72 * (1 - p),
      transform: [{ scale: 0.9 + p * 1.15 }],
    };
  });

  const activeService =
    DISPATCH_SERVICES.find((s) => s.id === selectedServiceId) ??
    DISPATCH_SERVICES[0];

  const matchedArtisan =
    liveMatchedArtisan ??
    artisans.find(
      (a) =>
        a.trade
          .toLowerCase()
          .includes(activeService.label.toLowerCase().split(" ")[0]) &&
        a.isOnline &&
        a.availabilityStatus !== "busy_on_job"
    ) ??
    activeService.artisan;

  const basePrice =
    Math.max(
      5000,
      parseInt(matchedArtisan.hourlyRate.replace(/[^0-9]/g, ""), 10) || 15000
    );
  const diagnosticFee = 1500;
  const totalEstimate =
    basePrice + diagnosticFee + (tier === "express" ? 2000 : 0);

  const handleStartMatching = async () => {
    setDispatchError(null);
    setStage("matching");
    playMotionSound("whoosh");
    try {
      dispatchIdemRef.current = `bk_disp_${Crypto.randomUUID()}`;
    } catch {
      dispatchIdemRef.current = `bk_disp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    }
    showIsland({
      title: "Scanning Nearby Pros...",
      subtitle: `Finding verified ${activeService.label.toLowerCase()} specialists`,
      tone: "loading",
    });

    if (isAuthenticated) {
      try {
        const candidates = await matchMutation.mutateAsync({
          trade: activeService.label,
          mode: tier === "express" ? "express" : "scheduled",
          latitude: mapCoords.lat,
          longitude: mapCoords.lon,
          limit: 5,
        });

        if (!candidates || candidates.length === 0) {
          setStage("configure");
          const msg =
            tier === "express"
              ? `All verified ${activeService.label.toLowerCase()} pros are currently busy or offline. Try Standard mode or schedule a later slot.`
              : `No available ${activeService.label.toLowerCase()} pros found right now.`;
          setDispatchError(msg);
          showIsland({
            title: "No Free Pros Right Now",
            subtitle: msg,
            tone: "warning",
          });
          return;
        }

        const top = candidates[0];
        const uiMatch =
          artisans.find((a) => a.id === top.id) ?? {
            ...activeService.artisan,
            id: top.id,
            name: top.name,
            trade: top.trade,
            rating: top.rating,
            reviews: top.reviewsCount,
            distance: top.distance,
            categoryId: top.categoryId || "",
            hourlyRate: top.hourlyRate,
            isOnline: top.isOnline,
            availabilityStatus: "available_now" as const,
          };
        setLiveMatchedArtisan(uiMatch);
        setLiveEtaText(`${top.etaMinutes} mins`);
        setStage("matched");
        playMotionSound("pop");
        showIsland({
          title: `${uiMatch.name} Matched!`,
          subtitle: `${top.etaMinutes} mins ETA • ${top.distance} away`,
          avatar: uiMatch.avatarSource,
          tone: "success",
        });
        return;
      } catch (err) {
        setStage("configure");
        const msg =
          err instanceof Error
            ? err.message
            : "Could not scan available artisans. Please try again.";
        setDispatchError(msg);
        showIsland({
          title: "Match Failed",
          subtitle: msg,
          tone: "warning",
        });
        return;
      }
    }

    setTimeout(() => {
      setStage("matched");
      playMotionSound("pop");
      showIsland({
        title: `${matchedArtisan.name} Matched!`,
        subtitle:
          tier === "express"
            ? `${activeService.eta} Express ETA`
            : "25 mins Standard ETA",
        avatar: matchedArtisan.avatarSource,
        tone: "success",
      });
    }, 1100);
  };

  const handleConfirmDispatch = async () => {
    if (isDispatchingRef.current || isDispatching) return;
    isDispatchingRef.current = true;
    setIsDispatching(true);
    setDispatchError(null);
    try {
      const bookingMode = tier === "express" ? "express" : "scheduled";
      startBooking(matchedArtisan, {
        serviceTitle: `${activeService.label} Dispatch`,
        mode: bookingMode,
        address: dispatchAddress,
        notes: landmark.trim(),
      });

      const created = await createBookingAsync({
        artisanId: matchedArtisan.id,
        categoryId: matchedArtisan.categoryId || null,
        service: `${activeService.label} Dispatch`,
        artisanName: matchedArtisan.name,
        artisanTrade: matchedArtisan.trade,
        dateTime:
          tier === "express"
            ? `Today • Express (${liveEtaText || activeService.eta})`
            : "Today • Standard (25m)",
        bookingMode,
        scheduledDate: new Date().toISOString().split("T")[0],
        scheduledTime:
          tier === "express" ? "Express (Next 15 mins)" : "4:00 PM",
        idempotencyKey: dispatchIdemRef.current,
        expectedTotal: totalEstimate,
        priceNumeric: totalEstimate,
        address: dispatchAddress,
        notes: landmark.trim() || undefined,
        paymentMethod: "card",
      });

      if (isAuthenticated && created.isLiveApi) {
        await payBookingEscrow(created.id, "card");
      }

      setConfirmedBooking(created);
      router.replace("/booking/confirmation" as any);
    } catch (err) {
      isDispatchingRef.current = false;
      const msg =
        err instanceof Error
          ? err.message
          : "This artisan was just booked by someone else. Tap to match another pro.";
      setDispatchError(msg);
      showIsland({
        title: "Dispatch Unavailable",
        subtitle: msg,
        tone: "warning",
      });
    } finally {
      setIsDispatching(false);
    }
  };

  const bottomSafePad = Math.max(insets.bottom + 14, 24);
  const mapHeight = Math.round(screenHeight * 0.34);

  if (role === "artisan") {
    return null;
  }

  return (
    <View style={styles.root}>
      <GlossyBackdrop variant="app" />

      {/* Live Map Header Stage */}
      <View style={[styles.mapStage, { height: mapHeight }]}>
        <InteractiveMapCanvas
          lat={mapCoords.lat}
          lon={mapCoords.lon}
          zoom={14}
          mapLayer="streets"
          pinSize="md"
          defaultDimensions={{ width: screenWidth, height: mapHeight }}
          onPinMoved={(lat, lon) => setMapCoords({ lat, lon })}
          containerStyle={StyleSheet.absoluteFill}
        />

        {/* Floating Top Bar */}
        <View
          style={[styles.topOverlay, { top: Math.max(insets.top + 8, 36) }]}
        >
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              playMotionSound("tap");
              router.back();
            }}
            style={styles.topCircleBtn}
          >
            <Ionicons name="close" size={20} color={colors.brand.ink} />
          </Pressable>

          <View style={styles.livePill}>
            <View style={styles.liveDot} />
            <Text style={styles.livePillText}>Instant Pro Dispatch</Text>
          </View>

          <Pressable
            onPress={() => router.push("/explore" as any)}
            style={styles.topCircleBtn}
          >
            <Ionicons
              name="map-outline"
              size={19}
              color={colors.brand.royal}
            />
          </Pressable>
        </View>
      </View>

      {/* Glossy Lower Panel */}
      <KeyboardAvoidingView
        style={styles.panelShell}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.panelHandle} />

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.panelScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {stage === "configure" ? (
            <Animated.View entering={FadeInDown.duration(260)}>
              <Text style={styles.panelTitle}>Choose Service Trade</Text>
              <Text style={styles.panelSub}>
                Uber-fast matching with vetted pros within 3 km
              </Text>

              <View style={styles.grid}>
                {DISPATCH_SERVICES.map((svc) => {
                  const active = svc.id === selectedServiceId;
                  return (
                    <Pressable
                      key={svc.id}
                      onPress={() => {
                        triggerSelectionHaptic();
                        playMotionSound("tick");
                        setSelectedServiceId(svc.id);
                      }}
                      style={[
                        styles.serviceTile,
                        active && styles.serviceTileActive,
                      ]}
                    >
                      <LinearGradient
                        colors={
                          active
                            ? [...gradients.glossyBlue]
                            : ["#EDF5FF", "#E4F0FF"]
                        }
                        style={styles.serviceIconCircle}
                      >
                        <Ionicons
                          name={svc.icon}
                          size={20}
                          color={active ? "#FFFFFF" : colors.brand.royal}
                        />
                      </LinearGradient>
                      <Text style={styles.serviceTitle}>{svc.label}</Text>
                      <Text style={styles.servicePrice}>
                        {svc.price} • {svc.eta}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.sectionLabel}>Arrival Speed</Text>
              <GlossySegmentedControl<"express" | "standard">
                selectedId={tier}
                onSelect={setTier}
                options={[
                  {
                    id: "express",
                    label: "Express",
                    subtitle: `${activeService.eta} • +₦2k`,
                    icon: "flash",
                  },
                  {
                    id: "standard",
                    label: "Standard",
                    subtitle: "25 mins • Free",
                    icon: "time-outline",
                  },
                ]}
                style={{ marginBottom: 16 }}
              />

              <GlossySelectDropdown
                label="Dispatch Location"
                selectedId={addressChoice}
                onSelect={(val) => {
                  if (val === "pick") {
                    setShowAddressPicker(true);
                  } else if (val === "office") {
                    setAddressChoice("office");
                    setDispatchAddress("Plot 44, Maitama Business District, Abuja");
                  } else {
                    setAddressChoice("primary");
                    setDispatchAddress(
                      savedAddress || "12 Freedom Street, Wuse 2, Abuja"
                    );
                  }
                }}
                options={[
                  {
                    id: "primary",
                    label: "Current Saved Address",
                    subtitle: dispatchAddress,
                    icon: "home-outline",
                  },
                  {
                    id: "office",
                    label: "Office / Secondary",
                    subtitle: "Plot 44, Maitama Business District, Abuja",
                    icon: "business-outline",
                  },
                  {
                    id: "pick",
                    label: "Pin Another Location on Map...",
                    subtitle: "Open Address Book",
                    icon: "map-outline",
                  },
                ]}
              />

              <GlossyInput
                label="Quick Issue / Landmark"
                optionalTag="(Optional)"
                leftIcon="document-text-outline"
                value={landmark}
                onChangeText={setLandmark}
                placeholder="e.g. Kitchen sink burst, white gate beside salon"
              />

              <GlossyCheckbox
                label="Prioritize top-rated NIN-verified pros only"
                subtitle="4.8★+ background-checked specialists"
                checked={prioritizeVerified}
                onToggle={setPrioritizeVerified}
              />

              {dispatchError ? (
                <View
                  style={{
                    marginTop: 12,
                    padding: 12,
                    borderRadius: 16,
                    backgroundColor: "#FEF2F2",
                    borderWidth: 1,
                    borderColor: "#FCA5A5",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: "Poppins-Medium",
                      fontSize: 12,
                      color: "#B91C1C",
                    }}
                  >
                    {dispatchError}
                  </Text>
                </View>
              ) : null}
            </Animated.View>
          ) : stage === "matching" ? (
            <View style={styles.matchingStage}>
              <View style={styles.radarCenter}>
                <Animated.View style={[styles.radarRing, pulseRingStyle]} />
                <LinearGradient
                  colors={[...gradients.glossyBlue]}
                  style={styles.radarCore}
                >
                  <Ionicons
                    name={activeService.icon}
                    size={34}
                    color="#FFFFFF"
                  />
                </LinearGradient>
              </View>
              <Text style={styles.matchingTitle}>
                Scanning verified {activeService.label.toLowerCase()} pros...
              </Text>
              <Text style={styles.matchingSub}>
                Checking live GPS distance and artisan availability near{" "}
                {dispatchAddress.split(",")[0]}
              </Text>
            </View>
          ) : (
            <Animated.View entering={FadeInDown.duration(280)}>
              <View style={styles.matchedBadgeRow}>
                <View style={styles.matchedPill}>
                  <Ionicons name="checkmark-circle" size={14} color="#FFFFFF" />
                  <Text style={styles.matchedPillText}>
                    PRO AVAILABLE NOW
                  </Text>
                </View>
                <Text style={styles.matchedPrice}>
                  ₦{totalEstimate.toLocaleString()}
                </Text>
              </View>

              <View style={styles.matchedCard}>
                <Image
                  source={matchedArtisan.avatarSource}
                  style={styles.matchedAvatar}
                  resizeMode="cover"
                />
                <View style={{ flex: 1, marginLeft: 14 }}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Text style={styles.matchedName}>{matchedArtisan.name}</Text>
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color={colors.brand.royal}
                      style={{ marginLeft: 5 }}
                    />
                  </View>
                  <Text style={styles.matchedMeta}>
                    {matchedArtisan.trade} • ★ {matchedArtisan.rating} (
                    {matchedArtisan.reviews} reviews)
                  </Text>
                  <Text style={styles.matchedEta}>
                    Arrives in{" "}
                    {tier === "express" ? activeService.eta : "25 mins"} •{" "}
                    {matchedArtisan.distance} away
                  </Text>
                </View>
              </View>

              <View style={styles.matchedSummaryBox}>
                <View style={styles.matchedSummaryRow}>
                  <Ionicons
                    name="location"
                    size={15}
                    color={colors.brand.royal}
                  />
                  <Text style={styles.matchedSummaryText} numberOfLines={2}>
                    {dispatchAddress}
                  </Text>
                </View>
                <View style={styles.matchedSummaryRow}>
                  <Ionicons
                    name="shield-checkmark"
                    size={15}
                    color={colors.brand.royal}
                  />
                  <Text style={styles.matchedSummaryText}>
                    Protected by Safe Pay + 4-digit Handshake PIN
                  </Text>
                </View>
              </View>
            </Animated.View>
          )}
        </ScrollView>

        {/* Pinned Safe-Area Footer Dock */}
        {stage !== "matching" ? (
          <View style={[styles.footerDock, { paddingBottom: bottomSafePad }]}>
            {stage === "configure" ? (
              <GlossyButton
                title="Find Nearest Pro Now"
                rightBadge={`₦${totalEstimate.toLocaleString()}`}
                variant="blue"
                size="lg"
                rightIcon="flash"
                onPress={handleStartMatching}
              />
            ) : (
              <View style={{ gap: 10 }}>
                <SlideToConfirm
                  label={`Slide to dispatch • ₦${totalEstimate.toLocaleString()}`}
                  loadingLabel="Confirming Dispatch..."
                  status={isDispatching ? "loading" : "idle"}
                  variant="blue"
                  icon="navigate"
                  onConfirm={handleConfirmDispatch}
                />
                <GlossyButton
                  title="Choose Another Service"
                  variant="whiteBlue"
                  size="sm"
                  onPress={() => setStage("configure")}
                />
              </View>
            )}
          </View>
        ) : null}
      </KeyboardAvoidingView>

      <AddressSelectionModal
        visible={showAddressPicker}
        role="customer"
        titleOverride="Select Dispatch Address"
        primaryButtonLabel="Use This Address"
        onClose={() => setShowAddressPicker(false)}
        onAddressConfirmed={(addr) => {
          setDispatchAddress(addr.address);
          setMapCoords({ lat: addr.latitude, lon: addr.longitude });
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
    backgroundColor: "#EDF5FF",
  },
  mapStage: {
    width: "100%",
    position: "relative",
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
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 15,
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
  livePillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.ink,
  },
  panelShell: {
    flex: 1,
    marginTop: -26,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderCurve: "continuous",
    borderTopWidth: 1,
    borderColor: colors.brand.glassStroke,
    overflow: "hidden",
    ...shadows.raised,
  },
  panelHandle: {
    width: 44,
    height: 5,
    borderRadius: 99,
    backgroundColor: "rgba(22, 100, 246, 0.20)",
    alignSelf: "center",
    marginTop: 12,
    marginBottom: 8,
  },
  panelScroll: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 24,
  },
  panelTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 20,
    color: colors.brand.ink,
  },
  panelSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
    marginBottom: 16,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
    marginBottom: 18,
  },
  serviceTile: {
    width: "48.2%",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 14,
    ...shadows.card,
  },
  serviceTileActive: {
    backgroundColor: "#F2F7FF",
    borderColor: colors.brand.royal,
    ...shadows.raised,
  },
  serviceIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 15,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
  },
  serviceTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 14.5,
    color: colors.brand.ink,
  },
  servicePrice: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: colors.brand.royal,
    marginTop: 1,
  },
  sectionLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
    marginBottom: 8,
  },
  matchingStage: {
    alignItems: "center",
    paddingVertical: 44,
    paddingHorizontal: 16,
  },
  radarCenter: {
    width: 140,
    height: 140,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  radarRing: {
    position: "absolute",
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 2.5,
    borderColor: colors.brand.royal,
    backgroundColor: "rgba(22, 100, 246, 0.14)",
  },
  radarCore: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.blueGlow,
  },
  matchingTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 18.5,
    color: colors.brand.ink,
    textAlign: "center",
    marginBottom: 6,
  },
  matchingSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    lineHeight: 20,
    color: colors.brand.slate,
    textAlign: "center",
  },
  matchedBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  matchedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  matchedPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    letterSpacing: 0.6,
    color: "#FFFFFF",
  },
  matchedPrice: {
    fontFamily: "Poppins-Bold",
    fontSize: 20,
    color: colors.brand.ink,
    fontVariant: ["tabular-nums"],
  },
  matchedCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F9FF",
    borderRadius: 24,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 16,
    marginBottom: 14,
    ...shadows.card,
  },
  matchedAvatar: {
    width: 64,
    height: 64,
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  matchedName: {
    fontFamily: "Poppins-Bold",
    fontSize: 16.5,
    color: colors.brand.ink,
  },
  matchedMeta: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
    marginTop: 1,
  },
  matchedEta: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.royal,
    marginTop: 4,
  },
  matchedSummaryBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 15,
    gap: 10,
  },
  matchedSummaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  matchedSummaryText: {
    flex: 1,
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    color: colors.brand.ink,
  },
  footerDock: {
    backgroundColor: "rgba(255, 255, 255, 0.97)",
    borderTopWidth: 1,
    borderTopColor: "rgba(22, 100, 246, 0.09)",
    paddingHorizontal: 20,
    paddingTop: 14,
  },
});
