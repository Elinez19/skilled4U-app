import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { colors, gradients, shadows } from "../../constants/theme";
import { triggerSelectionHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_SPRINGS } from "../../motion/tokens";

/* ============================================================================
   1. GLOSSY CHECKBOX (Strict 2-color Blue & White, tactile spring check pop)
   ============================================================================ */
export interface GlossyCheckboxProps {
  label: string;
  subtitle?: string;
  checked: boolean;
  onToggle: (next: boolean) => void;
  rightText?: string;
  style?: StyleProp<ViewStyle>;
}

export function GlossyCheckbox({
  label,
  subtitle,
  checked,
  onToggle,
  rightText,
  style,
}: GlossyCheckboxProps) {
  const scale = useSharedValue(1);

  const boxAnim = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  const handlePress = () => {
    triggerSelectionHaptic();
    playMotionSound("tick");
    scale.set(0.84);
    scale.set(withSpring(1, MOTION_SPRINGS.bouncy));
    onToggle(!checked);
  };

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={handlePress}
      style={[
        styles.checkboxRow,
        checked && styles.checkboxRowActive,
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.checkBox,
          checked ? styles.checkBoxActive : styles.checkBoxIdle,
          boxAnim,
        ]}
      >
        {checked ? (
          <>
            <LinearGradient
              colors={[...gradients.glossyBlue]}
              start={{ x: 0.1, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <Ionicons name="checkmark" size={14} color="#FFFFFF" />
          </>
        ) : null}
      </Animated.View>

      <View style={{ flex: 1 }}>
        <Text
          style={[
            styles.checkboxLabel,
            checked && { color: colors.brand.ink, fontFamily: "Poppins-SemiBold" },
          ]}
        >
          {label}
        </Text>
        {subtitle ? (
          <Text style={styles.checkboxSub}>{subtitle}</Text>
        ) : null}
      </View>

      {rightText ? (
        <Text style={styles.checkboxRight}>{rightText}</Text>
      ) : null}
    </Pressable>
  );
}

/* ============================================================================
   2. GLOSSY INPUT FIELD (Soft continuous squircle + luminous blue focus glow)
   ============================================================================ */
export interface GlossyInputProps extends TextInputProps {
  label?: string;
  optionalTag?: string;
  leftIcon?: keyof typeof Ionicons.glyphMap;
  rightElement?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputHeight?: number;
}

export function GlossyInput({
  label,
  optionalTag,
  leftIcon,
  rightElement,
  containerStyle,
  inputHeight,
  multiline,
  style,
  onFocus,
  onBlur,
  ...rest
}: GlossyInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.inputRoot, containerStyle]}>
      {label ? (
        <View style={styles.inputLabelRow}>
          <Text style={styles.inputLabel}>{label}</Text>
          {optionalTag ? (
            <Text style={styles.inputOptional}>{optionalTag}</Text>
          ) : null}
        </View>
      ) : null}

      <View
        style={[
          styles.inputBox,
          multiline && styles.inputBoxMultiline,
          focused && styles.inputBoxFocused,
          inputHeight ? { minHeight: inputHeight } : undefined,
        ]}
      >
        {leftIcon ? (
          <View style={styles.inputIconWrap}>
            <Ionicons
              name={leftIcon}
              size={17}
              color={focused ? colors.brand.royal : colors.brand.slate}
            />
          </View>
        ) : null}

        <TextInput
          placeholderTextColor="#8AA6CC"
          multiline={multiline}
          textAlignVertical={multiline ? "top" : "center"}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.textInput,
            multiline && styles.textInputMultiline,
            style,
          ]}
          {...rest}
        />

        {rightElement}
      </View>
    </View>
  );
}

/* ============================================================================
   3. GLOSSY SEGMENTED CONTROL (Uber-style 2-color Blue & White toggle pill)
   ============================================================================ */
export interface SegmentOption<T extends string> {
  id: T;
  label: string;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

interface GlossySegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  selectedId: T;
  onSelect: (id: T) => void;
  style?: StyleProp<ViewStyle>;
}

