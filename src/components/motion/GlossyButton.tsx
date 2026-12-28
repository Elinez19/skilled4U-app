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
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { colors, gradients, shadows } from "../../constants/theme";
import { triggerLightHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_CURVES, MOTION_DURATION, MOTION_SPRINGS } from "../../motion/tokens";

// Strict 2-color Blue & White visual system (legacy variant names map cleanly into Blue or White).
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
  rightBadge?: string;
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
  rightBadge,
  style,
  className,
}: GlossyButtonProps) {
  const reducedMotion = useReducedMotion();
  const pressedScale = useSharedValue(1);
  const sheenBoost = useSharedValue(0);
  const isDisabled = disabled || loading;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressedScale.get() }],
  }));

  const sheenStyle = useAnimatedStyle(() => ({
    opacity: 1 - sheenBoost.get() * 0.25,
  }));

  const handlePressIn = () => {
    if (isDisabled) return;
    if (!reducedMotion) {
      pressedScale.set(
        withTiming(0.968, {
          duration: MOTION_DURATION.press,
          easing: MOTION_CURVES.easeOut,
        })
      );
      sheenBoost.set(withTiming(1, { duration: MOTION_DURATION.press }));
    }
  };

  const handlePressOut = () => {
    pressedScale.set(withSpring(1, MOTION_SPRINGS.snappy));
    sheenBoost.set(withTiming(0, { duration: MOTION_DURATION.micro }));
  };

  const handlePress = () => {
    if (isDisabled) return;
    triggerLightHaptic();
    playMotionSound("tap");
    onPress?.();
  };

  const minHeight = size === "sm" ? 44 : size === "md" ? 50 : 56;
  const horizontalPad = size === "sm" ? 12 : size === "md" ? 14 : 18;
  const fontSize = size === "sm" ? 12.5 : size === "md" ? 14 : 15;
  const lineHeight = Math.round(fontSize * 1.32);

  // Map every variant strictly into our 2-color Blue or White language (plus ghost text)
  const isGhost = variant === "ghost";
  const isBlue =
    variant === "blue" || variant === "sky" || variant === "midnight";
  const isWhite = !isBlue && !isGhost;

  const gradientColors: [string, string, ...string[]] | null = isBlue
    ? [...gradients.glossyBlue]
    : isWhite
      ? ["#FFFFFF", "#F8FBFF", "#EDF4FF"]
      : null;

  const labelColor = isBlue ? "#FFFFFF" : colors.brand.royal;

  const shadowStyle =
    isDisabled || isGhost
      ? undefined
      : isBlue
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
          minHeight,
          paddingHorizontal: horizontalPad,
          opacity: isDisabled && !isGhost ? 0.52 : 1,
          backgroundColor: isGhost ? "transparent" : isBlue ? colors.brand.royal : "#FFFFFF",
          borderWidth: isGhost ? 0 : 1,
          borderColor: isBlue
            ? "rgba(255, 255, 255, 0.34)"
            : "rgba(22, 100, 246, 0.16)",
        },
        shadowStyle,
        animatedStyle,
        style,
      ]}
    >
      {gradientColors ? (
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0.15, y: 0 }}
          end={{ x: 0.85, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      {/* Smooth liquid-glass top specular reflection (graceful fade, no blunt line) */}
      {!isGhost ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.specularWrap, sheenStyle]}
        >
          <LinearGradient
            colors={
              isBlue
                ? [
                    "rgba(255,255,255,0.34)",
                    "rgba(255,255,255,0.10)",
                    "rgba(255,255,255,0)",
                  ]
                : [
                    "rgba(255,255,255,0.98)",
                    "rgba(255,255,255,0.35)",
                    "rgba(255,255,255,0)",
                  ]
            }
            locations={[0, 0.55, 1]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}

      {/* Subtle inner top glass rim */}
      {!isGhost ? (
        <View
          pointerEvents="none"
          style={[
            styles.innerTopRim,
            {
              backgroundColor: isBlue
                ? "rgba(255, 255, 255, 0.44)"
                : "rgba(255, 255, 255, 0.95)",
            },
          ]}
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
              style={styles.leftIcon}
            />
          ) : null}

          <Text
            style={[
              styles.label,
              {
                fontSize,
                lineHeight,
                color: labelColor,
                fontFamily: isGhost ? "Poppins-Medium" : "Poppins-SemiBold",
              },
            ]}
            numberOfLines={1}
            ellipsizeMode="tail"
            adjustsFontSizeToFit
            minimumFontScale={0.76}
            maxFontSizeMultiplier={1.15}
          >
            {title}
          </Text>

          {rightBadge ? (
            <View
              style={[
                styles.rightBadge,
                {
                  backgroundColor: isBlue
                    ? "rgba(255, 255, 255, 0.20)"
                    : "rgba(22, 100, 246, 0.10)",
                },
              ]}
            >
              <Text
                style={[
                  styles.rightBadgeText,
                  { color: isBlue ? "#FFFFFF" : colors.brand.royal },
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}
              >
                {rightBadge}
              </Text>
            </View>
          ) : null}

          {rightIcon ? (
            <Ionicons
              name={rightIcon}
              size={fontSize + 2}
              color={labelColor}
              style={styles.rightIcon}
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
    maxWidth: "100%",
    minWidth: 0,
    borderRadius: 999,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    paddingVertical: 8,
  },
  specularWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "58%",
  },
  innerTopRim: {
    position: "absolute",
    top: 1,
    left: 20,
    right: 20,
    height: 1,
    borderRadius: 1,
  },
  innerRow: {
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 1,
  },
  leftIcon: {
    marginRight: 6,
    flexShrink: 0,
  },
  rightIcon: {
    marginLeft: 6,
    flexShrink: 0,
  },
  label: {
    flexShrink: 1,
    minWidth: 0,
    textAlign: "center",
    letterSpacing: 0.1,
    includeFontPadding: false,
  },
  rightBadge: {
    flexShrink: 0,
    marginLeft: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  rightBadgeText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    fontVariant: ["tabular-nums"],
    includeFontPadding: false,
  },
});
