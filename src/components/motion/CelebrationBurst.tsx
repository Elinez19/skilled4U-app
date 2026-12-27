import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { gradients, shadows } from "../../constants/theme";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_CURVES, MOTION_SPRINGS } from "../../motion/tokens";

interface CelebrationBurstProps {
  triggerKey: number; // increment to fire a burst
  mode?: "coin" | "sparkles";
}

const PARTICLES = [
  { id: "p1", dx: -76, dy: -92, icon: "sparkles" as const, delay: 0, size: 32 },
  { id: "p2", dx: 68, dy: -108, icon: "star" as const, delay: 45, size: 30 },
  { id: "p3", dx: -102, dy: -36, icon: "shield-checkmark" as const, delay: 80, size: 28 },
  { id: "p4", dx: 96, dy: -46, icon: "flash" as const, delay: 60, size: 28 },
  { id: "p5", dx: 0, dy: -124, icon: "trophy" as const, delay: 20, size: 38 },
  { id: "p6", dx: -44, dy: -138, icon: "checkmark-circle" as const, delay: 95, size: 26 },
];

function Particle({
  triggerKey,
  dx,
  dy,
  icon,
  delay,
  size,
}: {
  triggerKey: number;
  dx: number;
  dy: number;
  icon: keyof typeof Ionicons.glyphMap;
  delay: number;
  size: number;
}) {
  const reducedMotion = useReducedMotion();
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.6);
  const rotate = useSharedValue(0);

  useEffect(() => {
    if (triggerKey === 0 || reducedMotion) return;

    tx.set(0);
    ty.set(0);
    scale.set(0.65);
    rotate.set(0);
    opacity.set(0);

    opacity.set(
      withDelay(
        delay,
        withSequence(
          withTiming(1, { duration: 130, easing: MOTION_CURVES.easeOut }),
          withDelay(520, withTiming(0, { duration: 280, easing: MOTION_CURVES.easeOut }))
        )
      )
    );
    tx.set(withDelay(delay, withSpring(dx, MOTION_SPRINGS.bouncy)));
    ty.set(
      withDelay(
        delay,
        withSequence(
          withSpring(dy, MOTION_SPRINGS.bouncy),
          withTiming(dy + 34, { duration: 360, easing: MOTION_CURVES.easeInOut })
        )
      )
    );
    scale.set(withDelay(delay, withSpring(1.06, MOTION_SPRINGS.bouncy)));
    rotate.set(
      withDelay(
        delay,
        withTiming(dx >= 0 ? 18 : -18, { duration: 640, easing: MOTION_CURVES.easeOut })
      )
    );
  }, [delay, dx, dy, opacity, reducedMotion, rotate, scale, triggerKey, tx, ty]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [
      { translateX: tx.get() },
      { translateY: ty.get() },
      { scale: scale.get() },
      { rotate: `${rotate.get()}deg` },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.particleWrap, { width: size, height: size, borderRadius: size / 2 }, style]}
    >
      <LinearGradient
        colors={[...gradients.glossyBlue]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Ionicons name={icon} size={Math.round(size * 0.54)} color="#FFFFFF" />
    </Animated.View>
  );
}

// Celebratory glossy badge/coin burst inspired by the reference video (00:37–00:38, 00:44–00:46).
export function CelebrationBurst({ triggerKey }: CelebrationBurstProps) {
  useEffect(() => {
    if (triggerKey > 0) {
      playMotionSound("celebrate");
    }
  }, [triggerKey]);

  if (triggerKey === 0) return null;

  return (
    <View pointerEvents="none" style={styles.stage}>
      {PARTICLES.map((p) => (
        <Particle
          key={p.id}
          triggerKey={triggerKey}
          dx={p.dx}
          dy={p.dy}
          icon={p.icon}
          delay={p.delay}
          size={p.size}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 60,
  },
  particleWrap: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    ...shadows.blueGlow,
  },
});
