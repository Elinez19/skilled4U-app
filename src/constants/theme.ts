// Strict Pure Blue & White Glossy Design System for Skilled4U
// Zero greens, reds, yellows, oranges, or purples — 100% cohesive blue & white hierarchy.

import { Platform } from "react-native";

export const colors = {
  brand: {
    royal: "#1664F6",
    azure: "#2E8BFF",
    deepBlue: "#0B4CD6",
    cobalt: "#083AA8",
    sky: "#2E8BFF",
    skyLight: "#38C4FF",
    midnight: "#083AA8", // Kept as alias mapped to Deep Cobalt Blue
    midnightSoft: "#0B4CD6",
    ink: "#0A2558",
    slate: "#4A6D9E",
    muted: "#7C9BC7",
    iceSurface: "#F4F9FF",
    iceTint: "#EDF5FF",
    iceBorder: "#D8E8FF",
    iceBorderStrong: "#B8D8FF",
    white: "#FFFFFF",
    glassWhite: "rgba(255, 255, 255, 0.94)",
    glassMist: "rgba(255, 255, 255, 0.86)",
    glassRim: "rgba(255, 255, 255, 0.88)",
    glassStroke: "rgba(22, 100, 246, 0.11)",
    glassStrokeStrong: "rgba(22, 100, 246, 0.22)",
    glassSpecular: "rgba(255, 255, 255, 0.78)",
  },
  // Legacy keys mapped strictly into pure blue & white
  primary: {
    purple: "#1664F6",
    deepPurple: "#0A2558",
    blue: "#2E8BFF",
    green: "#1664F6",
    sky: "#EDF5FF",
    navy: "#0A2558",
    border: "#D8E8FF",
  },
  // Pure Blue & White semantic hierarchy
  semantic: {
    success: "#1664F6",
    successBg: "#EDF5FF",
    successBorder: "#B8D8FF",
    warning: "#2E8BFF",
    warningBg: "#F4F9FF",
    warningBorder: "#B8D8FF",
    streak: "#38C4FF",
    error: "#083AA8",
    errorBg: "#DCEBFF",
    errorBorder: "#9AC4FF",
    info: "#1664F6",
    infoBg: "#EDF5FF",
    infoBorder: "#B8D8FF",
  },
  neutral: {
    textPrimary: "#0A2558",
    textSecondary: "#4A6D9E",
    border: "#D8E8FF",
    surface: "#F4F9FF",
    background: "#FFFFFF",
  },
} as const;

export const gradients = {
  onboardingCanvas: ["#D6E8FF", "#EAF3FF", "#F7FAFF", "#FFFFFF"] as const,
  appCanvas: ["#E8F2FF", "#F5F9FF", "#FFFFFF"] as const,
  glossyBlue: ["#3B8BFF", "#1664F6", "#1155DC"] as const,
  glossySky: ["#3B8BFF", "#1664F6", "#1155DC"] as const,
  glossyMidnight: ["#2B7BFF", "#1664F6", "#0E4FD0"] as const,
  glossyWhite: ["#FFFFFF", "#FAFCFF", "#F0F6FF"] as const,
  glossyCobalt: ["#2B7BFF", "#1664F6", "#0E4FD0"] as const,
  glossyIce: ["#FFFFFF", "#F4F8FF", "#E8F2FF"] as const,
  specularSheen: [
    "rgba(255,255,255,0.42)",
    "rgba(255,255,255,0.08)",
    "rgba(255,255,255,0)",
  ] as const,
} as const;

export const radius = {
  sm: 14,
  md: 20,
  lg: 24,
  xl: 28,
  xxl: 36,
  full: 9999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const shadows = {
  card: Platform.select({
    ios: {
      shadowColor: "#1664F6",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.06,
      shadowRadius: 24,
    },
    android: { elevation: 3 },
    default: {},
  }),
  raised: Platform.select({
    ios: {
      shadowColor: "#1664F6",
      shadowOffset: { width: 0, height: 14 },
      shadowOpacity: 0.11,
      shadowRadius: 28,
    },
    android: { elevation: 6 },
    default: {},
  }),
  blueGlow: Platform.select({
    ios: {
      shadowColor: "#1664F6",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.24,
      shadowRadius: 22,
    },
    android: { elevation: 7 },
    default: {},
  }),
  midnight: Platform.select({
    ios: {
      shadowColor: "#1664F6",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.22,
      shadowRadius: 20,
    },
    android: { elevation: 6 },
    default: {},
  }),
  floatingBar: Platform.select({
    ios: {
      shadowColor: "#1664F6",
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.1,
      shadowRadius: 26,
    },
    android: { elevation: 9 },
    default: {},
  }),
} as const;

export const fontFamily = {
  regular: "Poppins-Regular",
  medium: "Poppins-Medium",
  semiBold: "Poppins-SemiBold",
  bold: "Poppins-Bold",
} as const;

export const fontSize = {
  hero: 42,
  h1: 32,
  h2: 24,
  h3: 20,
  h4: 16,
  bodyLg: 16,
  bodyMd: 14,
  bodySm: 13,
  caption: 11,
} as const;

export const lineHeight = {
  hero: 48,
  h1: 38,
  h2: 31,
  h3: 26,
  h4: 22,
  bodyLg: 26,
  bodyMd: 22,
  bodySm: 21,
  caption: 15,
} as const;

export const fontWeight = {
  regular: "400",
  medium: "500",
  semiBold: "600",
  bold: "700",
} as const;

export const textStyles = {
  h1: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize.h1,
    fontWeight: fontWeight.bold,
    lineHeight: lineHeight.h1,
    color: colors.brand.ink,
  },
  h2: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.h2,
    fontWeight: fontWeight.semiBold,
    lineHeight: lineHeight.h2,
    color: colors.brand.ink,
  },
  h3: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.h3,
    fontWeight: fontWeight.semiBold,
    lineHeight: lineHeight.h3,
    color: colors.brand.ink,
  },
  h4: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.h4,
    fontWeight: fontWeight.medium,
    lineHeight: lineHeight.h4,
    color: colors.brand.ink,
  },
  bodyLg: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.bodyLg,
    fontWeight: fontWeight.regular,
    lineHeight: lineHeight.bodyLg,
    color: colors.brand.ink,
  },
  bodyMd: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.bodyMd,
    fontWeight: fontWeight.regular,
    lineHeight: lineHeight.bodyMd,
    color: colors.brand.ink,
  },
  bodySm: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.bodySm,
    fontWeight: fontWeight.regular,
    lineHeight: lineHeight.bodySm,
    color: colors.brand.slate,
  },
  caption: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.caption,
    fontWeight: fontWeight.regular,
    lineHeight: lineHeight.caption,
    color: colors.brand.slate,
  },
} as const;
