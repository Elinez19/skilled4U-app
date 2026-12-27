import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, shadows } from "../../../constants/theme";
import { triggerSelectionHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossySelectDropdown } from "../../motion/GlossyDropdownAction";
import { SpringBottomSheet } from "../../motion/SpringBottomSheet";

export interface SmartFilterState {
  maxBudget: number;
  maxDistanceKm: number;
  minRating: number;
  availableNowOnly: boolean;
  verifiedOnly: boolean;
  sortBy?: string;
}

export const DEFAULT_SMART_FILTERS: SmartFilterState = {
  maxBudget: 25000,
  maxDistanceKm: 10,
  minRating: 4.5,
  availableNowOnly: true,
  verifiedOnly: true,
  sortBy: "nearest",
};

interface SmartFilterModalProps {
  visible: boolean;
  filters: SmartFilterState;
  onClose: () => void;
  onApply: (next: SmartFilterState) => void;
}

const BUDGET_STOPS = [10000, 15000, 20000, 25000, 40000];
const DISTANCE_STOPS = [2, 5, 10, 15];
const RATING_STOPS = [4.0, 4.5, 4.8];

export function SmartFilterModal({
  visible,
  filters,
  onClose,
  onApply,
}: SmartFilterModalProps) {
  const [draft, setDraft] = useState<SmartFilterState>(filters);

  const select = <K extends keyof SmartFilterState>(
    key: K,
    value: SmartFilterState[K]
  ) => {
    triggerSelectionHaptic();
    playMotionSound("tick");
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <SpringBottomSheet
      visible={visible}
      onClose={onClose}
      title="Filter & Sort"
      subtitle="Refine artisans & jobs near you"
      scrollable
      maxHeight="82%"
    >
      {/* Sort By Dropdown */}
      <GlossySelectDropdown
        label="Sort Results By"
        selectedId={draft.sortBy || "nearest"}
        onSelect={(val) => select("sortBy", val)}
        options={[
          { id: "nearest", label: "Nearest First", subtitle: "Closest verified pros", icon: "location-outline" },
          { id: "rating", label: "Highest Rated", subtitle: "4.9★ top-reviewed pros", icon: "star-outline" },
          { id: "price", label: "Lowest Estimate", subtitle: "Best value rates", icon: "pricetag-outline" },
          { id: "reviews", label: "Most Completed Jobs", subtitle: "Experienced specialists", icon: "ribbon-outline" },
        ]}
      />

      {/* Max Budget */}
      <Text style={styles.sectionLabel}>Maximum Price</Text>
      <View style={styles.chipRow}>
        {BUDGET_STOPS.map((val) => {
          const active = draft.maxBudget === val;
          return (
            <Pressable
              key={val}
              onPress={() => select("maxBudget", val)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                ₦{(val / 1000).toFixed(0)}k
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Distance */}
      <Text style={styles.sectionLabel}>Distance Radius</Text>
      <View style={styles.chipRow}>
        {DISTANCE_STOPS.map((km) => {
          const active = draft.maxDistanceKm === km;
          return (
            <Pressable
              key={km}
              onPress={() => select("maxDistanceKm", km)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                Within {km} km
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Minimum Rating */}
      <Text style={styles.sectionLabel}>Minimum Rating</Text>
      <View style={styles.chipRow}>
        {RATING_STOPS.map((r) => {
          const active = draft.minRating === r;
          return (
            <Pressable
              key={r}
              onPress={() => select("minRating", r)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Ionicons
                name="star"
                size={13}
                color={active ? "#FFFFFF" : colors.brand.royal}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {r.toFixed(1)}+
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Quick Toggles */}
      <Text style={styles.sectionLabel}>Trust & Availability</Text>
      <View style={styles.toggleStack}>
        <Pressable
          onPress={() => select("availableNowOnly", !draft.availableNowOnly)}
          style={styles.toggleRow}
        >
          <View className="flex-row items-center flex-1">
            <View style={styles.toggleIcon}>
              <Ionicons name="flash" size={16} color={colors.brand.royal} />
            </View>
            <View>
              <Text style={styles.toggleTitle}>Available Now</Text>
              <Text style={styles.toggleSub}>Ready for immediate dispatch</Text>
            </View>
          </View>
          <View
            style={[
              styles.switchTrack,
              draft.availableNowOnly && styles.switchTrackOn,
            ]}
          >
            <View
              style={[
                styles.switchThumb,
                draft.availableNowOnly && styles.switchThumbOn,
              ]}
            />
          </View>
        </Pressable>

        <Pressable
          onPress={() => select("verifiedOnly", !draft.verifiedOnly)}
          style={styles.toggleRow}
        >
          <View className="flex-row items-center flex-1">
            <View style={styles.toggleIcon}>
              <Ionicons
                name="shield-checkmark"
                size={16}
                color={colors.brand.royal}
              />
            </View>
            <View>
              <Text style={styles.toggleTitle}>Background Checked Only</Text>
              <Text style={styles.toggleSub}>ID & trade certified pros</Text>
            </View>
          </View>
          <View
            style={[
              styles.switchTrack,
              draft.verifiedOnly && styles.switchTrackOn,
            ]}
          >
            <View
              style={[
                styles.switchThumb,
                draft.verifiedOnly && styles.switchThumbOn,
              ]}
            />
          </View>
        </Pressable>
      </View>

      {/* Footer CTAs */}
      <View className="flex-row gap-3 mt-5">
        <View style={{ flex: 0.42 }}>
          <GlossyButton
            title="Reset"
            variant="whiteBlue"
            size="md"
            onPress={() => {
              setDraft(DEFAULT_SMART_FILTERS);
              onApply(DEFAULT_SMART_FILTERS);
              onClose();
            }}
          />
        </View>
        <View style={{ flex: 0.58 }}>
          <GlossyButton
            title="Apply Filters"
            variant="blue"
            size="md"
            onPress={() => {
              onApply(draft);
              onClose();
            }}
          />
        </View>
      </View>
    </SpringBottomSheet>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
    marginBottom: 10,
    marginTop: 6,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
  },
  chipActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
    ...shadows.blueGlow,
  },
  chipText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.ink,
  },
  chipTextActive: {
    color: "#FFFFFF",
  },
  toggleStack: {
    gap: 10,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F6FAFF",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 13,
  },
  toggleIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
  },
  toggleTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
  },
  toggleSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  switchTrack: {
    width: 46,
    height: 26,
    borderRadius: 999,
    backgroundColor: colors.brand.iceBorderStrong,
    padding: 3,
    justifyContent: "center",
  },
  switchTrackOn: {
    backgroundColor: colors.brand.royal,
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
  },
  switchThumbOn: {
    alignSelf: "flex-end",
  },
});
