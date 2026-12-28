import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, shadows } from "../../../constants/theme";
import { triggerSelectionHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossySelectDropdown } from "../../motion/GlossyDropdownAction";
import { GlossyCheckbox } from "../../motion/GlossyFormControls";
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

  useEffect(() => {
    if (visible) {
      setDraft(filters);
    }
  }, [filters, visible]);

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
      subtitle="Refine verified artisans & jobs near you"
      maxHeight="86%"
      footer={
        <View style={styles.footerRow}>
          <View style={{ flex: 0.4, minWidth: 0 }}>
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
          <View style={{ flex: 0.6, minWidth: 0 }}>
            <GlossyButton
              title="Apply Filters"
              variant="blue"
              size="md"
              rightIcon="checkmark"
              onPress={() => {
                onApply(draft);
                onClose();
              }}
            />
          </View>
        </View>
      }
    >
      {/* Sort By Dropdown */}
      <GlossySelectDropdown
        label="Sort Results By"
        selectedId={draft.sortBy || "nearest"}
        onSelect={(val) => select("sortBy", val)}
        options={[
          {
            id: "nearest",
            label: "Nearest First",
            subtitle: "Closest verified pros",
            icon: "location-outline",
          },
          {
            id: "rating",
            label: "Highest Rated",
            subtitle: "4.9★ top-reviewed pros",
            icon: "star-outline",
          },
          {
            id: "price",
            label: "Lowest Estimate",
            subtitle: "Best value rates",
            icon: "pricetag-outline",
          },
          {
            id: "reviews",
            label: "Most Completed Jobs",
            subtitle: "Experienced specialists",
            icon: "ribbon-outline",
          },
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

      {/* Trust & Availability Checkboxes */}
      <Text style={styles.sectionLabel}>Trust & Availability</Text>
      <View style={styles.checkStack}>
        <GlossyCheckbox
          label="Available Now"
          subtitle="Ready for immediate dispatch"
          checked={draft.availableNowOnly}
          onToggle={(v) => select("availableNowOnly", v)}
        />
        <GlossyCheckbox
          label="Background Checked Only"
          subtitle="NIN & trade certified professionals"
          checked={draft.verifiedOnly}
          onToggle={(v) => select("verifiedOnly", v)}
        />
      </View>
    </SpringBottomSheet>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
    marginBottom: 10,
    marginTop: 4,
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
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    ...shadows.card,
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
  checkStack: {
    gap: 10,
  },
  footerRow: {
    flexDirection: "row",
    gap: 10,
  },
});
