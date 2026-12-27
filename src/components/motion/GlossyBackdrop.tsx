import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, View, ViewStyle } from "react-native";

interface GlossyBackdropProps {
  variant?: "onboarding" | "app";
  /** @deprecated Background shapes removed; pure glossy gradient only. */
  animatedOrbs?: boolean;
  style?: ViewStyle;
}

// Pure glossy white-and-blue multi-stop gradient canvas with zero background shapes or orbs.
export function GlossyBackdrop({
  variant = "app",
  style,
}: GlossyBackdropProps) {
  const baseColors: [string, string, ...string[]] =
    variant === "onboarding"
      ? ["#BBD8FF", "#DCEBFF", "#F4F9FF", "#FFFFFF"]
      : ["#E4F0FF", "#F3F8FF", "#FFFFFF"];

  const sheenColors: [string, string, ...string[]] =
    variant === "onboarding"
      ? [
          "rgba(255, 255, 255, 0.55)",
          "rgba(56, 196, 255, 0.10)",
          "rgba(22, 100, 246, 0.08)",
          "rgba(255, 255, 255, 0.65)",
        ]
      : [
          "rgba(255, 255, 255, 0.45)",
          "rgba(22, 100, 246, 0.04)",
          "rgba(255, 255, 255, 0.5)",
        ];

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      {/* Primary vertical glossy blue-to-white gradient */}
      <LinearGradient
        colors={baseColors}
        locations={variant === "onboarding" ? [0, 0.34, 0.7, 1] : [0, 0.45, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Diagonal translucent specular gloss wash (pure color gradient, zero shapes) */}
      <LinearGradient
        colors={sheenColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
