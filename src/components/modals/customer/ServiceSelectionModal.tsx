import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../../../constants/theme";
import { Category } from "../../../data/categories";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossyCheckbox, GlossyInput } from "../../motion/GlossyFormControls";
import { BaseBottomSheet } from "../common/BaseBottomSheet";

interface ServiceSelectionModalProps {
  visible: boolean;
  category: Category | null;
  onClose: () => void;
  onProceed: (selectedSubServices: string[], notes: string) => void;
}

export function ServiceSelectionModal({
  visible,
  category,
  onClose,
  onProceed,
}: ServiceSelectionModalProps) {
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (visible) {
      setSelectedServices([]);
      setNotes("");
    }
  }, [visible, category]);

  if (!category) return null;

  const toggleService = (subService: string) => {
    setSelectedServices((prev) =>
      prev.includes(subService)
        ? prev.filter((s) => s !== subService)
        : [...prev, subService]
    );
  };

  const handleProceed = () => {
    onProceed(selectedServices, notes);
    onClose();
  };

  const subServices = category.subServices || [];

  return (
    <BaseBottomSheet
      visible={visible}
      onClose={onClose}
      title="What Service Do You Need?"
      subtitle="Select one or more tasks to match the best artisan"
      maxHeight="86%"
      footer={
        <GlossyButton
          title={
            selectedServices.length > 0
              ? `Find Artisans (${selectedServices.length} selected)`
              : "Find Nearby Artisans"
          }
          variant="blue"
          size="md"
          rightIcon="arrow-forward"
          onPress={handleProceed}
        />
      }
    >
      {/* Category Banner Badge */}
      <View style={styles.categoryBanner}>
        <View style={styles.catLeft}>
          <View style={styles.catIconBox}>
            <Ionicons name="construct" size={16} color="#FFFFFF" />
          </View>
          <Text style={styles.catTitle} numberOfLines={1}>
            {category.title}
          </Text>
        </View>
        <View style={styles.countPill}>
          <Text style={styles.countText}>{subServices.length} tasks</Text>
        </View>
      </View>

      {/* Sub-Services Checkboxes */}
      <Text style={styles.sectionLabel}>Select Tasks</Text>
      <View style={styles.checkList}>
        {subServices.map((sub, idx) => (
          <GlossyCheckbox
            key={`${sub}-${idx}`}
            label={sub}
            checked={selectedServices.includes(sub)}
            onToggle={() => toggleService(sub)}
          />
        ))}
      </View>

      {/* Optional Note */}
      <GlossyInput
        label="Additional Description"
        optionalTag="(Optional)"
        value={notes}
        onChangeText={setNotes}
        placeholder="E.g., The leak is under the kitchen sink, water is dripping quickly..."
        multiline
        numberOfLines={3}
        containerStyle={{ marginTop: 14, marginBottom: 4 }}
      />
    </BaseBottomSheet>
  );
}

const styles = StyleSheet.create({
  categoryBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 20,
    borderCurve: "continuous",
    marginBottom: 16,
  },
  catLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 10,
  },
  catIconBox: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: colors.brand.royal,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  catTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 14,
    color: colors.brand.ink,
    flex: 1,
  },
  countPill: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
  },
  countText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: colors.brand.royal,
  },
  sectionLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
    marginBottom: 10,
  },
  checkList: {
    gap: 8,
  },
});
