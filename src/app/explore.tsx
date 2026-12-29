import { InteractiveMapCanvas } from "@/components/location/InteractiveMapCanvas";
import { DEFAULT_SMART_FILTERS, SmartFilterModal, SmartFilterState } from "@/components/modals";
import { GlossyBackdrop, GlossyButton } from "@/components/motion";
import { colors, shadows } from "@/constants/theme";
import { useMarketplace } from "@/context/MarketplaceContext";
import { ARTISANS } from "@/data/artisans";
import { useSavedItems } from "@/hooks/useSavedItems";
import { triggerLightHaptic, triggerSelectionHaptic } from "@/motion/haptics";
import { playMotionSound } from "@/motion/sounds";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TRADE_FILTERS = [
  { id: "all", label: "All Pros" },
  { id: "plumbing", label: "Plumbing" },
  { id: "electrical", label: "Electrical" },
  { id: "carpentry", label: "Carpentry" },
  { id: "home_repair", label: "AC Repair" },
  { id: "cleaning", label: "Cleaning" },
];

const PIN_POSITIONS = [
  { top: "28%", left: "24%" },
  { top: "36%", left: "64%" },
  { top: "48%", left: "44%" },
  { top: "44%", left: "20%" },
  { top: "26%", left: "58%" },
] as const;

