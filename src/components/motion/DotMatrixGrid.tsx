import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";
import { colors } from "../../constants/theme";
import { MOTION_SPRINGS } from "../../motion/tokens";

interface DotMatrixGridProps {
  progress: number; // 0..1
  rows?: number;
  cols?: number;
  dotSize?: number;
  gap?: number;
  activeColor?: string;
  inactiveColor?: string;
}

function MatrixDot({
  active,
  delayMs,
  size,
  activeColor,
  inactiveColor,
}: {
  active: boolean;
  delayMs: number;
  size: number;
  activeColor: string;
  inactiveColor: string;
}) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(active ? 1 : 0.72);

  useEffect(() => {
    const target = active ? 1 : 0.72;
    if (reducedMotion) {
      scale.set(target);
      return;
    }
    scale.set(withDelay(delayMs, withSpring(target, MOTION_SPRINGS.bouncy)));
  }, [active, delayMs, reducedMotion, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: active ? activeColor : inactiveColor,
        },
        animatedStyle,
      ]}
    />
  );
}

// Animated 10x5 glowing blue dot-matrix grid inspired by the Wheel view in the reference video (00:18–00:22).
export function DotMatrixGrid({
  progress,
  rows = 5,
  cols = 10,
  dotSize = 6,
  gap = 4,
  activeColor = colors.brand.royal,
  inactiveColor = "#D8E8FF",
}: DotMatrixGridProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const total = rows * cols;
  const filledCount = Math.round(clamped * total);

  return (
    <View style={[styles.grid, { gap }]}>
      {Array.from({ length: rows }).map((_, r) => (
        <View key={`row-${r}`} style={[styles.row, { gap }]}>
          {Array.from({ length: cols }).map((__, c) => {
            const idx = r * cols + c;
            const active = idx < filledCount;
            return (
              <MatrixDot
                key={`dot-${idx}`}
                active={active}
                delayMs={Math.min(idx * 6, 180)}
                size={dotSize}
                activeColor={activeColor}
                inactiveColor={inactiveColor}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "column",
  },
  row: {
    flexDirection: "row",
  },
});
