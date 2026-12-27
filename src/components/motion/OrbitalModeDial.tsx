import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { colors, gradients, shadows } from "../../constants/theme";
import { triggerSelectionHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_SPRINGS } from "../../motion/tokens";

export interface OrbitalDialItem {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}

interface OrbitalModeDialProps {
  items: OrbitalDialItem[];
  activeIndex: number;
  onChange: (index: number) => void;
}

const DIAL_HEIGHT = 132;
const RADIUS = 54;

function DialNode({
  item,
  index,
  activeIndexSV,
  total,
  onPress,
}: {
  item: OrbitalDialItem;
  index: number;
  activeIndexSV: { get: () => number };
  total: number;
  onPress: () => void;
}) {
  const reducedMotion = useReducedMotion();

  const animatedStyle = useAnimatedStyle(() => {
    const active = activeIndexSV.get();
    let delta = index - active;
    if (delta > total / 2) delta -= total;
    if (delta < -total / 2) delta += total;

    const clamped = Math.max(-1.4, Math.min(1.4, delta));
    const angle = clamped * 0.82; // radians along right-edge vertical arc
    const x = reducedMotion ? 0 : (1 - Math.cos(angle)) * RADIUS * 0.72;
    const y = Math.sin(angle) * RADIUS;
    const dist = Math.abs(delta);
    const scale = dist < 0.5 ? 1.1 : Math.max(0.76, 1 - dist * 0.18);
    const opacity = dist > 1.35 ? 0 : Math.max(0.32, 1 - dist * 0.45);

    return {
      opacity,
      zIndex: dist < 0.5 ? 10 : 1,
      transform: [{ translateX: x }, { translateY: y }, { scale }],
    };
  });

  const isSelected = Math.round(activeIndexSV.get()) === index;

  return (
    <Animated.View style={[styles.nodeAnchor, animatedStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.label}
        onPress={onPress}
        hitSlop={8}
        style={[styles.nodeCircle, isSelected ? styles.nodeSelected : styles.nodeIdle]}
      >
        {isSelected ? (
          <LinearGradient
            colors={[...gradients.glossyBlue]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <Ionicons
          name={item.icon}
          size={18}
          color={isSelected ? "#FFFFFF" : colors.brand.slate}
        />
      </Pressable>
    </Animated.View>
  );
}

// Curved right-edge rotary icon dial modeled after the reference video (00:00–00:04).
// Supports both tapping any orbital node and vertical flicking to cycle stat buckets.
export function OrbitalModeDial({
  items,
  activeIndex,
  onChange,
}: OrbitalModeDialProps) {
  const activeIndexSV = useSharedValue(activeIndex);

  useEffect(() => {
    activeIndexSV.set(withSpring(activeIndex, MOTION_SPRINGS.orbital));
  }, [activeIndex, activeIndexSV]);

  const stepIndex = (delta: number) => {
    const next = (activeIndex + delta + items.length) % items.length;
    triggerSelectionHaptic();
    playMotionSound("tick");
    onChange(next);
  };

  const pan = Gesture.Pan()
    .activeOffsetY([-10, 10])
    .onEnd((e) => {
      "worklet";
      if (e.translationY < -18 || e.velocityY < -240) {
        scheduleOnRN(stepIndex, 1);
      } else if (e.translationY > 18 || e.velocityY > 240) {
        scheduleOnRN(stepIndex, -1);
      }
    });

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.container}>
        {/* Subtle curved guide track */}
        <View pointerEvents="none" style={styles.arcTrack} />
        <View pointerEvents="none" style={styles.activePointerDot} />

        {items.map((item, idx) => (
          <DialNode
            key={item.id}
            item={item}
            index={idx}
            activeIndexSV={activeIndexSV}
            total={items.length}
            onPress={() => {
              if (idx !== activeIndex) {
                triggerSelectionHaptic();
                playMotionSound("tick");
                onChange(idx);
              }
            }}
          />
        ))}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 68,
    height: DIAL_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  arcTrack: {
    position: "absolute",
    right: -28,
    width: 78,
    height: 118,
    borderRadius: 60,
    borderWidth: 1.5,
    borderColor: "rgba(22, 100, 246, 0.14)",
    backgroundColor: "rgba(237, 245, 255, 0.55)",
  },
  activePointerDot: {
    position: "absolute",
    left: 2,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.brand.royal,
  },
  nodeAnchor: {
    position: "absolute",
  },
  nodeCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1.5,
  },
  nodeSelected: {
    borderColor: "rgba(255, 255, 255, 0.7)",
    ...shadows.blueGlow,
  },
  nodeIdle: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderColor: colors.brand.iceBorder,
    ...shadows.card,
  },
});
