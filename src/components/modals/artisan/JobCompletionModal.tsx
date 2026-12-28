import { Ionicons } from "@expo/vector-icons";
import React, { useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { colors, shadows } from "../../../constants/theme";
import { GlossyButton } from "../../motion/GlossyButton";
import { BaseBottomSheet } from "../common/BaseBottomSheet";

interface JobCompletionModalProps {
  visible: boolean;
  jobTitle?: string;
  clientName?: string;
  expectedPin?: string;
  onClose: () => void;
  onSuccessCompletion: () => void;
}

export function JobCompletionModal({
  visible,
  clientName = "Aisha Bello",
  onClose,
  onSuccessCompletion,
}: JobCompletionModalProps) {
  const [pin, setPin] = useState("");
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const handleVerify = () => {
    if (pin.length < 4) {
      Toast.show({
        type: "error",
        text1: "Incomplete Code",
        text2: "Please enter all 4 digits from the client.",
      });
      return;
    }

    Toast.show({
      type: "success",
      text1: "Job Completed!",
      text2: "Escrow payment has been released to your Artisan Wallet.",
    });
    setPin("");
    onSuccessCompletion();
    onClose();
  };

  return (
    <BaseBottomSheet
      visible={visible}
      onClose={onClose}
      title="Verify Job Completion"
      subtitle={`Service for ${clientName}`}
      maxHeight="80%"
      footer={
        <GlossyButton
          title="Verify & Release Payment"
          variant="blue"
          size="md"
          rightIcon="shield-checkmark-outline"
          disabled={pin.length < 4}
          onPress={handleVerify}
        />
      }
    >
      <View style={styles.centerHero}>
        <View style={styles.shieldCircle}>
          <Ionicons
            name="shield-checkmark"
            size={32}
            color={colors.brand.royal}
          />
        </View>
        <Text style={styles.heroTitle}>Enter Client Completion Code</Text>
        <Text style={styles.heroSub}>
          Ask {clientName} for the 4-digit security code displayed on their live
          booking tracking screen.
        </Text>
      </View>

      {/* 4 Digit Boxes */}
      <Pressable
        onPress={() => inputRef.current?.focus()}
        style={styles.pinRow}
      >
        {[0, 1, 2, 3].map((idx) => {
          const digit = pin[idx] || "";
          const isCurrent = pin.length === idx;
          return (
            <View
              key={idx}
              style={[
                styles.pinBox,
                (digit || isCurrent) && styles.pinBoxActive,
              ]}
            >
              <Text style={styles.pinDigit}>{digit}</Text>
            </View>
          );
        })}
      </Pressable>

      <TextInput
        ref={inputRef}
        value={pin}
        onChangeText={(text) => {
          const cleaned = text.replace(/[^0-9]/g, "");
          if (cleaned.length <= 4) setPin(cleaned);
        }}
        keyboardType="number-pad"
        maxLength={4}
        style={styles.hiddenInput}
      />

      <View style={styles.infoBox}>
        <Ionicons
          name="information-circle-outline"
          size={19}
          color={colors.brand.royal}
        />
        <Text style={styles.infoText}>
          Entering this code confirms the client has inspected and approved the
          workmanship.
        </Text>
      </View>
    </BaseBottomSheet>
  );
}

const styles = StyleSheet.create({
  centerHero: {
    alignItems: "center",
    marginVertical: 8,
  },
  shieldCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1.5,
    borderColor: colors.brand.royal,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    ...shadows.card,
  },
  heroTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 16.5,
    color: colors.brand.ink,
    textAlign: "center",
  },
  heroSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.brand.slate,
    textAlign: "center",
    maxWidth: "88%",
    marginTop: 4,
  },
  pinRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
    marginVertical: 20,
  },
  pinBox: {
    width: 58,
    height: 60,
    borderRadius: 20,
    borderCurve: "continuous",
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  pinBoxActive: {
    backgroundColor: colors.brand.iceTint,
    borderColor: colors.brand.royal,
  },
  pinDigit: {
    fontFamily: "Poppins-Bold",
    fontSize: 24,
    color: colors.brand.ink,
    fontVariant: ["tabular-nums"],
  },
  hiddenInput: {
    opacity: 0,
    height: 0,
    width: 0,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    borderRadius: 18,
    borderCurve: "continuous",
    padding: 13,
  },
  infoText: {
    flex: 1,
    marginLeft: 9,
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    lineHeight: 17.5,
    color: colors.brand.slate,
  },
});
