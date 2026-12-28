import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  LayoutChangeEvent,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { colors, gradients, shadows } from "../../constants/theme";
import {
  triggerLightHaptic,
  triggerMediumHaptic,
  triggerSuccessHaptic,
} from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_CURVES, MOTION_SPRINGS } from "../../motion/tokens";

export type SlideConfirmStatus = "idle" | "loading" | "done";

interface SlideToConfirmProps {
  label: string;
  loadingLabel?: string;
  doneLabel?: string;
  status?: SlideConfirmStatus;
  disabled?: boolean;
  onConfirm: () => void;
  onProgressChange?: (progress: number) => void;
  variant?: "blue" | "midnight" | "glass";
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
  resetAfterConfirm?: boolean;
}

const THUMB_SIZE = 48;
const TRACK_PADDING = 5;

export function SlideToConfirm({
  label,
  loadingLabel = "Confirming...",
  doneLabel = "Confirmed",
  status = "idle",
  disabled = false,
  onConfirm,
  onProgressChange,
  variant = "blue",
  icon = "arrow-forward",
  style,
  resetAfterConfirm = false,
}: SlideToConfirmProps) {
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(260);
  const translateX = useSharedValue(0);
  const crossedThreshold = useSharedValue(false);
  const chevronPulse = useSharedValue(0);

  const maxSlide = Math.max(trackWidth - THUMB_SIZE - TRACK_PADDING * 2, 1);

  useEffect(() => {
    if (status === "idle") {
      translateX.set(withSpring(0, MOTION_SPRINGS.clamped));
      crossedThreshold.set(false);
    } else if (status === "loading" || status === "done") {
      translateX.set(withSpring(maxSlide, MOTION_SPRINGS.clamped));
    }
  }, [crossedThreshold, maxSlide, status, translateX]);

  useEffect(() => {
    if (status === "idle" && !disabled && !reducedMotion) {
      chevronPulse.set(
        withRepeat(
          withSequence(
            withTiming(1, { duration: 950, easing: MOTION_CURVES.easeInOut }),
            withTiming(0, { duration: 950, easing: MOTION_CURVES.easeInOut })
          ),
          -1,
          false
        )
      );
    } else {
      chevronPulse.set(0);
    }
  }, [chevronPulse, disabled, reducedMotion, status]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) setTrackWidth(w);
  };

  const handleThresholdTick = () => {
    triggerMediumHaptic();
    playMotionSound("tick");
  };

  const handleCommit = () => {
    triggerSuccessHaptic();
    playMotionSound("confirm");
    onConfirm();
    if (resetAfterConfirm) {
      setTimeout(() => {
        translateX.set(withSpring(0, MOTION_SPRINGS.clamped));
      }, 650);
    }
  };

  const pan = Gesture.Pan()
    .enabled(status === "idle" && !disabled)
    .activeOffsetX([-6, 6])
    .onBegin(() => {
      "worklet";
      scheduleOnRN(triggerLightHaptic);
    })
    .onUpdate((e) => {
      "worklet";
      const next = Math.max(0, Math.min(maxSlide, e.translationX));
      translateX.set(next);
      const ratio = next / maxSlide;

      if (onProgressChange) {
        scheduleOnRN(onProgressChange, ratio);
      }

      if (ratio >= 0.82 && !crossedThreshold.get()) {
        crossedThreshold.set(true);
        scheduleOnRN(handleThresholdTick);
      } else if (ratio < 0.72 && crossedThreshold.get()) {
        crossedThreshold.set(false);
      }
    })
    .onEnd((e) => {
      "worklet";
      const ratio = translateX.get() / maxSlide;
      if (ratio >= 0.76 || (ratio >= 0.45 && e.velocityX > 480)) {
        translateX.set(withSpring(maxSlide, MOTION_SPRINGS.clamped));
        scheduleOnRN(handleCommit);
      } else {
        translateX.set(
          withSpring(0, { ...MOTION_SPRINGS.bouncy, velocity: e.velocityX })
        );
        crossedThreshold.set(false);
        if (onProgressChange) {
          scheduleOnRN(onProgressChange, 0);
        }
      }
    });

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: reducedMotion ? 0 : translateX.get() },
      {
        scale: interpolate(
          translateX.get(),
          [0, maxSlide * 0.5, maxSlide],
          [1, 1.04, 1]
        ),
      },
    ],
  }));

  const fillStyle = useAnimatedStyle(() => {
    const widthVal = translateX.get() + THUMB_SIZE + TRACK_PADDING;
    return {
      width: Math.min(trackWidth, Math.max(THUMB_SIZE + TRACK_PADDING, widthVal)),
      opacity: interpolate(translateX.get(), [0, 14, maxSlide], [0.16, 0.92, 1]),
    };
  });

  const labelStyle = useAnimatedStyle(() => ({
    opacity:
      status === "idle"
        ? interpolate(translateX.get(), [0, maxSlide * 0.65], [1, 0.2])
        : withTiming(1, { duration: 180, easing: MOTION_CURVES.easeOut }),
  }));

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: chevronPulse.get() * 4 }],
    opacity: 0.45 + chevronPulse.get() * 0.5,
  }));

  const isGlass = variant === "glass";
  const trackBg = isGlass ? "rgba(255, 255, 255, 0.24)" : "#EDF4FF";

  const fillColors: [string, string, ...string[]] = [...gradients.glossyBlue];

  const textColor =
    status === "done" || isGlass ? "#FFFFFF" : colors.brand.ink;

  const displayText =
    status === "done"
      ? doneLabel
      : status === "loading"
        ? loadingLabel
        : label;

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.track,
        {
          opacity: disabled ? 0.52 : 1,
          backgroundColor: trackBg,
          borderColor: isGlass
            ? "rgba(255, 255, 255, 0.45)"
            : colors.brand.glassStrokeStrong,
        },
        !isGlass && shadows.card,
        style,
      ]}
    >
      {/* Progressive glossy blue fill */}
      <Animated.View pointerEvents="none" style={[styles.fillOverlay, fillStyle]}>
        <LinearGradient
          colors={fillColors}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Center prompt label */}
      <Animated.View pointerEvents="none" style={[styles.labelWrap, labelStyle]}>
        <Text
          style={[styles.labelText, { color: textColor }]}
          numberOfLines={1}
          ellipsizeMode="tail"
          adjustsFontSizeToFit
          minimumFontScale={0.76}
          maxFontSizeMultiplier={1.15}
        >
          {displayText}
        </Text>
        {status === "idle" ? (
          <Animated.View style={[styles.chevronWrap, chevronStyle]}>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={textColor}
              style={{ marginLeft: 4 }}
            />
          </Animated.View>
        ) : null}
      </Animated.View>

      {/* Draggable luminous circular thumb */}
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.thumb, thumbStyle]}>
          <LinearGradient
            colors={
              status === "done"
                ? [...gradients.glossyBlue]
                : isGlass
                  ? ["#FFFFFF", "#F2F7FF"]
                  : [...gradients.glossyBlue]
            }
            start={{ x: 0.15, y: 0 }}
            end={{ x: 0.85, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={["rgba(255,255,255,0.4)", "rgba(255,255,255,0)"]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            pointerEvents="none"
            style={styles.thumbGloss}
          />
          {status === "loading" ? (
            <ActivityIndicator
              size="small"
              color={isGlass ? colors.brand.royal : "#FFFFFF"}
            />
          ) : (
            <Ionicons
              name={status === "done" ? "checkmark" : icon}
              size={21}
              color={
                status === "done"
                  ? "#FFFFFF"
                  : isGlass
                    ? colors.brand.royal
                    : "#FFFFFF"
              }
            />
          )}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: THUMB_SIZE + TRACK_PADDING * 2,
    borderRadius: 999,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: TRACK_PADDING,
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
  },
  fillOverlay: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 999,
    overflow: "hidden",
  },
  labelWrap: {
    position: "absolute",
    left: THUMB_SIZE + 12,
    right: 16,
    minWidth: 0,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  labelText: {
    flexShrink: 1,
    minWidth: 0,
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    includeFontPadding: false,
  },
  chevronWrap: {
    flexShrink: 0,
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.72)",
    ...shadows.blueGlow,
  },
  thumbGloss: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "52%",
  },
});
