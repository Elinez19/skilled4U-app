import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { colors, gradients, shadows } from "../../../constants/theme";
import {
  triggerLightHaptic,
  triggerSelectionHaptic,
} from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossyInput } from "../../motion/GlossyFormControls";
import { RollingNumber } from "../../motion/RollingNumber";
import { SpringBottomSheet } from "../../motion/SpringBottomSheet";

interface QuickServicePreset {
  id: string;
  title: string;
  etaHint: string;
  icon: keyof typeof Ionicons.glyphMap;
  defaultBudget: number;
  step: number;
}

const PRESETS: QuickServicePreset[] = [
  {
    id: "plumbing",
    title: "Plumbing Repair",
    etaHint: "Pros arrive in ~15 mins",
    icon: "water",
    defaultBudget: 15000,
    step: 2500,
  },
  {
    id: "electrical",
    title: "Electrical Fix",
    etaHint: "Certified electricians nearby",
    icon: "flash",
    defaultBudget: 12000,
    step: 2000,
  },
  {
    id: "ac-service",
    title: "AC Servicing",
    etaHint: "Full gas & filter check",
    icon: "snow",
    defaultBudget: 18000,
    step: 3000,
  },
];

interface QuickRequestStepperModalProps {
  visible: boolean;
  onClose: () => void;
  onCreateRequest: (payload: { service: string; budget: number }) => void;
  title?: string;
  ctaLabel?: string;
}

export function QuickRequestStepperModal({
  visible,
  onClose,
  onCreateRequest,
  title = "New Quick Request",
  ctaLabel = "Post Request",
}: QuickRequestStepperModalProps) {
  const [selectedId, setSelectedId] = useState<string>(PRESETS[0].id);
  const [notes, setNotes] = useState("");
  const [budgets, setBudgets] = useState<Record<string, number>>({
    plumbing: 15000,
    electrical: 12000,
    "ac-service": 18000,
  });

  const activePreset = PRESETS.find((p) => p.id === selectedId) ?? PRESETS[0];
  const activeBudget = budgets[selectedId] ?? activePreset.defaultBudget;

  const adjustBudget = (delta: number) => {
    triggerSelectionHaptic();
    playMotionSound("tick");
    setBudgets((prev) => ({
      ...prev,
      [selectedId]: Math.max(
        5000,
        (prev[selectedId] ?? activePreset.defaultBudget) + delta
      ),
    }));
  };

  return (
    <SpringBottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      subtitle="Pick a trade and dial in your estimated budget"
      maxHeight="84%"
      footer={
        <GlossyButton
          title={ctaLabel}
          rightBadge={`₦${activeBudget.toLocaleString()}`}
          variant="blue"
          rightIcon="arrow-forward"
          onPress={() => {
            onCreateRequest({
              service: activePreset.title,
              budget: activeBudget,
            });
            setNotes("");
            onClose();
          }}
        />
      }
    >
      <View style={styles.list}>
        {PRESETS.map((preset) => {
          const isExpanded = preset.id === selectedId;
          const budget = budgets[preset.id] ?? preset.defaultBudget;

          return (
            <Animated.View
              key={preset.id}
              layout={LinearTransition.springify().damping(18)}
              style={[
                styles.optionCard,
                isExpanded ? styles.optionExpanded : styles.optionCollapsed,
              ]}
            >
              {isExpanded ? (
                <LinearGradient
                  colors={["#EDF5FF", "#F6FAFF", "#FFFFFF"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
              ) : null}

              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  playMotionSound("tap");
                  setSelectedId(preset.id);
                }}
                style={styles.cardHeader}
              >
                <View style={styles.cardHeaderLeft}>
                  <LinearGradient
                    colors={
                      isExpanded
                        ? [...gradients.glossyBlue]
                        : ["#EDF5FF", "#E4F0FF"]
                    }
                    style={styles.iconBadge}
                  >
                    <Ionicons
                      name={preset.icon}
                      size={20}
                      color={isExpanded ? "#FFFFFF" : colors.brand.royal}
                    />
                  </LinearGradient>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionTitle}>{preset.title}</Text>
                    {isExpanded ? (
                      <Text style={styles.optionHint}>{preset.etaHint}</Text>
                    ) : null}
                  </View>
                </View>

                <View
                  style={[
                    styles.radioOuter,
                    isExpanded && styles.radioOuterActive,
                  ]}
                >
                  {isExpanded ? <View style={styles.radioInner} /> : null}
                </View>
              </Pressable>

              {isExpanded ? (
                <View style={styles.stepperRow}>
                  <RollingNumber
                    value={`₦${budget.toLocaleString()}`}
                    fontSize={28}
                    color={colors.brand.ink}
                  />

                  <View style={styles.stepperBtns}>
                    <Pressable
                      onPress={() => adjustBudget(-preset.step)}
                      style={styles.stepCircle}
                    >
                      <Ionicons name="remove" size={18} color={colors.brand.ink} />
                    </Pressable>
                    <Pressable
                      onPress={() => adjustBudget(preset.step)}
                      style={styles.stepCircle}
                    >
                      <Ionicons name="add" size={18} color={colors.brand.ink} />
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </Animated.View>
          );
        })}
      </View>

      <GlossyInput
        label="Quick Issue Summary"
        optionalTag="(Optional)"
        value={notes}
        onChangeText={setNotes}
        placeholder="Briefly describe what needs fixing..."
        containerStyle={{ marginTop: 14, marginBottom: 4 }}
      />
    </SpringBottomSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 10,
  },
  optionCard: {
    borderRadius: 24,
    borderCurve: "continuous",
    overflow: "hidden",
    borderWidth: 1,
  },
  optionExpanded: {
    borderColor: colors.brand.royal,
    padding: 16,
    ...shadows.card,
  },
  optionCollapsed: {
    backgroundColor: "#FFFFFF",
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  iconBadge: {
    width: 42,
    height: 42,
    borderRadius: 15,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  optionTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
  },
  optionHint: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.brand.glassStrokeStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOuterActive: {
    borderColor: colors.brand.royal,
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.brand.royal,
  },
  stepperRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(22, 100, 246, 0.10)",
  },
  stepperBtns: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  stepCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
});
