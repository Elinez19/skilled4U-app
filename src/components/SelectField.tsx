import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, ViewStyle } from "react-native";
import { colors, shadows } from "../constants/theme";

interface SelectFieldProps {
  label?: string;
  labelSuffix?: string;
  placeholder: string;
  value: string;
  onPress: () => void;
  error?: string;
  className?: string;
  style?: ViewStyle;
  leftIcon?: keyof typeof Ionicons.glyphMap;
}

export function SelectField({
  label,
  labelSuffix,
  placeholder,
  value,
  onPress,
  error,
  className,
  style,
  leftIcon,
}: SelectFieldProps) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View className={`w-full mb-4 ${className || ""}`} style={style}>
      {label ? (
        <Text className="text-[13.5px] text-[#071A38] mb-1.5" style={{ fontFamily: "Poppins-SemiBold" }}>
          {label}
          {labelSuffix ? (
            <Text className="text-[#567299]" style={{ fontFamily: "Poppins-Regular" }}>
              {" "}
              {labelSuffix}
            </Text>
          ) : null}
        </Text>
      ) : null}

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => {
          setIsFocused(true);
          onPress();
          setTimeout(() => setIsFocused(false), 200);
        }}
        style={styles.shell}
        className={`flex-row items-center border rounded-2xl bg-white/95 px-4 h-14 ${
          error
            ? "border-error"
            : isFocused
              ? "border-[#1664F6] bg-[#EDF5FF]"
              : "border-[#D8E8FF]"
        }`}
      >
        {leftIcon ? (
          <Ionicons
            name={leftIcon}
            size={20}
            color={colors.brand.slate}
            style={{ marginRight: 10 }}
          />
        ) : null}

        <Text
          className={`flex-1 text-[15px] ${value ? "text-[#071A38]" : "text-[#89A3C4]"}`}
          style={{ fontFamily: "Poppins-Regular" }}
          numberOfLines={1}
        >
          {value || placeholder}
        </Text>

        <Ionicons name="chevron-down" size={19} color={colors.brand.royal} />
      </TouchableOpacity>

      {error ? <Text className="text-error body-sm mt-1">{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    ...shadows.card,
  },
});
