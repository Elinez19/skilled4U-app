import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { colors, gradients, radius, shadows } from "../../constants/theme";
import { triggerLightHaptic } from "../../motion/haptics";
import { MOTION_CURVES, MOTION_DURATION } from "../../motion/tokens";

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

  const isColored =
    variant === "blue" || variant === "sky" || variant === "midnight";

  const gradientColors =
    variant === "blue"
      ? ([...gradients.glossyBlue] as [string, string, ...string[]])
      : variant === "sky"
        ? ([...gradients.glossySky] as [string, string, ...string[]])
        : variant === "midnight"
          ? ([...gradients.glossyMidnight] as [string, string, ...string[]])
          : variant === "ice"
            ? ([...gradients.glossyIce] as [string, string, ...string[]])
            : ([...gradients.glossyWhite] as [string, string, ...string[]]);

  const inner = (
    <>
      <LinearGradient
        colors={gradientColors}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Top glass specular highlight */}
      <LinearGradient
        colors={
          isColored
            ? ["rgba(255,255,255,0.28)", "rgba(255,255,255,0)"]
            : ["rgba(255,255,255,0.9)", "rgba(255,255,255,0)"]
        }
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        pointerEvents="none"
        style={styles.topGloss}
      />
      <View style={contentStyle}>{children}</View>
    </>
  );

  const containerStyles: StyleProp<ViewStyle> = [
    styles.card,
    {
      borderRadius,
      borderCurve: "continuous",
      borderColor: isColored
        ? "rgba(255, 255, 255, 0.30)"
        : colors.brand.iceBorder,
    },
    isColored ? shadows.blueGlow : shadows.card,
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
            withTiming(0.98, {
              duration: MOTION_DURATION.press,
              easing: MOTION_CURVES.easeOut,
            })
          );
        }
      }}
      onPressOut={() => {
        scale.set(
          withTiming(1, {
            duration: MOTION_DURATION.micro,
            easing: MOTION_CURVES.easeOut,
          })
        );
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
    borderWidth: 1.5,
    backgroundColor: "#FFFFFF",
  },
  topGloss: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "42%",
  },
});
