import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { colors, gradients, shadows } from "../../constants/theme";
import { triggerLightHaptic, triggerSelectionHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";

export interface DropdownOption {
  id: string;
  label: string;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
}

interface GlossySplitDropdownProps {
  primaryLabel: string;
  primaryIcon?: keyof typeof Ionicons.glyphMap;
  onPrimaryPress: () => void;
  options: DropdownOption[];
  variant?: "blue" | "whiteBlue";
  alignMenu?: "left" | "right";
  menuDirection?: "down" | "up";
  style?: StyleProp<ViewStyle>;
}

// Reference-image split pill action button (`[ Directions | ⌄ ]`) with animated glossy blue-white dropdown menu.
export function GlossySplitDropdown({
  primaryLabel,
  primaryIcon = "navigate",
  onPrimaryPress,
  options,
  variant = "blue",
  alignMenu = "right",
  menuDirection = "down",
  style,
}: GlossySplitDropdownProps) {
  const [open, setOpen] = useState(false);
  const isBlue = variant === "blue";

  return (
    <View style={[styles.splitAnchor, style]}>
      <View
        style={[
          styles.splitPill,
          isBlue ? styles.splitPillBlue : styles.splitPillWhite,
        ]}
      >
        <LinearGradient
          colors={
            isBlue
              ? [...gradients.glossyBlue]
              : ["#FFFFFF", "#EDF5FF", "#DCEBFF"]
          }
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        <Pressable
          onPress={() => {
            setOpen(false);
            triggerLightHaptic();
            playMotionSound("tap");
            onPrimaryPress();
          }}
          style={styles.splitPrimary}
        >
          {primaryIcon ? (
            <Ionicons
              name={primaryIcon}
              size={15}
              color={isBlue ? "#FFFFFF" : colors.brand.royal}
              style={{ marginRight: 6, flexShrink: 0 }}
            />
          ) : null}
          <Text
            style={[
              styles.splitPrimaryText,
              { color: isBlue ? "#FFFFFF" : colors.brand.royal },
            ]}
            numberOfLines={1}
            ellipsizeMode="tail"
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            maxFontSizeMultiplier={1.15}
          >
            {primaryLabel}
          </Text>
        </Pressable>

        <View
          style={[
            styles.splitDivider,
            {
              backgroundColor: isBlue
                ? "rgba(255,255,255,0.34)"
                : colors.brand.iceBorderStrong,
            },
          ]}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`More options for ${primaryLabel}`}
          onPress={() => {
            triggerSelectionHaptic();
            playMotionSound("tick");
            setOpen((prev) => !prev);
          }}
          style={styles.splitChevronBtn}
        >
          <Ionicons
            name={open ? "chevron-up" : "chevron-down"}
            size={15}
            color={isBlue ? "#FFFFFF" : colors.brand.royal}
          />
        </Pressable>
      </View>

      {open ? (
        <Animated.View
          entering={FadeInUp.duration(160)}
          exiting={FadeOutUp.duration(120)}
          style={[
            styles.popoverMenu,
            alignMenu === "right" ? { right: 0 } : { left: 0 },
            menuDirection === "up"
              ? { bottom: 48 }
              : { top: 48 },
          ]}
        >
          {options.map((opt, idx) => (
            <Pressable
              key={opt.id}
              onPress={() => {
                setOpen(false);
                triggerLightHaptic();
                playMotionSound("tap");
                opt.onPress?.();
              }}
              style={[
                styles.popoverRow,
                idx < options.length - 1 && styles.popoverRowBorder,
              ]}
            >
              {opt.icon ? (
                <View style={styles.popoverIconWrap}>
                  <Ionicons
                    name={opt.icon}
                    size={15}
                    color={colors.brand.royal}
                  />
                </View>
              ) : null}
              <View className="flex-1">
                <Text style={styles.popoverLabel}>{opt.label}</Text>
                {opt.subtitle ? (
                  <Text style={styles.popoverSub} numberOfLines={1}>
                    {opt.subtitle}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

interface GlossySelectDropdownProps {
  label?: string;
  selectedId: string;
  options: DropdownOption[];
  onSelect: (id: string) => void;
  style?: StyleProp<ViewStyle>;
}

// Glossy inline expanding select dropdown for modals (payment method, reason, status, bank, sort).
export function GlossySelectDropdown({
  label,
  selectedId,
  options,
  onSelect,
  style,
}: GlossySelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.id === selectedId) ?? options[0];

  return (
    <View style={[styles.selectRoot, style]}>
      {label ? <Text style={styles.selectLabel}>{label}</Text> : null}

      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          playMotionSound("tick");
          setOpen((prev) => !prev);
        }}
        style={[styles.selectTrigger, open && styles.selectTriggerOpen]}
      >
        <View className="flex-row items-center flex-1 mr-2">
          {current?.icon ? (
            <View style={styles.selectIconBox}>
              <Ionicons
                name={current.icon}
                size={17}
                color={colors.brand.royal}
              />
            </View>
          ) : null}
          <View className="flex-1">
            <Text style={styles.selectValue} numberOfLines={1}>
              {current?.label}
            </Text>
            {current?.subtitle ? (
              <Text style={styles.selectSub} numberOfLines={1}>
                {current.subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.selectChevronCircle}>
          <Ionicons
            name={open ? "chevron-up" : "chevron-down"}
            size={15}
            color={colors.brand.royal}
          />
        </View>
      </Pressable>

      {open ? (
        <Animated.View
          entering={FadeInUp.duration(170)}
          exiting={FadeOutUp.duration(120)}
          style={styles.inlineDropdownList}
        >
          {options.map((opt, idx) => {
            const active = opt.id === selectedId;
            return (
              <Pressable
                key={opt.id}
                onPress={() => {
                  triggerSelectionHaptic();
                  playMotionSound("pop");
                  onSelect(opt.id);
                  setOpen(false);
                }}
                style={[
                  styles.inlineOptionRow,
                  active && styles.inlineOptionActive,
                  idx < options.length - 1 && styles.popoverRowBorder,
                ]}
              >
                {opt.icon ? (
                  <View
                    style={[
                      styles.popoverIconWrap,
                      active && { backgroundColor: colors.brand.royal },
                    ]}
                  >
                    <Ionicons
                      name={opt.icon}
                      size={15}
                      color={active ? "#FFFFFF" : colors.brand.royal}
                    />
                  </View>
                ) : null}

                <View className="flex-1 mr-2">
                  <Text
                    style={[
                      styles.popoverLabel,
                      active && { color: colors.brand.royal },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {opt.subtitle ? (
                    <Text style={styles.popoverSub} numberOfLines={1}>
                      {opt.subtitle}
                    </Text>
                  ) : null}
                </View>

                {active ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color={colors.brand.royal}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  splitAnchor: {
    position: "relative",
    zIndex: 40,
    maxWidth: "100%",
    flexShrink: 1,
    minWidth: 0,
  },
  splitPill: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    borderCurve: "continuous",
    overflow: "hidden",
    minHeight: 44,
    maxWidth: "100%",
    borderWidth: 1,
  },
  splitPillBlue: {
    borderColor: "rgba(255,255,255,0.38)",
    ...shadows.blueGlow,
  },
  splitPillWhite: {
    borderColor: colors.brand.glassStrokeStrong,
    ...shadows.card,
  },
  splitPrimary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    paddingLeft: 14,
    paddingRight: 10,
    paddingVertical: 10,
  },
  splitPrimaryText: {
    flexShrink: 1,
    minWidth: 0,
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    includeFontPadding: false,
  },
  splitDivider: {
    width: 1,
    height: 20,
    flexShrink: 0,
  },
  splitChevronBtn: {
    width: 38,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  popoverMenu: {
    position: "absolute",
    minWidth: 224,
    backgroundColor: "rgba(255,255,255,0.98)",
    borderRadius: 24,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingVertical: 6,
    zIndex: 99,
    ...shadows.raised,
  },
  popoverRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  popoverRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F0F6FF",
  },
  popoverIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 11,
    borderCurve: "continuous",
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  popoverLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  popoverSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11,
    color: colors.brand.slate,
  },
  // Select dropdown
  selectRoot: {
    width: "100%",
    marginBottom: 14,
  },
  selectLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
    marginBottom: 7,
  },
  selectTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...shadows.card,
  },
  selectTriggerOpen: {
    backgroundColor: "#FFFFFF",
    borderColor: colors.brand.royal,
    ...shadows.raised,
  },
  selectIconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    borderCurve: "continuous",
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  selectValue: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
  },
  selectSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  selectChevronCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
  },
  inlineDropdownList: {
    marginTop: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStrokeStrong,
    overflow: "hidden",
    ...shadows.raised,
  },
  inlineOptionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  inlineOptionActive: {
    backgroundColor: "#F2F7FF",
  },
});
