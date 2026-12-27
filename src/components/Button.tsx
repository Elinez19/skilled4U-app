import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleProp, ViewStyle } from "react-native";
import { GlossyButton, GlossyButtonVariant } from "./motion/GlossyButton";

interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: "primary" | "midnight" | "secondary" | "outline" | "text";
  isLoading?: boolean;
  disabled?: boolean;
  className?: string;
  style?: StyleProp<ViewStyle>;
  rightIcon?: keyof typeof Ionicons.glyphMap;
  leftIcon?: keyof typeof Ionicons.glyphMap;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  isLoading = false,
  disabled = false,
  className,
  style,
  rightIcon,
  leftIcon,
}: ButtonProps) {
  const mappedVariant: GlossyButtonVariant =
    variant === "midnight" || variant === "primary"
      ? "blue"
      : variant === "secondary"
        ? "whiteBlue"
        : variant === "outline"
          ? "whiteBlue"
          : "ghost";

  return (
    <GlossyButton
      title={title}
      onPress={onPress}
      variant={mappedVariant}
      loading={isLoading}
      disabled={disabled}
      className={className}
      style={style}
      rightIcon={rightIcon}
      leftIcon={leftIcon}
    />
  );
}
