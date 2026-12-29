import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { colors, gradients, shadows } from "../../constants/theme";
import { useBookingFlow } from "../../context/BookingFlowContext";
import { AppNotification, useMarketplace } from "../../context/MarketplaceContext";
import { ARTISAN_JOB_REQUESTS, Artisan, ARTISANS } from "../../data/artisans";
import { Category, CUSTOMER_ONBOARDING_SERVICES } from "../../data/categories";
import { useJobPostings } from "../../hooks/useJobPostings";
import { useSavedItems } from "../../hooks/useSavedItems";
import { useDynamicIsland } from "../../motion/DynamicIslandContext";
import { triggerLightHaptic, triggerSelectionHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { InteractiveMapCanvas } from "../location/InteractiveMapCanvas";
import {
  DEFAULT_SMART_FILTERS,
  EmergencyUrgentModal,
  NotificationDetailModal,
  NotificationPreferencesModal,
  PromoOffersModal,
  SmartFilterModal,
  SmartFilterState,
} from "../modals";
import {
  CelebrationBurst,
  GlossyCard,
  GlossyTopDrawer,
  TopDrawerNotificationItem,
} from "../motion";

interface CustomerHomeViewProps {
  customerName?: string;
  locationTitle: string;
  coords: { lat: number; lon: number };
  onCoordsChange: (lat: number, lon: number) => void;
  onEditLocation: () => void;
  onCategoryPress: (category: Category) => void;
  onSwitchRole: (nextRole: "customer" | "artisan") => void;
}

const INSTANT_SERVICE_PACKAGES = [
  {
    id: "job-1",
    brand: "Skilled4U Express",
    location: "Abuja • Verified",
    title: "Emergency Pipe & Leak Fix",
    priceRange: "₦12,000 – ₦20,000 / job",
    proCount: "+12",
    icon: "water" as const,
    tags: ["Same Day", "Safe Pay", "Insured"],
  },
  {
    id: "job-2",
    brand: "Certified Electrical",
    location: "Wuse 2 • Verified",
    title: "Inverter & Fan Installation",
    priceRange: "₦10,000 – ₦18,000 / job",
    proCount: "+9",
    icon: "flash" as const,
    tags: ["Urgent", "Certified", "Tools Ready"],
  },
  {
    id: "job-3",
    brand: "Cooling Specialists",
    location: "Gwarinpa • Verified",
    title: "Full Split AC Servicing",
    priceRange: "₦14,000 – ₦22,000 / job",
    proCount: "+7",
    icon: "snow" as const,
    tags: ["Gas Refill", "Warranty", "4.9★"],
  },
];

export function CustomerHomeView({
  locationTitle,
  coords,
  onCoordsChange,
  onEditLocation,
  onSwitchRole,
}: CustomerHomeViewProps) {
  const { showIsland } = useDynamicIsland();
  const { startBooking } = useBookingFlow();
  const {
    isAuthenticated,
    categories,
    artisans,
    bookings,
    customerBalance,
    notifications,
    userAvatar,
    clearAllNotifications,
    dismissNotification,
    markNotificationRead,
  } = useMarketplace();

  const upcomingBooking = useMemo(
    () => bookings.find((b) => b.tab === "Upcoming") ?? null,
    [bookings]
  );

  const myPostingsQuery = useJobPostings(
    { mine: true },
    isAuthenticated
  );
  const myOpenPostings = useMemo(
    () =>
      (myPostingsQuery.data ?? []).filter(
        (p) => p.status === "open" || p.status === "assigned"
      ),
    [myPostingsQuery.data]
  );
  const {
    savedArtisanIds,
    isArtisanSaved,
    isJobSaved,
    toggleSavedArtisan,
    toggleSavedJob,
  } = useSavedItems();

  const [selectedServiceFilter, setSelectedServiceFilter] =
    useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<SmartFilterState>(DEFAULT_SMART_FILTERS);

  // Modals
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState<AppNotification | null>(
    null
  );
  const [showNotifPrefs, setShowNotifPrefs] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showPromoModal, setShowPromoModal] = useState(false);
  const [showUrgentModal, setShowUrgentModal] = useState(false);
  const [celebrateTick, setCelebrateTick] = useState(0);

  const drawerItems: TopDrawerNotificationItem[] = useMemo(
    () =>
      notifications.map((n) => ({
        id: n.id,
        title: n.title,
        subtitle: n.subtitle,
        timeGroup: n.timeGroup,
        icon: n.icon,
        amountBadge: n.amountBadge,
        actionLabel: n.actionLabel,
        onAction: n.route
          ? () => {
              setShowNotifDrawer(false);
              markNotificationRead(n.id);
              router.push(n.route as any);
            }
          : undefined,
      })),
    [markNotificationRead, notifications]
  );

  const filteredArtisans = useMemo(() => {
    const sourceList = artisans.length > 0 ? artisans : ARTISANS;
    const activeCat = categories.find((c) => c.id === selectedServiceFilter);
    const activeKeyword = (
      activeCat?.title.split(/[\s/]+/)[0] || selectedServiceFilter
    ).toLowerCase();

    return sourceList.filter((artisan) => {
      const numericRate =
        parseInt(artisan.hourlyRate.replace(/[^0-9]/g, ""), 10) || 15000;
      const matchesCategory =
        selectedServiceFilter === "all" ||
        artisan.categoryId === selectedServiceFilter ||
        artisan.serviceKey === selectedServiceFilter ||
        artisan.serviceKey.includes(activeKeyword) ||
        artisan.trade.toLowerCase().includes(activeKeyword);
      const matchesSearch =
        !searchQuery.trim() ||
        artisan.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        artisan.trade.toLowerCase().includes(searchQuery.toLowerCase()) ||
        artisan.skills.some((s) =>
          s.toLowerCase().includes(searchQuery.toLowerCase())
        );
      const matchesBudget = numericRate <= filters.maxBudget;
      const matchesRating = artisan.rating >= filters.minRating;
      return matchesCategory && matchesSearch && matchesBudget && matchesRating;
    });
  }, [artisans, categories, filters.maxBudget, filters.minRating, searchQuery, selectedServiceFilter]);

  const hasActiveFilter =
    selectedServiceFilter !== "all" ||
    searchQuery.trim().length > 0 ||
    filters.maxBudget < DEFAULT_SMART_FILTERS.maxBudget ||
    filters.minRating > DEFAULT_SMART_FILTERS.minRating;

  const displayedArtisans = filteredArtisans;
  const unreadCount = notifications.filter((n) => n.timeGroup === "new").length;

  return (
    <View className="flex-1">
      <CelebrationBurst triggerKey={celebrateTick} />

      {/* ============================================================
          1. TOP HEADER BAR (Matches Reference Image 1 & Image 2)
          Avatar Left · Current Location Center · Notification Bell Right
         ============================================================ */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => {
            triggerLightHaptic();
            playMotionSound("tap");
            router.push("/(tabs)/account");
          }}
          style={styles.avatarRing}
        >
          <LinearGradient
            colors={[...gradients.glossyBlue]}
            style={StyleSheet.absoluteFill}
          />
          {userAvatar ? (
            <Image
              source={{ uri: userAvatar }}
              style={styles.avatarImg}
              resizeMode="cover"
            />
          ) : (
            <Ionicons name="person" size={20} color="#FFFFFF" />
          )}
        </Pressable>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            playMotionSound("tap");
            onEditLocation();
          }}
          style={styles.locationCenter}
        >
          <View className="flex-row items-center">
            <Text style={styles.locationEyebrow}>Current Location</Text>
            <Ionicons
              name="chevron-down"
              size={12}
              color={colors.brand.slate}
              style={{ marginLeft: 3 }}
            />
          </View>
          <View className="flex-row items-center mt-0.5">
            <Ionicons name="location" size={14} color={colors.brand.royal} />
            <Text style={styles.locationValue} numberOfLines={1}>
              {locationTitle || "12 Freedom St, Abuja"}
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            setShowNotifDrawer(true);
          }}
          style={styles.bellCircle}
        >
          <Ionicons
            name="notifications-outline"
            size={20}
            color={colors.brand.ink}
          />
          {unreadCount > 0 ? <View style={styles.bellDot} /> : null}
        </Pressable>
      </View>

      {/* Compact Utility Strip: Wallet · Saved · 24/7 Urgent · Role Switch */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.utilityStrip}
        style={{ marginBottom: 14 }}
      >
        <Pressable
          onPress={() => {
            triggerLightHaptic();
            playMotionSound("tap");
            router.push("/(tabs)/market");
          }}
          style={styles.utilityChip}
        >
          <Ionicons name="wallet-outline" size={13} color={colors.brand.royal} />
          <Text style={styles.utilityChipText}>
            Wallet • ₦{customerBalance.toLocaleString()}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            playMotionSound("tap");
            router.push("/saved" as any);
          }}
          style={styles.utilityChip}
        >
          <Ionicons name="heart-outline" size={13} color={colors.brand.royal} />
          <Text style={styles.utilityChipText}>
            Saved ({savedArtisanIds.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            playMotionSound("pop");
            router.push("/post-job" as any);
          }}
          style={styles.utilityChipUrgent}
        >
          <Ionicons name="add-circle" size={13} color="#FFFFFF" />
          <Text style={styles.utilityChipUrgentText}>Post a Job</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            playMotionSound("pop");
            setShowUrgentModal(true);
          }}
          style={styles.utilityChip}
        >
          <Ionicons name="flash" size={13} color={colors.brand.royal} />
          <Text style={styles.utilityChipText}>24/7 Urgent</Text>
        </Pressable>

        {!isAuthenticated ? (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              playMotionSound("tick");
              onSwitchRole("artisan");
            }}
            style={styles.utilityChip}
          >
            <Ionicons
              name="swap-horizontal"
              size={13}
              color={colors.brand.royal}
            />
            <Text style={styles.utilityChipText}>Artisan View</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {/* ============================================================
          2. STACKED SMART COMMAND CARD (Exact Layout of Reference Image 1 Left!)
          Glossy Deep-Blue Active-Visit Cap + Nested White Search & Categories Deck
         ============================================================ */}
      <View style={styles.commandCardShell}>
        {/* Top Peek Glossy Blue Cap ("Active Booking" or "Quick Dispatch") */}
        <LinearGradient
          colors={["#0C3B9E", "#1664F6", "#1D78FF"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.commandTopCap}
        >
          {upcomingBooking ? (
            <View className="flex-row items-center justify-between">
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  playMotionSound("whoosh");
                  router.push(
                    `/job/${encodeURIComponent(upcomingBooking.id)}` as any
                  );
                }}
                className="flex-row items-center flex-1 mr-2"
              >
                <Image
                  source={upcomingBooking.avatar}
                  style={styles.capMiniAvatar}
                  resizeMode="cover"
                />
                <View className="flex-1 ml-2.5">
                  <Text style={styles.capTitle} numberOfLines={1}>
                    {upcomingBooking.artisanName}
                  </Text>
                  <Text style={styles.capSub} numberOfLines={1}>
                    {upcomingBooking.service} • {upcomingBooking.status}
                  </Text>
                </View>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  playMotionSound("tap");
                  router.push(
                    `/booking-tracking/${encodeURIComponent(upcomingBooking.id)}` as any
                  );
                }}
                style={styles.capActionPill}
              >
                <Ionicons name="navigate" size={12} color="#FFFFFF" />
                <Text style={styles.capActionText}>TRACK</Text>
              </Pressable>
            </View>
          ) : (
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center flex-1 mr-2">
                <View
                  style={[
                    styles.capMiniAvatar,
                    {
                      backgroundColor: "rgba(255,255,255,0.22)",
                      alignItems: "center",
                      justifyContent: "center",
                    },
                  ]}
                >
                  <Ionicons name="flash" size={18} color="#FFFFFF" />
                </View>
                <View className="flex-1 ml-2.5">
                  <Text style={styles.capTitle} numberOfLines={1}>
                    Need a Verified Pro Now?
                  </Text>
                  <Text style={styles.capSub} numberOfLines={1}>
                    Escrow-protected pros ready within minutes
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  playMotionSound("tap");
                  router.push("/booking/instant-dispatch" as any);
                }}
                style={styles.capActionPill}
              >
                <Ionicons name="flash" size={12} color="#FFFFFF" />
                <Text style={styles.capActionText}>DISPATCH</Text>
              </Pressable>
            </View>
          )}

          {/* Subtle Carousel Dots like Reference Image 1 */}
          <View className="flex-row items-center justify-center mt-2.5 gap-1.5">
            <View style={[styles.capDot, styles.capDotActive]} />
            <View style={styles.capDot} />
            <View style={styles.capDot} />
          </View>
        </LinearGradient>

        {/* Nested Glossy White Search + Category Chips Card */}
        <View style={styles.commandWhiteDeck}>
          <View style={styles.searchInputRow}>
            <Ionicons
              name="search-outline"
              size={19}
              color={colors.brand.slate}
            />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Ask anything or search plumber, AC..."
              placeholderTextColor="#89A3C4"
              className="flex-1 ml-2.5 text-[13.5px] text-[#071A38] h-full"
              style={{ fontFamily: "Poppins-Regular" }}
            />
            {searchQuery.length > 0 ? (
              <Pressable onPress={() => setSearchQuery("")} className="mr-2">
                <Ionicons name="close-circle" size={18} color="#89A3C4" />
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                playMotionSound("tap");
                setShowFilterModal(true);
              }}
              style={styles.filterIconBtn}
            >
              <Ionicons
                name="options-outline"
                size={18}
                color={colors.brand.royal}
              />
            </Pressable>
          </View>

          {/* Embedded Category Chips Inside Command Card (Image 1 Left) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.embeddedCatScroll}
          >
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                playMotionSound("tick");
                setSelectedServiceFilter("all");
              }}
              style={[
                styles.catChip,
                selectedServiceFilter === "all" && styles.catChipActive,
              ]}
            >
              <Ionicons
                name="grid"
                size={14}
                color={
                  selectedServiceFilter === "all"
                    ? "#FFFFFF"
                    : colors.brand.royal
                }
              />
              <Text
                style={[
                  styles.catChipText,
                  selectedServiceFilter === "all" && { color: "#FFFFFF" },
                ]}
              >
                All
              </Text>
            </Pressable>

            {(categories.length > 0
              ? categories.slice(0, 8)
              : CUSTOMER_ONBOARDING_SERVICES.slice(0, 6)
            ).map((svc) => {
              const active = selectedServiceFilter === svc.id;
              const label = svc.title.replace("\n", " ");
              return (
                <Pressable
                  key={svc.id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    playMotionSound("tick");
                    setSelectedServiceFilter(active ? "all" : svc.id);
                  }}
                  style={[styles.catChip, active && styles.catChipActive]}
                >
                  {svc.iconFamily === "MaterialCommunityIcons" ? (
                    <MaterialCommunityIcons
                      name={svc.iconName as any}
                      size={14}
                      color={active ? "#FFFFFF" : colors.brand.royal}
                    />
                  ) : (
                    <Ionicons
                      name={svc.iconName as any}
                      size={14}
                      color={active ? "#FFFFFF" : colors.brand.royal}
                    />
                  )}
                  <Text
                    style={[styles.catChipText, active && { color: "#FFFFFF" }]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Bottom Subtle Chevron Handle (Image 1 Left) */}
        <Pressable
          onPress={() => setShowFilterModal(true)}
          style={styles.commandChevronWrap}
        >
          <Ionicons name="chevron-down" size={16} color={colors.brand.muted} />
        </Pressable>
      </View>

      {/* ============================================================
          2B. MY POSTED JOBS & INCOMING QUOTES (Live Phase 3)
         ============================================================ */}
      {myOpenPostings.length > 0 ? (
        <View style={{ marginBottom: 18 }}>
          <View className="flex-row items-center justify-between mb-2.5">
            <View className="flex-row items-center">
              <Text style={styles.sectionTitle}>My Posted Jobs</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{myOpenPostings.length}</Text>
              </View>
            </View>
            <Pressable onPress={() => router.push("/post-job" as any)}>
              <Text style={styles.seeAllText}>+ New Post</Text>
            </Pressable>
          </View>
          {myOpenPostings.slice(0, 3).map((jp) => (
            <GlossyCard
              key={jp.id}
              variant="white"
              borderRadius={22}
              style={{ marginBottom: 10 }}
              contentStyle={{ padding: 14 }}
              onPress={() =>
                router.push(`/job/${encodeURIComponent(jp.id)}` as any)
              }
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-1 mr-3">
                  <Text style={styles.photoCardTitle} numberOfLines={1}>
                    {jp.title}
                  </Text>
                  <Text style={styles.filterSummaryText} numberOfLines={1}>
                    {jp.trade} • ₦{jp.budgetMin.toLocaleString()}–₦
                    {jp.budgetMax.toLocaleString()}
                  </Text>
                </View>
                <View
                  style={{
                    backgroundColor:
                      jp.quotesCount > 0
                        ? colors.brand.royal
                        : colors.brand.iceTint,
                    paddingHorizontal: 11,
                    paddingVertical: 6,
                    borderRadius: 999,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: "Poppins-SemiBold",
                      fontSize: 11,
                      color:
                        jp.quotesCount > 0 ? "#FFFFFF" : colors.brand.royal,
                    }}
                  >
                    {jp.status === "assigned"
                      ? "Assigned ✓"
                      : jp.quotesCount > 0
                        ? `${jp.quotesCount} Quote${jp.quotesCount === 1 ? "" : "s"} →`
                        : "Open • 0 Quotes"}
                  </Text>
                </View>
              </View>
            </GlossyCard>
          ))}
        </View>
      ) : null}

      {/* ============================================================
          3. SAVED & NEARBY ARTISANS — FULL-BLEED PHOTO CARDS (Image 1 Left)
         ============================================================ */}
      <View className="flex-row items-center justify-between mb-1">
        <View className="flex-row items-center">
          <Text style={styles.sectionTitle}>Saved & Nearby</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{displayedArtisans.length}</Text>
          </View>
        </View>

        <Pressable
          onPress={() => {
            playMotionSound("tap");
            router.push("/explore" as any);
          }}
          className="flex-row items-center"
        >
          <Text style={styles.seeAllText}>See all</Text>
          <Ionicons
            name="chevron-forward-circle-outline"
            size={15}
            color={colors.brand.royal}
            style={{ marginLeft: 3 }}
          />
        </Pressable>
      </View>

      <Pressable
        onPress={() => setShowFilterModal(true)}
        className="flex-row items-center mb-3"
      >
        <Text style={styles.filterSummaryText}>
          Up to ₦{(filters.maxBudget / 1000).toFixed(0)}k •{" "}
          {filters.minRating.toFixed(1)}★+ • Within {filters.maxDistanceKm}km
        </Text>
        <Ionicons
          name="chevron-down"
          size={13}
          color={colors.brand.slate}
          style={{ marginLeft: 4 }}
        />
      </Pressable>

      {displayedArtisans.length === 0 ? (
        <GlossyCard
          variant="white"
          borderRadius={24}
          style={{ marginBottom: 22 }}
          contentStyle={{ padding: 20, alignItems: "center" }}
        >
          <Ionicons
            name="search-outline"
            size={28}
            color={colors.brand.royal}
          />
          <Text
            style={{
              fontFamily: "Poppins-Bold",
              fontSize: 15,
              color: colors.brand.ink,
              marginTop: 8,
            }}
          >
            No matching artisans found
          </Text>
          <Text
            style={{
              fontFamily: "Poppins-Regular",
              fontSize: 12.5,
              color: colors.brand.slate,
              textAlign: "center",
              marginTop: 3,
              marginBottom: hasActiveFilter ? 12 : 0,
            }}
          >
            Try clearing your search or adjusting budget and rating filters.
          </Text>
          {hasActiveFilter ? (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setSelectedServiceFilter("all");
                setSearchQuery("");
                setFilters(DEFAULT_SMART_FILTERS);
              }}
              style={{
                backgroundColor: colors.brand.royal,
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderRadius: 999,
              }}
            >
              <Text
                style={{
                  fontFamily: "Poppins-SemiBold",
                  fontSize: 12,
                  color: "#FFFFFF",
                }}
              >
                Reset Filters
              </Text>
            </Pressable>
          ) : null}
        </GlossyCard>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.photoCarousel}
          style={{ marginBottom: 22 }}
        >
          {displayedArtisans.map((artisan) => {
          const saved = isArtisanSaved(artisan.id);
          return (
            <Pressable
              key={artisan.id}
              onPress={() => {
                triggerLightHaptic();
                playMotionSound("whoosh");
                router.push(`/artisan/${artisan.id}` as any);
              }}
              style={styles.photoCard}
            >
              <Image
                source={artisan.recentWork[0] || artisan.avatarSource}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />

              {/* Subtle Top Scrim + Rating Pill + Share/Heart Buttons */}
              <View style={styles.photoTopRow}>
                <View style={styles.ratingGlassPill}>
                  <Ionicons name="star" size={12} color={colors.brand.royal} />
                  <Text style={styles.ratingGlassText}>
                    {artisan.rating} ({artisan.reviews})
                  </Text>
                </View>

                <View className="flex-row gap-1.5">
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      playMotionSound("tap");
                      showIsland({
                        title: `Shared ${artisan.name}`,
                        subtitle: `${artisan.trade} • ${artisan.hourlyRate}`,
                        tone: "info",
                      });
                    }}
                    style={styles.photoIconCircle}
                  >
                    <Ionicons name="share-social-outline" size={14} color="#FFFFFF" />
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      const added = toggleSavedArtisan(artisan.id);
                      showIsland({
                        title: added ? "Artisan Saved" : "Removed from Saved",
                        subtitle: artisan.name,
                        avatar: artisan.avatarSource,
                        tone: added ? "success" : "info",
                      });
                    }}
                    style={styles.photoIconCircle}
                  >
                    <Ionicons
                      name={saved ? "heart" : "heart-outline"}
                      size={14}
                      color={saved ? "#7CBAFF" : "#FFFFFF"}
                    />
                  </Pressable>
                </View>
              </View>

              {/* Bottom Frosted Glossy Scrim Overlay (Matches Image 1 Left Cards) */}
              <LinearGradient
                colors={[
                  "rgba(7, 26, 56, 0)",
                  "rgba(7, 26, 56, 0.72)",
                  "rgba(7, 26, 56, 0.92)",
                ]}
                style={styles.photoBottomOverlay}
              >
                <Text style={styles.photoCardTitle} numberOfLines={1}>
                  {artisan.name}
                </Text>
                <View className="flex-row items-center mb-2.5">
                  <Ionicons name="location" size={11} color="#7CBAFF" />
                  <Text style={styles.photoCardSub} numberOfLines={1}>
                    {artisan.trade} • {artisan.distance}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between">
                  <View>
                    <Text style={styles.photoPriceLabel}>Starting</Text>
                    <Text style={styles.photoPriceValue}>
                      {artisan.hourlyRate}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      playMotionSound("tap");
                      startBooking(artisan, { address: locationTitle });
                      router.push("/booking" as any);
                    }}
                    style={styles.photoBookPill}
                  >
                    <LinearGradient
                      colors={[...gradients.glossyBlue]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                    <Text style={styles.photoBookText}>Book Now</Text>
                  </Pressable>
                </View>
              </LinearGradient>
            </Pressable>
          );
          })}
        </ScrollView>
      )}

      {/* ============================================================
          4. RECOMMENDED SERVICES — GLOSSY AZURE GRADIENT CAROUSEL (Image 2 Left)
         ============================================================ */}
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-row items-center">
          <Text style={styles.sectionTitle}>Recommended</Text>
          <Ionicons
            name="flash"
            size={16}
            color={colors.brand.royal}
            style={{ marginLeft: 5 }}
          />
        </View>

        <Pressable
          onPress={() => {
            playMotionSound("tap");
            setShowPromoModal(true);
          }}
        >
          <Text style={styles.seeAllText}>Offers »</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.photoCarousel}
        style={{ marginBottom: 22 }}
      >
        {INSTANT_SERVICE_PACKAGES.map((pkg, idx) => {
          const isPrimary = idx === 0;
          const saved = isJobSaved(pkg.id);

          return (
            <Pressable
              key={pkg.id}
              onPress={() => {
                triggerLightHaptic();
                playMotionSound("whoosh");
                router.push(`/job/${pkg.id}` as any);
              }}
              style={[
                styles.recCard,
                isPrimary ? styles.recCardBlue : styles.recCardWhite,
              ]}
            >
              <LinearGradient
                colors={
                  isPrimary
                    ? ["#40C4FF", "#1E88FF", "#1664F6"]
                    : ["#FFFFFF", "#F2F8FF"]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />

              {/* Top Brand Row + Bookmark Ribbon */}
              <View className="flex-row items-center justify-between mb-3">
                <View className="flex-row items-center flex-1 mr-2">
                  <View
                    style={[
                      styles.recLogoCircle,
                      !isPrimary && { backgroundColor: colors.brand.iceTint },
                    ]}
                  >
                    <Ionicons
                      name={pkg.icon}
                      size={18}
                      color={colors.brand.royal}
                    />
                  </View>
                  <View className="flex-1 ml-2.5">
                    <Text
                      style={[
                        styles.recBrand,
                        !isPrimary && { color: colors.brand.ink },
                      ]}
                      numberOfLines={1}
                    >
                      {pkg.brand}
                    </Text>
                    <View className="flex-row items-center">
                      <Text
                        style={[
                          styles.recLocation,
                          !isPrimary && { color: colors.brand.slate },
                        ]}
                        numberOfLines={1}
                      >
                        {pkg.location}
                      </Text>
                    </View>
                  </View>
                </View>

                <Pressable
                  onPress={() => toggleSavedJob(pkg.id)}
                  style={[
                    styles.ribbonBtn,
                    !isPrimary && { backgroundColor: colors.brand.iceTint },
                  ]}
                >
                  <Ionicons
                    name={saved ? "bookmark" : "bookmark-outline"}
                    size={16}
                    color={isPrimary ? "#FFFFFF" : colors.brand.royal}
                  />
                </Pressable>
              </View>

              <Text
                style={[
                  styles.recTitle,
                  !isPrimary && { color: colors.brand.ink },
                ]}
                numberOfLines={1}
              >
                {pkg.title}
              </Text>
              <Text
                style={[
                  styles.recPrice,
                  !isPrimary && { color: colors.brand.slate },
                ]}
              >
                {pkg.priceRange}
              </Text>

              {/* Footer: Overlapping Pro Avatars + Book ↗ Pill */}
              <View className="flex-row items-center justify-between mt-4">
                <View className="flex-row items-center">
                  {(artisans.length > 0 ? artisans : ARTISANS).slice(0, 3).map((a, aIdx) => (
                    <Image
                      key={a.id}
                      source={a.avatarSource}
                      style={[
                        styles.miniStackAvatar,
                        { marginLeft: aIdx === 0 ? 0 : -10 },
                      ]}
                    />
                  ))}
                  <View style={styles.miniStackCount}>
                    <Text style={styles.miniStackCountText}>{pkg.proCount}</Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.recApplyPill,
                    !isPrimary && { backgroundColor: colors.brand.royal },
                  ]}
                >
                  <Text style={styles.recApplyText}>Book ↗</Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* ============================================================
          5. LATEST SERVICE REQUESTS / VERIFIED DEALS (Image 2 Left)
         ============================================================ */}
      <View className="flex-row items-center justify-between mb-3">
        <Text style={styles.sectionTitle}>Latest Near You</Text>
        <Pressable
          onPress={() => {
            playMotionSound("tap");
            router.push("/notifications" as any);
          }}
        >
          <Text style={styles.seeAllText}>Activity »</Text>
        </Pressable>
      </View>

      <View className="mb-5">
        {ARTISAN_JOB_REQUESTS.slice(0, 2).map((req) => {
          const saved = isJobSaved(req.id);
          return (
            <GlossyCard
              key={req.id}
              variant="white"
              borderRadius={24}
              onPress={() => {
                playMotionSound("whoosh");
                router.push(`/job/${req.id}` as any);
              }}
              style={{ marginBottom: 11 }}
              contentStyle={{ padding: 15 }}
            >
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center flex-1 mr-2">
                  <Image
                    source={req.client.avatar}
                    style={styles.latestAvatar}
                    resizeMode="cover"
                  />
                  <View className="ml-2.5 flex-1">
                    <Text style={styles.latestBrand} numberOfLines={1}>
                      {req.serviceType}
                    </Text>
                    <View className="flex-row items-center">
                      <Text style={styles.latestLoc}>{req.distance}</Text>
                      <Ionicons
                        name="checkmark-circle"
                        size={12}
                        color={colors.semantic.success}
                        style={{ marginLeft: 5, marginRight: 2 }}
                      />
                      <Text style={styles.trustedLabel}>Verified</Text>
                    </View>
                  </View>
                </View>

                <Pressable
                  onPress={() => toggleSavedJob(req.id)}
                  hitSlop={8}
                >
                  <Ionicons
                    name={saved ? "bookmark" : "bookmark-outline"}
                    size={19}
                    color={saved ? colors.brand.royal : colors.brand.muted}
                  />
                </Pressable>
              </View>

              <Text style={styles.latestTitle}>{req.title}</Text>
              <Text style={styles.latestBudget}>{req.budget} • Fixed Estimate</Text>

              <View className="flex-row flex-wrap gap-2 mt-3">
                {["Same Day", "On-Site", "Safe Pay"].map((tag) => (
                  <View key={tag} style={styles.latestTag}>
                    <Text style={styles.latestTagText}>{tag}</Text>
                  </View>
                ))}
              </View>
            </GlossyCard>
          );
        })}
      </View>

      {/* ============================================================
          6. LIVE ARTISAN RADAR PREVIEW (Opens Full-Screen /explore)
         ============================================================ */}
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-row items-center">
          <Text style={styles.sectionTitle}>Live Artisan Radar</Text>
          <View className="ml-2 bg-[#EDF5FF] px-2 py-0.5 rounded-full border border-[#B8D8FF]">
            <Text
              className="text-[10px] text-[#1664F6]"
              style={{ fontFamily: "Poppins-SemiBold" }}
            >
              LIVE
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={() => router.push("/explore" as any)}>
          <Text style={styles.seeAllText}>Full Map »</Text>
        </TouchableOpacity>
      </View>

      <Pressable
        onPress={() => {
          playMotionSound("whoosh");
          router.push("/explore" as any);
        }}
        className="mb-4"
      >
        <InteractiveMapCanvas
          lat={coords.lat}
          lon={coords.lon}
          zoom={14}
          mapLayer="streets"
          pinSize="md"
          defaultDimensions={{ width: 340, height: 180 }}
          onPinMoved={onCoordsChange}
          containerStyle={styles.mapContainer}
          renderOverlays={() => (
            <View
              pointerEvents="none"
              style={styles.centerCountBadge}
              className="bg-white/95 px-4 py-1.5 rounded-full border border-[#D8E8FF] flex-row items-center"
            >
              <View className="w-2 h-2 rounded-full bg-[#1664F6] mr-1.5" />
              <Text
                className="text-[12px] text-[#071A38]"
                style={{ fontFamily: "Poppins-SemiBold" }}
              >
                {displayedArtisans.length} pros live • Tap to open radar
              </Text>
            </View>
          )}
        />
      </Pressable>

      {/* MODALS */}
      <GlossyTopDrawer
        visible={showNotifDrawer}
        onClose={() => setShowNotifDrawer(false)}
        items={drawerItems}
        onClearAll={clearAllNotifications}
        onDismissItem={dismissNotification}
        onPressItem={(id) => {
          const found = notifications.find((n) => n.id === id);
          if (found) {
            markNotificationRead(id);
            setShowNotifDrawer(false);
            setSelectedNotif(found);
          }
        }}
        onOpenSettings={() => {
          setShowNotifDrawer(false);
          setShowNotifPrefs(true);
        }}
      />

      <NotificationDetailModal
        visible={!!selectedNotif}
        notification={selectedNotif}
        onClose={() => setSelectedNotif(null)}
        onDismissNotification={dismissNotification}
        onOpenPreferences={() => setShowNotifPrefs(true)}
      />

      <NotificationPreferencesModal
        visible={showNotifPrefs}
        onClose={() => setShowNotifPrefs(false)}
      />

      <SmartFilterModal
        visible={showFilterModal}
        filters={filters}
        onClose={() => setShowFilterModal(false)}
        onApply={(next) => {
          setFilters(next);
          showIsland({
            title: "Filters Applied",
            subtitle: `Up to ₦${(next.maxBudget / 1000).toFixed(0)}k • ${next.minRating.toFixed(1)}★+`,
            tone: "info",
          });
        }}
      />

      <PromoOffersModal
        visible={showPromoModal}
        onClose={() => setShowPromoModal(false)}
      />

      <EmergencyUrgentModal
        visible={showUrgentModal}
        onClose={() => setShowUrgentModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  avatarRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  avatarImg: {
    width: "100%",
    height: "100%",
  },
  locationCenter: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 10,
  },
  locationEyebrow: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  locationValue: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
    marginLeft: 4,
    maxWidth: 190,
  },
  bellCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    ...shadows.card,
  },
  bellDot: {
    position: "absolute",
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brand.royal,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  utilityStrip: {
    gap: 8,
    paddingRight: 8,
  },
  utilityChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.94)",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 5,
  },
  utilityChipText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.ink,
  },
  utilityChipUrgent: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand.royal,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 4,
    ...shadows.blueGlow,
  },
  utilityChipUrgentText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: "#FFFFFF",
  },
  // Stacked Command Card (Image 1 Left)
  commandCardShell: {
    marginBottom: 18,
  },
  commandTopCap: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderCurve: "continuous",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
    ...shadows.blueGlow,
  },
  capMiniAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.8)",
  },
  capTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: "#FFFFFF",
  },
  capSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11,
    color: "rgba(225,240,255,0.85)",
  },
  capActionPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.22)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.38)",
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 4,
  },
  capActionText: {
    fontFamily: "Poppins-Bold",
    fontSize: 10.5,
    color: "#FFFFFF",
    letterSpacing: 0.5,
  },
  capDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  capDotActive: {
    width: 14,
    backgroundColor: "#FFFFFF",
  },
  commandWhiteDeck: {
    marginTop: -14,
    backgroundColor: "rgba(255, 255, 255, 0.98)",
    borderRadius: 26,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 13,
    ...shadows.raised,
  },
  searchInputRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 46,
    paddingHorizontal: 6,
    marginBottom: 10,
  },
  filterIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 14,
    borderCurve: "continuous",
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    justifyContent: "center",
  },
  embeddedCatScroll: {
    gap: 8,
    paddingHorizontal: 2,
  },
  catChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F9FF",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 13,
    paddingVertical: 8,
    gap: 6,
  },
  catChipActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
  },
  catChipText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.ink,
  },
  commandChevronWrap: {
    alignItems: "center",
    marginTop: 4,
  },
  // Section Headers
  sectionTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 17.5,
    color: colors.brand.ink,
  },
  countBadge: {
    marginLeft: 8,
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countBadgeText: {
    fontFamily: "Poppins-Bold",
    fontSize: 11,
    color: "#FFFFFF",
  },
  seeAllText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.royal,
  },
  filterSummaryText: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  // Photo Cards (Image 1 Left)
  photoCarousel: {
    gap: 13,
    paddingRight: 8,
  },
  photoCard: {
    width: 218,
    height: 258,
    borderRadius: 26,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    justifyContent: "space-between",
    ...shadows.raised,
  },
  photoTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 11,
  },
  ratingGlassPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    gap: 4,
  },
  ratingGlassText: {
    fontFamily: "Poppins-Bold",
    fontSize: 11,
    color: colors.brand.ink,
  },
  photoIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(7, 26, 56, 0.36)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  photoBottomOverlay: {
    paddingHorizontal: 13,
    paddingTop: 28,
    paddingBottom: 13,
  },
  photoCardTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: "#FFFFFF",
  },
  photoCardSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: "rgba(225, 240, 255, 0.88)",
    marginLeft: 4,
  },
  photoPriceLabel: {
    fontFamily: "Poppins-Regular",
    fontSize: 10,
    color: "rgba(215, 232, 255, 0.82)",
  },
  photoPriceValue: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: "#FFFFFF",
  },
  photoBookPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.38)",
  },
  photoBookText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: "#FFFFFF",
  },
  // Recommended Glossy Cards (Image 2 Left)
  recCard: {
    width: 248,
    borderRadius: 26,
    borderCurve: "continuous",
    padding: 16,
    overflow: "hidden",
    borderWidth: 1.5,
  },
  recCardBlue: {
    borderColor: "rgba(255,255,255,0.4)",
    ...shadows.blueGlow,
  },
  recCardWhite: {
    borderColor: colors.brand.iceBorder,
    ...shadows.card,
  },
  recLogoCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  recBrand: {
    fontFamily: "Poppins-Bold",
    fontSize: 13.5,
    color: "#FFFFFF",
  },
  recLocation: {
    fontFamily: "Poppins-Regular",
    fontSize: 11,
    color: "rgba(235, 246, 255, 0.88)",
  },
  ribbonBtn: {
    width: 32,
    height: 32,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  recTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 16.5,
    color: "#FFFFFF",
  },
  recPrice: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: "rgba(235, 246, 255, 0.9)",
    marginTop: 2,
  },
  miniStackAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  miniStackCount: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    marginLeft: -8,
    alignItems: "center",
    justifyContent: "center",
  },
  miniStackCountText: {
    fontFamily: "Poppins-Bold",
    fontSize: 9.5,
    color: colors.brand.royal,
  },
  recApplyPill: {
    backgroundColor: "rgba(255,255,255,0.26)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.45)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  recApplyText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: "#FFFFFF",
  },
  // Latest Cards (Image 2 Left)
  latestAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
  },
  latestBrand: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.ink,
  },
  latestLoc: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  trustedLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: colors.semantic.success,
  },
  latestTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 15.5,
    color: colors.brand.ink,
    marginTop: 2,
  },
  latestBudget: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.royal,
    marginTop: 1,
  },
  latestTag: {
    backgroundColor: colors.brand.iceTint,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  latestTagText: {
    fontFamily: "Poppins-Medium",
    fontSize: 11,
    color: colors.brand.slate,
  },
  mapContainer: {
    width: "100%",
    height: 180,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    backgroundColor: "#E8F4FC",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    ...shadows.card,
  },
  centerCountBadge: {
    position: "absolute",
    bottom: 14,
    alignSelf: "center",
    zIndex: 15,
    ...shadows.card,
  },
});
