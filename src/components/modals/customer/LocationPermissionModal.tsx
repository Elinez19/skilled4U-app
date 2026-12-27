import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { BaseBottomSheet } from "../common/BaseBottomSheet";
import { GlossyButton } from "../../motion/GlossyButton";

interface LocationPermissionModalProps {
  visible: boolean;
  onRequestPermission: () => void;
  onSkip: () => void;
}

export function LocationPermissionModal({
  visible,
  onRequestPermission,
  onSkip,
}: LocationPermissionModalProps) {
  return (
    <BaseBottomSheet
      visible={visible}
      onClose={onSkip}
      maxHeight="55%"
      showHandle
    >
      <View className="items-center px-4 pt-2 pb-6">
        <View className="w-16 h-16 bg-[#E6F7FF] rounded-full items-center justify-center mb-4 border border-[#B8E2F8]">
          <Ionicons name="location" size={32} color="#00A8E8" />
        </View>

        <Text
          className="text-[20px] text-[#003B73] mb-2 text-center"
          style={{ fontFamily: "Poppins-Bold" }}
        >
          Enable Location
        </Text>

        <Text
          className="text-[13.5px] text-[#5B7C99] text-center mb-7 px-2"
          style={{ fontFamily: "Poppins-Regular", lineHeight: 20 }}
        >
          We need your location to show you the best verified artisans and services
          available in your area.
        </Text>

        <GlossyButton
          title="Allow Location Access"
          variant="blue"
          size="md"
          onPress={onRequestPermission}
          style={{ marginBottom: 10 }}
        />

        <GlossyButton
          title="Not Now"
          variant="whiteBlue"
          size="md"
          onPress={onSkip}
        />
      </View>
    </BaseBottomSheet>
  );
}

