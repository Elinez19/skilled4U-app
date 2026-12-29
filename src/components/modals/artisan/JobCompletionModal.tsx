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
  onVerifyPin?: (pin: string) => Promise<void>;
  onSuccessCompletion: () => void;
}

export function JobCompletionModal({
  visible,
  clientName = "Aisha Bello",
  expectedPin,
  onClose,
  onVerifyPin,
  onSuccessCompletion,
}: JobCompletionModalProps) {
  const [pin, setPin] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const handleVerify = async () => {
    if (isVerifying) return;
    if (pin.length < 4) {
      setErrorMsg("Please enter all 4 digits from the client.");
      return;
    }

    setErrorMsg(null);
    setIsVerifying(true);
    try {
      if (onVerifyPin) {
        await onVerifyPin(pin);
      } else if (expectedPin && pin !== expectedPin) {
        throw new Error("Incorrect 4-digit Handshake PIN. Ask the client to double-check.");
      }

      Toast.show({
        type: "success",
        text1: "Job Completed!",
        text2: "Handshake PIN verified. Payment release unlocked.",
      });
      setPin("");
      onSuccessCompletion();
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Incorrect Handshake PIN. Please check with the client.";
      setErrorMsg(msg);
      Toast.show({
        type: "error",
        text1: "PIN Verification Failed",
        text2: msg,
      });
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <BaseBottomSheet
      visible={visible}
      onClose={() => {
        if (!isVerifying) {
          setErrorMsg(null);
          setPin("");
          onClose();
        }
      }}
      title="Verify Job Completion"
      subtitle={`Service for ${clientName}`}
      maxHeight="80%"
      footer={
        <GlossyButton
          title="Verify & Complete Job"
          variant="blue"
          size="md"
          loading={isVerifying}
          rightIcon="shield-checkmark-outline"
          disabled={pin.length < 4 || isVerifying}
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
                errorMsg ? styles.pinBoxError : null,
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
          setErrorMsg(null);
          const cleaned = text.replace(/[^0-9]/g, "");
          if (cleaned.length <= 4) setPin(cleaned);
        }}
        keyboardType="number-pad"
        maxLength={4}
        style={styles.hiddenInput}
      />

      {errorMsg ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={18} color="#DC2626" />
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      ) : null}

      <View style={styles.infoBox}>
        <Ionicons
          name="information-circle-outline"
          size={19}
          color={colors.brand.royal}
        />
        <Text style={styles.infoText}>
          This code is verified securely on the Skilled4U server and confirms
          the client inspected and approved the workmanship.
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
  pinBoxError: {
    borderColor: "#DC2626",
    backgroundColor: "#FEF2F2",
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
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
  },
  errorText: {
    flex: 1,
    marginLeft: 8,
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: "#B91C1C",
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
