import { Easing, ReduceMotion } from "react-native-reanimated";

// Unified Reanimated 4 motion tokens for Skilled4U's custom animation engine.
// All spring configs use duration + dampingRatio and honor ReduceMotion.System.

export const MOTION_CURVES = {
  easeOut: Easing.bezier(0.23, 1, 0.32, 1),
  easeInOut: Easing.bezier(0.77, 0, 0.175, 1),
  sheet: Easing.bezier(0.32, 0.72, 0, 1),
  linear: Easing.linear,
} as const;

export const MOTION_DURATION = {
  press: 120,
  micro: 170,
  base: 260,
  sheet: 320,
  roll: 420,
  celebrate: 650,
} as const;

export const MOTION_SPRINGS = {
  // Default settle with zero overshoot
  snappy: {
    duration: 320,
    dampingRatio: 1,
    reduceMotion: ReduceMotion.System,
  },
  // Physical snap back after user drag/flick
  bouncy: {
    duration: 420,
    dampingRatio: 0.78,
    reduceMotion: ReduceMotion.System,
  },
  // Bottom sheet & top notification drawer
  sheet: {
    duration: 340,
    dampingRatio: 0.86,
    reduceMotion: ReduceMotion.System,
  },
  // Orbital dial & 3D ring deck
  orbital: {
    duration: 400,
    dampingRatio: 0.82,
    reduceMotion: ReduceMotion.System,
  },
  // Hard edge clamp (sliders, drawers)
  clamped: {
    duration: 300,
    dampingRatio: 0.95,
    overshootClamping: true,
    reduceMotion: ReduceMotion.System,
  },
  // Dynamic Island pill morph
  island: {
    duration: 380,
    dampingRatio: 0.82,
    reduceMotion: ReduceMotion.System,
  },
} as const;