export function GlossySegmentedControl<T extends string>({
  options,
  selectedId,
  onSelect,
  style,
}: GlossySegmentedControlProps<T>) {
  return (
    <View style={[styles.segmentTrack, style]}>
      {options.map((opt) => {
        const active = opt.id === selectedId;
        return (
          <Pressable
            key={opt.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) {
                triggerSelectionHaptic();
                playMotionSound("tick");
                onSelect(opt.id);
              }
            }}
            style={[styles.segmentItem, active && styles.segmentItemActive]}
          >
            {active ? (
              <LinearGradient
                colors={[...gradients.glossyBlue]}
                start={{ x: 0.1, y: 0 }}
                end={{ x: 0.9, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <View style={styles.segmentInner}>
              {opt.icon ? (
                <Ionicons
                  name={opt.icon}
                  size={15}
                  color={active ? "#FFFFFF" : colors.brand.royal}
                  style={{ marginRight: 5, flexShrink: 0 }}
                />
              ) : null}
              <View
                style={[
                  styles.segmentTextWrap,
                  !opt.icon && { alignItems: "center" },
                ]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    {
                      color: active ? "#FFFFFF" : colors.brand.ink,
                      textAlign: opt.icon ? "left" : "center",
                    },
                  ]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  maxFontSizeMultiplier={1.15}
                >
                  {opt.label}
                </Text>
                {opt.subtitle ? (
                  <Text
                    style={[
                      styles.segmentSub,
                      {
                        color: active
                          ? "rgba(255,255,255,0.85)"
                          : colors.brand.slate,
                        textAlign: opt.icon ? "left" : "center",
                      },
                    ]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                    maxFontSizeMultiplier={1.15}
                  >
                    {opt.subtitle}
                  </Text>
                ) : null}
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: 20,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  checkboxRowActive: {
    backgroundColor: "#F2F7FF",
    borderColor: "rgba(22, 100, 246, 0.34)",
    ...shadows.card,
  },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    overflow: "hidden",
  },
  checkBoxIdle: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: colors.brand.glassStrokeStrong,
  },
  checkBoxActive: {
    borderWidth: 0,
    ...shadows.blueGlow,
  },
  checkboxLabel: {
    fontFamily: "Poppins-Medium",
    fontSize: 13.5,
    color: colors.brand.ink,
    lineHeight: 19,
  },
  checkboxSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
    marginTop: 1,
  },
  checkboxRight: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
    marginLeft: 8,
    fontVariant: ["tabular-nums"],
  },
  // Input
  inputRoot: {
    width: "100%",
    marginBottom: 14,
  },
  inputLabelRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 7,
  },
  inputLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  inputOptional: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.muted,
    marginLeft: 6,
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderRadius: 20,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 14,
    minHeight: 52,
    ...shadows.card,
  },
  inputBoxMultiline: {
    alignItems: "flex-start",
    paddingVertical: 12,
    minHeight: 86,
  },
  inputBoxFocused: {
    backgroundColor: "#FFFFFF",
    borderColor: colors.brand.royal,
  },
  inputIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 11,
    borderCurve: "continuous",
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontFamily: "Poppins-Regular",
    fontSize: 13.5,
    color: colors.brand.ink,
    paddingVertical: 8,
  },
  textInputMultiline: {
    paddingVertical: 2,
    minHeight: 62,
  },
  // Segmented control
  segmentTrack: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 4,
    gap: 4,
    ...shadows.card,
  },
  segmentItem: {
    flex: 1,
    minWidth: 0,
    borderRadius: 18,
    borderCurve: "continuous",
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  segmentItemActive: {
    ...shadows.blueGlow,
  },
  segmentInner: {
    maxWidth: "100%",
    minWidth: 0,
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  segmentTextWrap: {
    flexShrink: 1,
    minWidth: 0,
  },
  segmentLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    includeFontPadding: false,
  },
  segmentSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 10.5,
    includeFontPadding: false,
  },
});
