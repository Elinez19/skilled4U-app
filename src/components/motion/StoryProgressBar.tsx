import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { gradients } from "../../constants/theme";
import { triggerSelectionHaptic } from "../../motion/haptics";
import { MOTION_CURVES } from "../../motion/tokens";

interface StoryProgressBarProps {
  totalSteps: number;
  currentStep: number; // 0-indexed
  autoAdvanceMs?: number; // e.g. 4800 for Instagram-style timed fill; omit for static active bar
  paused?: boolean;
  onAutoAdvance?: () => void;
  onSelectStep?: (stepIndex: number) => void;
  style?: StyleProp<ViewStyle>;
}

function StorySegment({
  state,
  autoAdvanceMs,
  paused,
  onComplete,
  onPress,
}: {
  state: "completed" | "active" | "upcoming";
  autoAdvanceMs?: number;
  paused?: boolean;
  onComplete?: () => void;
  onPress?: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const fill = useSharedValue(state === "completed" ? 1 : 0);

  useEffect(() => {
    cancelAnimation(fill);

    if (state === "completed") {
      fill.set(1);
      return;
    }

    if (state === "upcoming") {
      fill.set(0);
      return;
    }

    // Active segment
    if (!autoAdvanceMs || reducedMotion) {
      fill.set(
        withTiming(1, { duration: 280, easing: MOTION_CURVES.easeOut })
      );
      return;
    }

    if (paused) {
      return;
    }

    fill.set(0);
    fill.set(
      withTiming(
        1,
        { duration: autoAdvanceMs, easing: MOTION_CURVES.linear },
        (finished) => {
          "worklet";
          if (finished && onComplete) {
            scheduleOnRN(onComplete);
          }
        }
      )
    );
  }, [autoAdvanceMs, fill, onComplete, paused, reducedMotion, state]);

  const fillAnimStyle = useAnimatedStyle(() => ({
    width: `${Math.round(fill.get() * 100)}%`,
  }));

  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 10, bottom: 10, left: 2, right: 2 }}
      style={styles.segmentTrack}
    >
      <Animated.View style={[styles.segmentFill, fillAnimStyle]}>
        <LinearGradient
          colors={[...gradients.glossyBlue]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </Pressable>
  );
}

// Instagram Stories-style segmented progress indicator lines pinned at the top of onboarding screens.
export function StoryProgressBar({
  totalSteps,
  currentStep,
  autoAdvanceMs,
  paused = false,
  onAutoAdvance,
  onSelectStep,
  style,
}: StoryProgressBarProps) {
  return (
    <View style={[styles.row, style]}>
      {Array.from({ length: totalSteps }).map((_, idx) => {
        const segState: "completed" | "active" | "upcoming" =
          idx < currentStep
            ? "completed"
            : idx === currentStep
              ? "active"
              : "upcoming";

        return (
          <StorySegment
            key={`story-seg-${idx}-${segState === "active" ? currentStep : "s"}`}
            state={segState}
            autoAdvanceMs={segState === "active" ? autoAdvanceMs : undefined}
            paused={paused}
            onComplete={segState === "active" ? onAutoAdvance : undefined}
            onPress={() => {
              if (onSelectStep && idx !== currentStep) {
                triggerSelectionHaptic();
                onSelectStep(idx);
              }
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    gap: 6,
  },
  segmentTrack: {
    flex: 1,
    height: 3.5,
    borderRadius: 999,
    backgroundColor: "rgba(22, 100, 246, 0.16)",
    overflow: "hidden",
  },
  segmentFill: {
    height: "100%",
    borderRadius: 999,
    overflow: "hidden",
  },
});
