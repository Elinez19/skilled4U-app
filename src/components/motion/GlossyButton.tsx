import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { colors, gradients, shadows } from "../../constants/theme";
import { triggerLightHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_CURVES, MOTION_DURATION } from "../../motion/tokens";

export type GlossyButtonVariant =
  | "blue"
  | "whiteBlue"
  | "sky"
  | "midnight"
  | "glass"
  | "outline"
  | "ghost";

export interface GlossyButtonProps {
  title: string;
  onPress?: () => void;
  variant?: GlossyButtonVariant;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  disabled?: boolean;
  rightIcon?: keyof typeof Ionicons.glyphMap;
  leftIcon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
  className?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function GlossyButton({
  title,
  onPress,
  variant = "blue",
  size = "lg",
  loading = false,
  disabled = false,
  rightIcon,
  leftIcon,
  style,
  className,
}: GlossyButtonProps) {
  const reducedMotion = useReducedMotion();
  const pressedScale = useSharedValue(1);
  const isDisabled = disabled || loading;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressedScale.get() }],
  }));

  const handlePressIn = () => {
    if (isDisabled) return;
    if (!reducedMotion) {
      pressedScale.set(
        withTiming(0.97, {
          duration: MOTION_DURATION.press,
          easing: MOTION_CURVES.easeOut,
        })
      );
    }
  };

  const handlePressOut = () => {
    pressedScale.set(
      withTiming(1, {
        duration: MOTION_DURATION.micro,
        easing: MOTION_CURVES.easeOut,
      })
    );
  };

  const handlePress = () => {
    if (isDisabled) return;
    triggerLightHaptic();
    playMotionSound("tap");
    onPress?.();
  };

  const height = size === "sm" ? 42 : size === "md" ? 50 : 56;
  const fontSize = size === "sm" ? 13 : size === "md" ? 14.5 : 16;

  const gradientColors: [string, string, ...string[]] | null =
    variant === "blue"
      ? [...gradients.glossyBlue]
      : variant === "whiteBlue"
        ? ["#FFFFFF", "#EDF5FF", "#D8E9FF"]
        : variant === "sky"
          ? [...gradients.glossySky]
          : variant === "midnight"
            ? [...gradients.glossyMidnight]
            : null;

  const isDarkFill =
    variant === "midnight" || variant === "blue" || variant === "sky";
  const isGlossyLight = variant === "whiteBlue";

  const labelColor = isDarkFill
    ? "#FFFFFF"
    : variant === "whiteBlue" || variant === "outline" || variant === "ghost"
      ? colors.brand.royal
      : colors.brand.ink;

  const shadowStyle =
    isDisabled || variant === "ghost"
      ? undefined
      : variant === "midnight"
        ? shadows.midnight
        : variant === "blue" || variant === "sky"
          ? shadows.blueGlow
          : shadows.card;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      pressRetentionOffset={{ top: 12, bottom: 12, left: 12, right: 12 }}
      className={className}
      style={[
        styles.base,
        {
          height,
          opacity: isDisabled && variant !== "ghost" ? 0.55 : 1,
          backgroundColor:
            variant === "glass"
              ? "rgba(255, 255, 255, 0.92)"
              : variant === "outline"
                ? "#FFFFFF"
                : "transparent",
          borderWidth:
            variant === "whiteBlue" || variant === "glass" || variant === "outline"
              ? 1.5
              : isDarkFill
                ? 1
                : 0,
          borderColor:
            variant === "whiteBlue"
              ? "#9AC4FF"
              : variant === "glass"
                ? colors.brand.iceBorder
                : variant === "outline"
                  ? colors.brand.royal
                  : variant === "midnight"
                    ? "rgba(124, 186, 255, 0.24)"
                    : "rgba(255, 255, 255, 0.36)",
        },
        shadowStyle,
        animatedStyle,
        style,
      ]}
    >
      {gradientColors ? (
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0.12, y: 0 }}
          end={{ x: 0.88, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      {/* Glossy top specular sheen strip */}
      {isDarkFill || isGlossyLight ? (
        <LinearGradient
          colors={
            isGlossyLight
              ? ["rgba(255,255,255,0.92)", "rgba(255,255,255,0.05)"]
              : ["rgba(255,255,255,0.34)", "rgba(255,255,255,0.02)"]
          }
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          pointerEvents="none"
          style={styles.specularSheen}
        />
      ) : null}

      {loading ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <View style={styles.innerRow}>
          {leftIcon ? (
            <Ionicons
              name={leftIcon}
              size={fontSize + 2}
              color={labelColor}
              style={{ marginRight: 8 }}
            />
          ) : null}
          <Text
            style={[
              styles.label,
              {
                fontSize,
                color: labelColor,
                fontFamily:
                  variant === "ghost" ? "Poppins-Medium" : "Poppins-SemiBold",
              },
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {rightIcon ? (
            <Ionicons
              name={rightIcon}
              size={fontSize + 2}
              color={labelColor}
              style={{ marginLeft: 6 }}
            />
          ) : null}
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: "100%",
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    paddingHorizontal: 22,
  },
  specularSheen: {
    position: "absolute",
    top: 0,
    left: 12,
    right: 12,
    height: "48%",
    borderBottomLeftRadius: 999,
    borderBottomRightRadius: 999,
  },
  innerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    textAlign: "center",
    letterSpacing: 0.1,
  },
});
