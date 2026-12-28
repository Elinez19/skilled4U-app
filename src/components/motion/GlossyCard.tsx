import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { colors, gradients, radius, shadows } from "../../constants/theme";
import { triggerLightHaptic } from "../../motion/haptics";
import { MOTION_CURVES, MOTION_DURATION, MOTION_SPRINGS } from "../../motion/tokens";

export type GlossyCardVariant = "white" | "blue" | "sky" | "midnight" | "ice";

interface GlossyCardProps {
  children: React.ReactNode;
  variant?: GlossyCardVariant;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  borderRadius?: number;
  className?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function GlossyCard({
  children,
  variant = "white",
  onPress,
  style,
  contentStyle,
  borderRadius = radius.xl,
  className,
}: GlossyCardProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  // Strict 2-color Blue & White surface resolution
  const isBlue =
    variant === "blue" || variant === "sky" || variant === "midnight";

  const gradientColors: [string, string, ...string[]] = isBlue
    ? [...gradients.glossyBlue]
    : variant === "ice"
      ? ["#FFFFFF", "#F5F9FF", "#EDF5FF"]
      : ["#FFFFFF", "#FBFCFF", "#F4F8FF"];

  const inner = (
    <>
      <LinearGradient
        colors={gradientColors}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Soft top liquid-glass sheen */}
      <LinearGradient
        colors={
          isBlue
            ? [
                "rgba(255,255,255,0.26)",
                "rgba(255,255,255,0.06)",
                "rgba(255,255,255,0)",
              ]
            : [
                "rgba(255,255,255,0.95)",
                "rgba(255,255,255,0.25)",
                "rgba(255,255,255,0)",
              ]
        }
        locations={[0, 0.5, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        pointerEvents="none"
        style={styles.topGloss}
      />
      {/* Delicate hairline top rim */}
      <View
        pointerEvents="none"
        style={[
          styles.topRim,
          {
            backgroundColor: isBlue
              ? "rgba(255,255,255,0.36)"
              : "rgba(255,255,255,0.92)",
          },
        ]}
      />
      <View style={contentStyle}>{children}</View>
    </>
  );

  const containerStyles: StyleProp<ViewStyle> = [
    styles.card,
    {
      borderRadius,
      borderCurve: "continuous",
      borderColor: isBlue
        ? "rgba(255, 255, 255, 0.28)"
        : colors.brand.glassStroke,
    },
    isBlue ? shadows.blueGlow : shadows.card,
    style,
  ];

  if (!onPress) {
    return (
      <View className={className} style={containerStyles}>
        {inner}
      </View>
    );
  }

  return (
    <AnimatedPressable
      onPressIn={() => {
        if (!reducedMotion) {
          scale.set(
            withTiming(0.978, {
              duration: MOTION_DURATION.press,
              easing: MOTION_CURVES.easeOut,
            })
          );
        }
      }}
      onPressOut={() => {
        scale.set(withSpring(1, MOTION_SPRINGS.snappy));
      }}
      onPress={() => {
        triggerLightHaptic();
        onPress();
      }}
      className={className}
      style={[containerStyles, animatedStyle]}
    >
      {inner}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: "hidden",
    borderWidth: 1,
    backgroundColor: "#FFFFFF",
  },
  topGloss: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "46%",
  },
  topRim: {
    position: "absolute",
    top: 0,
    left: 16,
    right: 16,
    height: 1,
  },
});
