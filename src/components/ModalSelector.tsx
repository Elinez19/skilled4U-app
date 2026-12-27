import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { FlatList, Text, TextInput, TouchableOpacity, View } from "react-native";
import { colors } from "../constants/theme";
import { SpringBottomSheet } from "./motion/SpringBottomSheet";

interface Option {
  label: string;
  value: string;
  subLabel?: string;
}

interface ModalSelectorProps {
  visible: boolean;
  onClose: () => void;
  options: Option[];
  onSelect: (value: string) => void;
  title: string;
  searchPlaceholder?: string;
  iconName?: keyof typeof Ionicons.glyphMap;
}

export function ModalSelector({
  visible,
  onClose,
  options,
  onSelect,
  title,
  searchPlaceholder = "Search...",
  iconName = "location-outline",
}: ModalSelectorProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredOptions = options.filter(
    (option) =>
      option.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (option.subLabel &&
        option.subLabel.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <SpringBottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      maxHeight="78%"
    >
      <View className="flex-row items-center border border-[#D8E8FF] rounded-full px-4 h-12 bg-[#F2F7FF] mb-3">
        <Ionicons name="search" size={18} color={colors.brand.slate} />
        <TextInput
          className="flex-1 ml-2.5 text-[14.5px] text-[#071A38] h-full"
          placeholder={searchPlaceholder}
          placeholderTextColor="#89A3C4"
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={{ fontFamily: "Poppins-Regular" }}
        />
      </View>

      <FlatList
        data={filteredOptions}
        keyExtractor={(item) => item.value}
        style={{ maxHeight: 360 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              onSelect(item.value);
              onClose();
              setSearchQuery("");
            }}
            className="flex-row items-center py-3.5 px-2 border-b border-[#EEF4FC]"
          >
            <View className="w-10 h-10 rounded-full bg-[#EDF5FF] border border-[#D8E8FF] items-center justify-center mr-3.5">
              <Ionicons name={iconName} size={18} color={colors.brand.royal} />
            </View>
            <Text
              className="text-[14.5px] flex-1 text-[#071A38]"
              style={{ fontFamily: "Poppins-Medium" }}
            >
              {item.label}
            </Text>
            {item.subLabel ? (
              <Text
                className="text-[13.5px] text-[#1664F6]"
                style={{ fontFamily: "Poppins-SemiBold" }}
              >
                {item.subLabel}
              </Text>
            ) : null}
          </TouchableOpacity>
        )}
        ListEmptyComponent={() => (
          <View className="py-8 items-center">
            <Text
              className="text-[14px] text-[#567299]"
              style={{ fontFamily: "Poppins-Regular" }}
            >
              No results found
            </Text>
          </View>
        )}
      />
    </SpringBottomSheet>
  );
}
