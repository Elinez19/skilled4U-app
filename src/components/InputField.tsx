import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, View } from "react-native";
import { colors, shadows } from "../constants/theme";

interface InputFieldProps extends TextInputProps {
  label?: string;
  error?: string;
  leftIcon?: keyof typeof Ionicons.glyphMap;
}

export function InputField({
  label,
  error,
  secureTextEntry,
  leftIcon,
  className,
  ...props
}: InputFieldProps) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(!secureTextEntry);
  const [isFocused, setIsFocused] = useState(false);

  const isPassword = secureTextEntry !== undefined;

  return (
    <View className={`w-full mb-4 ${className || ""}`}>
      {label ? (
        <Text
          className="text-[13.5px] text-[#071A38] mb-1.5"
          style={{ fontFamily: "Poppins-SemiBold" }}
        >
          {label}
        </Text>
      ) : null}

      <View
        style={[styles.inputShell, isFocused && styles.inputShellFocused]}
        className={`flex-row items-center border rounded-2xl px-4 h-14 ${
          error
            ? "border-[#DC2626] bg-[#FEF2F2]"
            : isFocused
              ? "border-[#1664F6] bg-white"
              : "border-[#D8E8FF] bg-white/95"
        }`}
      >
        {leftIcon ? (
          <Ionicons
            name={leftIcon}
            size={20}
            color={isFocused ? colors.brand.royal : colors.brand.slate}
            style={{ marginRight: 10 }}
          />
        ) : null}

        <TextInput
          className="flex-1 text-[15px] text-[#071A38] h-full"
          style={{ fontFamily: "Poppins-Regular" }}
          placeholderTextColor="#89A3C4"
          secureTextEntry={isPassword && !isPasswordVisible}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          {...props}
        />

        {isPassword ? (
          <TouchableOpacity
            onPress={() => setIsPasswordVisible(!isPasswordVisible)}
            className="ml-2 p-1.5"
          >
            <Ionicons
              name={isPasswordVisible ? "eye-off-outline" : "eye-outline"}
              size={20}
              color={colors.brand.slate}
            />
          </TouchableOpacity>
        ) : null}
      </View>

      {error ? (
        <Text
          className="text-[12px] text-[#DC2626] mt-1 ml-1"
          style={{ fontFamily: "Poppins-Medium" }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  inputShell: {
    ...shadows.card,
  },
  inputShellFocused: {
    ...shadows.raised,
  },
});
