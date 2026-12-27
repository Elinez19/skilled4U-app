import React, { useEffect, useState } from "react";
import { Image, StyleSheet, Text, TextInput, View } from "react-native";
import { colors } from "../../../constants/theme";
import { useMarketplace } from "../../../context/MarketplaceContext";
import { Artisan } from "../../../data/artisans";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossySelectDropdown } from "../../motion/GlossyDropdownAction";
import { BookingCalendar } from "../../ui/BookingCalendar";
import { AddressSelectionModal } from "../common/AddressSelectionModal";
import { BaseBottomSheet } from "../common/BaseBottomSheet";

export interface BookingScheduleData {
  artisan: Artisan;
  dateISO: string;
  dateLabel: string;
  timeSlot: string;
  address: string;
  notes: string;
}

interface ScheduleBookingModalProps {
  visible: boolean;
  artisan: Artisan | null;
  defaultAddress?: string;
  onClose: () => void;
  onProceedToSummary: (data: BookingScheduleData) => void;
}

const TIME_DROPDOWN_OPTIONS = [
  {
    id: "Express (Next 15 mins)",
    label: "Express Dispatch (15 mins)",
    subtitle: "Immediate priority arrival",
    icon: "flash-outline" as const,
  },
  {
    id: "10:00 AM",
    label: "Morning Slot • 10:00 AM",
    subtitle: "Between 10:00 AM – 12:00 PM",
    icon: "sunny-outline" as const,
  },
  {
    id: "1:00 PM",
    label: "Midday Slot • 1:00 PM",
    subtitle: "Between 1:00 PM – 3:00 PM",
    icon: "time-outline" as const,
  },
  {
    id: "4:00 PM",
    label: "Evening Slot • 4:00 PM",
    subtitle: "Between 4:00 PM – 6:00 PM",
    icon: "partly-sunny-outline" as const,
  },
];

export function ScheduleBookingModal({
  visible,
  artisan,
  defaultAddress,
  onClose,
  onProceedToSummary,
}: ScheduleBookingModalProps) {
  const { savedAddress } = useMarketplace();
  const todayISO = new Date().toISOString().split("T")[0];
  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const [selectedDateISO, setSelectedDateISO] = useState(todayISO);
  const [selectedDateFormatted, setSelectedDateFormatted] =
    useState(todayLabel);
  const [selectedTime, setSelectedTime] = useState("Express (Next 15 mins)");
  const [addressChoice, setAddressChoice] = useState("primary");
  const [customAddress, setCustomAddress] = useState(
    defaultAddress || savedAddress
  );
  const [notes, setNotes] = useState("");
  const [showAddressPicker, setShowAddressPicker] = useState(false);

  useEffect(() => {
    setCustomAddress(defaultAddress || savedAddress);
  }, [defaultAddress, savedAddress]);

  if (!artisan) return null;

  const resolvedAddress =
    addressChoice === "office"
      ? "Plot 44, Maitama Business District, Abuja"
      : customAddress || savedAddress;

  return (
    <BaseBottomSheet
      visible={visible}
      onClose={onClose}
      title="Schedule Service"
      subtitle={`Booking ${artisan.name} (${artisan.trade})`}
      scrollable
      maxHeight="90%"
    >
      {/* Artisan Mini Header */}
      <View style={styles.proMiniCard}>
        <Image
          source={artisan.avatarSource}
          style={styles.proAvatar}
          resizeMode="cover"
        />
        <View className="flex-1 ml-3">
          <Text style={styles.proName}>{artisan.name}</Text>
          <Text style={styles.proSub}>
            {artisan.trade} • ★ {artisan.rating} • From {artisan.hourlyRate}
          </Text>
        </View>
      </View>

      {/* Date Picker */}
      <Text style={styles.sectionLabel}>Select Date</Text>
      <BookingCalendar
        selectedDate={selectedDateISO}
        onSelectDate={(iso, formatted) => {
          setSelectedDateISO(iso);
          setSelectedDateFormatted(formatted);
        }}
        initialMode="strip"
      />

      {/* Dropdown 1: Arrival Window */}
      <GlossySelectDropdown
        label="Arrival Window"
        selectedId={selectedTime}
        onSelect={setSelectedTime}
        options={TIME_DROPDOWN_OPTIONS}
      />

      {/* Dropdown 2: Service Address */}
      <GlossySelectDropdown
        label="Service Location"
        selectedId={addressChoice}
        onSelect={(val) => {
          if (val === "pick") {
            setShowAddressPicker(true);
          } else {
            setAddressChoice(val);
          }
        }}
        options={[
          {
            id: "primary",
            label: "Primary Address",
            subtitle: customAddress || savedAddress,
            icon: "home-outline",
          },
          {
            id: "office",
            label: "Office / Secondary",
            subtitle: "Plot 44, Maitama Business District, Abuja",
            icon: "business-outline",
          },
          {
            id: "pick",
            label: "Choose on Map...",
            subtitle: "Open Address Book & Live Map",
            icon: "map-outline",
          },
        ]}
      />

      {/* Additional Notes */}
      <Text style={styles.sectionLabel}>Job Notes (Optional)</Text>
      <TextInput
        value={notes}
        onChangeText={setNotes}
        placeholder="Describe the issue (e.g., leaking pipe under kitchen sink)"
        placeholderTextColor="#7C9BC7"
        multiline
        numberOfLines={2}
        style={styles.notesInput}
      />

      <GlossyButton
        title="Review Booking & Escrow"
        variant="blue"
        size="md"
        rightIcon="chevron-forward"
        onPress={() =>
          onProceedToSummary({
            artisan,
            dateISO: selectedDateISO,
            dateLabel: selectedDateFormatted,
            timeSlot: selectedTime,
            address: resolvedAddress,
            notes: notes.trim(),
          })
        }
      />

      <AddressSelectionModal
        visible={showAddressPicker}
        role="customer"
        titleOverride="Select Booking Address"
        primaryButtonLabel="Use This Address"
        onClose={() => setShowAddressPicker(false)}
        onAddressConfirmed={(addr) => {
          setCustomAddress(addr.address);
          setAddressChoice("primary");
          setShowAddressPicker(false);
        }}
      />
    </BaseBottomSheet>
  );
}

const styles = StyleSheet.create({
  proMiniCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand.iceTint,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 12,
    marginBottom: 14,
  },
  proAvatar: {
    width: 44,
    height: 44,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  proName: {
    fontFamily: "Poppins-Bold",
    fontSize: 14.5,
    color: colors.brand.ink,
  },
  proSub: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: colors.brand.slate,
  },
  sectionLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
    marginBottom: 8,
  },
  notesInput: {
    backgroundColor: "#F6FAFF",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    borderRadius: 18,
    padding: 13,
    height: 66,
    textAlignVertical: "top",
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.ink,
    marginBottom: 18,
  },
});
