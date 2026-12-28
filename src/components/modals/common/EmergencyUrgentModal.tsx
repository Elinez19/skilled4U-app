import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, shadows } from "../../../constants/theme";
import { useMarketplace } from "../../../context/MarketplaceContext";
import { ARTISANS } from "../../../data/artisans";
import { useDynamicIsland } from "../../../motion/DynamicIslandContext";
import { triggerSelectionHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { GlossyCheckbox, GlossyInput } from "../../motion/GlossyFormControls";
import { SlideToConfirm } from "../../motion/SlideToConfirm";
import { SpringBottomSheet } from "../../motion/SpringBottomSheet";

interface EmergencyUrgentModalProps {
  visible: boolean;
  onClose: () => void;
}

const EMERGENCIES = [
  {
    id: "pipe",
    title: "Burst Pipe / Major Leak",
    icon: "water" as const,
    eta: "10 mins",
    fee: "₦18,000",
  },
  {
    id: "power",
    title: "Power Outage / Sparking",
    icon: "flash" as const,
    eta: "12 mins",
    fee: "₦16,000",
  },
  {
    id: "lock",
    title: "Door Lockout / Security",
    icon: "key" as const,
    eta: "14 mins",
    fee: "₦15,000",
  },
  {
    id: "ac",
    title: "AC Electrical Trip",
    icon: "snow" as const,
    eta: "15 mins",
    fee: "₦17,000",
  },
];

export function EmergencyUrgentModal({
  visible,
  onClose,
}: EmergencyUrgentModalProps) {
  const { showIsland } = useDynamicIsland();
  const { createBooking, savedAddress } = useMarketplace();
  const [selectedId, setSelectedId] = useState("pipe");
  const [landmark, setLandmark] = useState("");
  const [callOnArrival, setCallOnArrival] = useState(true);

  const active =
    EMERGENCIES.find((e) => e.id === selectedId) ?? EMERGENCIES[0];

  return (
    <SpringBottomSheet
      visible={visible}
      onClose={onClose}
      title="24/7 Urgent Dispatch"
      subtitle="Priority nearest verified artisan"
      maxHeight="84%"
      footer={
        <SlideToConfirm
          label={`Slide for ${active.eta} dispatch`}
          variant="blue"
          icon="flash"
          onConfirm={() => {
            const feeNum =
              parseInt(active.fee.replace(/[^0-9]/g, ""), 10) || 18000;
            createBooking({
              artisanId: ARTISANS[0].id,
              service: active.title,
              artisanName: ARTISANS[0].name,
              artisanTrade: ARTISANS[0].trade,
              dateTime: `Urgent • ETA ${active.eta}`,
              priceNumeric: feeNum,
              address: savedAddress,
              notes: landmark.trim() || undefined,
              paymentMethod: "wallet",
            });
            onClose();
            showIsland({
              title: "Priority Pro Dispatched!",
              subtitle: `${active.title} • ETA ${active.eta}`,
              badgeText: active.fee,
              tone: "reward",
            });
            router.push(`/booking-tracking/${ARTISANS[0].id}` as any);
          }}
        />
      }
    >
      <View style={styles.list}>
        {EMERGENCIES.map((item) => {
          const isSelected = item.id === selectedId;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                triggerSelectionHaptic();
                playMotionSound("tick");
                setSelectedId(item.id);
              }}
              style={[styles.row, isSelected && styles.rowActive]}
            >
              <View
                style={[
                  styles.iconBox,
                  isSelected && { backgroundColor: colors.brand.royal },
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={19}
                  color={isSelected ? "#FFFFFF" : colors.brand.royal}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{item.title}</Text>
                <Text style={styles.rowSub}>Priority ETA: {item.eta}</Text>
              </View>
              <Text style={styles.feeText}>{item.fee}</Text>
            </Pressable>
          );
        })}
      </View>

      <GlossyInput
        label="Nearest Landmark / Gate Info"
        optionalTag="(Optional)"
        leftIcon="location-outline"
        value={landmark}
        onChangeText={setLandmark}
        placeholder="e.g. Blue gate beside pharmacy, Estate Pass #4"
        containerStyle={{ marginTop: 14 }}
      />

      <GlossyCheckbox
        label="Call me immediately once artisan is dispatched"
        checked={callOnArrival}
        onToggle={setCallOnArrival}
      />
    </SpringBottomSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 14,
    ...shadows.card,
  },
  rowActive: {
    backgroundColor: "#F2F7FF",
    borderColor: colors.brand.royal,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 15,
    borderCurve: "continuous",
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  rowTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
  },
  rowSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  feeText: {
    fontFamily: "Poppins-Bold",
    fontSize: 13.5,
    color: colors.brand.royal,
    fontVariant: ["tabular-nums"],
  },
});