// Full-Screen Uber-Style Live Artisan Radar & Map Discovery Screen
export default function ExploreRadarScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();
  const { categories, artisans, coords: userCoords } = useMarketplace();
  const { isArtisanSaved, toggleSavedArtisan } = useSavedItems();

  const [coords, setCoords] = useState(userCoords);
  const [selectedTrade, setSelectedTrade] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [filters, setFilters] = useState<SmartFilterState>(DEFAULT_SMART_FILTERS);
  const [showFilterModal, setShowFilterModal] = useState(false);

  const tradeFilterOptions = useMemo(() => {
    if (categories.length > 0) {
      return [
        { id: "all", label: "All Pros" },
        ...categories.map((cat) => ({
          id: cat.id,
          label: cat.title.replace(" Services", ""),
        })),
      ];
    }
    return TRADE_FILTERS;
  }, [categories]);

  const visibleArtisans = useMemo(() => {
    const pool = artisans.length > 0 ? artisans : ARTISANS;
    const activeCat = categories.find((c) => c.id === selectedTrade);
    const activeKeyword = (
      activeCat?.title.split(/[\s/]+/)[0] || selectedTrade
    ).toLowerCase();

    const res = pool.filter((a) => {
      const numericRate =
        parseInt(a.hourlyRate.replace(/[^0-9]/g, ""), 10) || 15000;
      const matchesTrade =
        selectedTrade === "all" ||
        a.categoryId === selectedTrade ||
        a.serviceKey === selectedTrade ||
        a.serviceKey.includes(activeKeyword) ||
        a.trade.toLowerCase().includes(activeKeyword);
      const matchesSearch =
        !searchQuery.trim() ||
        a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.trade.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesBudget = numericRate <= filters.maxBudget;
      const matchesRating = a.rating >= filters.minRating;
      return matchesTrade && matchesSearch && matchesBudget && matchesRating;
    });
    return res;
  }, [artisans, categories, filters.maxBudget, filters.minRating, searchQuery, selectedTrade]);

  return (
    <View style={styles.root}>
      <GlossyBackdrop variant="app" />

      {/* Full-Screen Live Map Canvas */}
      <InteractiveMapCanvas
        lat={coords.lat}
        lon={coords.lon}
        zoom={14}
        mapLayer="streets"
        pinSize="md"
        defaultDimensions={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT }}
        onPinMoved={(lat, lon) => setCoords({ lat, lon })}
        containerStyle={StyleSheet.absoluteFill}
        renderOverlays={() => (
          <>
            {visibleArtisans.map((artisan, idx) => {
              const pos = PIN_POSITIONS[idx % PIN_POSITIONS.length];
              const isSelected = idx === selectedIdx;
              return (
                <Pressable
                  key={artisan.id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    playMotionSound("pop");
                    setSelectedIdx(idx);
                  }}
                  style={[
                    styles.mapPinWrap,
                    { top: pos.top, left: pos.left },
                  ]}
                >
                  <View
                    style={[
                      styles.pricePinPill,
                      isSelected && styles.pricePinPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.pricePinText,
                        isSelected && { color: "#FFFFFF" },
                      ]}
                    >
                      {artisan.hourlyRate}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.pinPointer,
                      isSelected && { backgroundColor: colors.brand.royal },
                    ]}
                  />
                </Pressable>
              );
            })}
          </>
        )}
      />

      {/* Top Floating Glossy Search + Trade Filter Chips */}
      <View style={[styles.topOverlay, { top: Math.max(insets.top + 8, 42) }]}>
        <View style={styles.searchBarRow}>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              playMotionSound("tap");
              router.back();
            }}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
          </Pressable>

          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search artisans on radar..."
            placeholderTextColor="#89A3C4"
            className="flex-1 mx-2 text-[13.5px] text-[#071A38] h-full"
            style={{ fontFamily: "Poppins-Regular" }}
          />

          <Pressable
            onPress={() => {
              playMotionSound("tap");
              setShowFilterModal(true);
            }}
            style={styles.filterCircle}
          >
            <Ionicons
              name="options-outline"
              size={18}
              color={colors.brand.royal}
            />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tradeRow}
        >
          {tradeFilterOptions.map((t) => {
            const active = selectedTrade === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => {
                  triggerSelectionHaptic();
                  playMotionSound("tick");
                  setSelectedTrade(t.id);
                  setSelectedIdx(0);
                }}
                style={[styles.tradePill, active && styles.tradePillActive]}
              >
                <Text
                  style={[styles.tradePillText, active && { color: "#FFFFFF" }]}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Bottom Swipeable Artisan Discovery Cards */}
      <View
        style={[
          styles.bottomCarouselWrap,
          { bottom: Math.max(insets.bottom + 12, 24) },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carouselPad}
        >
          {visibleArtisans.length === 0 ? (
            <View style={styles.radarCard}>
              <Text style={styles.cardName}>No matching artisans nearby</Text>
              <Text style={[styles.cardMeta, { marginTop: 4, marginBottom: 12 }]}>
                Try adjusting your search query or filter budget/rating.
              </Text>
              <GlossyButton
                title="Reset Filters"
                variant="blue"
                size="sm"
                onPress={() => {
                  setSelectedTrade("all");
                  setSearchQuery("");
                  setFilters(DEFAULT_SMART_FILTERS);
                  setSelectedIdx(0);
                }}
              />
            </View>
          ) : (
            visibleArtisans.map((artisan, idx) => {
            const isSelected = idx === selectedIdx;
            const saved = isArtisanSaved(artisan.id);
            return (
              <Pressable
                key={artisan.id}
                onPress={() => {
                  playMotionSound("whoosh");
                  router.push(`/artisan/${artisan.id}` as any);
                }}
                style={[
                  styles.radarCard,
                  isSelected && styles.radarCardSelected,
                ]}
              >
                <View className="flex-row items-center mb-3">
                  <Image
                    source={artisan.avatarSource}
                    style={styles.cardAvatar}
                    resizeMode="cover"
                  />
                  <View className="flex-1 ml-3 mr-2">
                    <Text style={styles.cardName} numberOfLines={1}>
                      {artisan.name}
                    </Text>
                    <Text style={styles.cardMeta}>
                      {artisan.trade} • {artisan.distance}
                    </Text>
                    <View className="flex-row items-center mt-0.5">
                      <Ionicons name="star" size={12} color={colors.brand.royal} />
                      <Text style={styles.cardRating}>
                        {" "}
                        {artisan.rating} ({artisan.reviews})
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => toggleSavedArtisan(artisan.id)}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={saved ? "heart" : "heart-outline"}
                      size={20}
                      color={saved ? colors.brand.royal : colors.brand.muted}
                    />
                  </Pressable>
                </View>

                <View className="flex-row items-center justify-between gap-2.5">
                  <View>
                    <Text style={styles.cardPriceLabel}>From</Text>
                    <Text style={styles.cardPriceVal}>{artisan.hourlyRate}</Text>
                  </View>

                  <View style={{ flex: 1, minWidth: 0 }}>
                    <GlossyButton
                      title="View & Book"
                      variant="blue"
                      size="sm"
                      rightIcon="chevron-forward"
                      onPress={() => router.push(`/artisan/${artisan.id}` as any)}
                    />
                  </View>
                </View>
              </Pressable>
            );
            })
          )}
        </ScrollView>
      </View>

      <SmartFilterModal
        visible={showFilterModal}
        filters={filters}
        onClose={() => setShowFilterModal(false)}
        onApply={setFilters}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#E4F0FF",
  },
  topOverlay: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 20,
    gap: 10,
  },
  searchBarRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.97)",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    height: 52,
    paddingHorizontal: 7,
    ...shadows.raised,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
  },
  filterCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
  },
  tradeRow: {
    gap: 8,
    paddingRight: 8,
  },
  tradePill: {
    backgroundColor: "rgba(255,255,255,0.95)",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 14,
    paddingVertical: 7,
    ...shadows.card,
  },
  tradePillActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
  },
  tradePillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.ink,
  },
  mapPinWrap: {
    position: "absolute",
    alignItems: "center",
    zIndex: 10,
  },
  pricePinPill: {
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.royal,
    paddingHorizontal: 11,
    paddingVertical: 5,
    ...shadows.card,
  },
  pricePinPillActive: {
    backgroundColor: colors.brand.royal,
    borderColor: "#FFFFFF",
    ...shadows.blueGlow,
  },
  pricePinText: {
    fontFamily: "Poppins-Bold",
    fontSize: 11.5,
    color: colors.brand.ink,
  },
  pinPointer: {
    width: 8,
    height: 8,
    backgroundColor: "#FFFFFF",
    transform: [{ rotate: "45deg" }],
    marginTop: -4,
  },
  bottomCarouselWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 20,
  },
  carouselPad: {
    paddingHorizontal: 16,
    gap: 12,
  },
  radarCard: {
    width: 284,
    backgroundColor: "rgba(255,255,255,0.97)",
    borderRadius: 28,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 16,
    ...shadows.raised,
  },
  radarCardSelected: {
    borderColor: colors.brand.royal,
  },
  cardAvatar: {
    width: 52,
    height: 52,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.brand.iceTint,
  },
  cardName: {
    fontFamily: "Poppins-Bold",
    fontSize: 15.5,
    color: colors.brand.ink,
  },
  cardMeta: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  cardRating: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.ink,
  },
  cardPriceLabel: {
    fontFamily: "Poppins-Regular",
    fontSize: 10.5,
    color: colors.brand.slate,
  },
  cardPriceVal: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: colors.brand.ink,
  },
});
