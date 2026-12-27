import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { GlossyBackdrop, SlideToConfirm } from "../components/motion";
import { BookingCalendar } from "../components/ui/BookingCalendar";
import { useMarketplace } from "../context/MarketplaceContext";
import { ARTISANS } from "../data/artisans";
import { parseHourlyRate } from "../lib/mappers";
import { useDynamicIsland } from "../motion/DynamicIslandContext";

const TIME_SLOTS = [
  "9:00 AM",
  "10:00 AM",
  "11:00 AM",
  "12:00 PM",
  "1:00 PM",
  "2:00 PM",
  "3:00 PM",
  "4:00 PM",
];

export default function BookServiceScreen() {
  const { showIsland } = useDynamicIsland();
  const { artisans, savedAddress, createBookingAsync } = useMarketplace();
  const params = useLocalSearchParams<{
    artisanId?: string;
    artisanName?: string;
    artisanTrade?: string;
  }>();

  const pool = artisans.length > 0 ? artisans : ARTISANS;
  const matchedArtisan =
    pool.find(
      (a) =>
        a.id === params.artisanId ||
        a.name.toLowerCase() === (params.artisanName || "").toLowerCase()
    ) || pool[0];

  const todayISO = new Date().toISOString().split("T")[0];
  const todayFormatted = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const [selectedDateString, setSelectedDateString] = useState(todayISO);
  const [formattedDate, setFormattedDate] = useState(todayFormatted);
  const [selectedTime, setSelectedTime] = useState("11:00 AM");
  const [serviceAddress, setServiceAddress] = useState(
    savedAddress || "12 Freedom Street, Abuja"
  );
  const [additionalDetails, setAdditionalDetails] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const loadSavedAddress = async () => {
        try {
          const raw = await AsyncStorage.getItem("skilled4u_selected_location");
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed.address) {
              setServiceAddress(parsed.address);
            }
          }
        } catch {
          // ignore
        }
      };
      loadSavedAddress();
    }, [])
  );

  const handleConfirmBooking = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const created = await createBookingAsync({
        artisanId: matchedArtisan.id,
        categoryId: matchedArtisan.categoryId || null,
        service:
          matchedArtisan.trade === "Plumber"
            ? "Plumbing Repair"
            : matchedArtisan.trade,
        artisanName: matchedArtisan.name,
        artisanTrade: matchedArtisan.trade,
        dateTime: `${formattedDate} • ${selectedTime}`,
        scheduledDate: selectedDateString,
        scheduledTime: selectedTime,
        priceNumeric: parseHourlyRate(matchedArtisan.hourlyRate, 15000),
        address: serviceAddress.trim() || savedAddress || "Abuja",
        notes: additionalDetails.trim(),
      });

      Toast.show({
        type: "success",
        text1: "Booking Confirmed!",
        text2: `${matchedArtisan.name} • ${created.price}`,
      });
      showIsland({
        title: "Booking Confirmed!",
        subtitle: `${matchedArtisan.name} • ${formattedDate} ${selectedTime}`,
        tone: "success",
      });

      router.replace("/(tabs)/jobs?view=tracking");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not create booking. Please try again.";
      Toast.show({
        type: "error",
        text1: "Booking Failed",
        text2: msg,
      });
      showIsland({
        title: "Booking Failed",
        subtitle: msg,
        tone: "warning",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GlossyBackdrop variant="app" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Top Header */}
        <View className="flex-row items-center px-5 pt-2 pb-3">
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-white border border-[#D6ECFA] items-center justify-center mr-3"
          >
            <Ionicons name="arrow-back" size={20} color="#003B73" />
          </TouchableOpacity>
          <Text
            className="text-[20px] text-[#003B73]"
            style={{ fontFamily: "Poppins-Bold" }}
          >
            Book Service
          </Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Artisan Card */}
          <View
            style={styles.cardShadow}
            className="bg-white rounded-2xl p-3.5 mb-5 border border-[#DCEFFB] flex-row items-center"
          >
            <View className="w-14 h-14 rounded-full overflow-hidden bg-primary-50 border border-[#B8E2F8]">
              <Image
                source={matchedArtisan.avatarSource}
                className="w-full h-full"
                resizeMode="cover"
              />
            </View>
            <View className="ml-3.5 flex-1">
              <Text
                className="text-[16px] text-[#003B73]"
                style={{ fontFamily: "Poppins-Bold" }}
              >
                {matchedArtisan.name}
              </Text>
              <Text
                className="text-[13px] text-[#5B7C99] mt-0.5"
                style={{ fontFamily: "Poppins-Regular" }}
              >
                {matchedArtisan.trade}
              </Text>
            </View>
          </View>

          {/* Select Date & Time */}
          <Text
            className="text-[15.5px] text-[#003B73] mb-2.5"
            style={{ fontFamily: "Poppins-Bold" }}
          >
            Select Date & Time
          </Text>

          {/* Interactive React Native Calendars Component */}
          <BookingCalendar
            selectedDate={selectedDateString}
            onSelectDate={(iso, formatted) => {
              setSelectedDateString(iso);
              setFormattedDate(formatted);
            }}
            initialMode="month"
          />

          {/* Time Slots Grid */}
          <View className="flex-row flex-wrap justify-between mb-4">
            {TIME_SLOTS.map((slot) => {
              const isSelected = selectedTime === slot;
              return (
                <TouchableOpacity
                  key={slot}
                  activeOpacity={0.8}
                  onPress={() => setSelectedTime(slot)}
                  style={styles.timePill}
                  className={`py-2.5 rounded-xl items-center justify-center mb-2.5 border ${
                    isSelected
                      ? "bg-primary border-primary"
                      : "bg-white border-[#DCEFFB]"
                  }`}
                >
                  <Text
                    className={`text-[12.5px] ${
                      isSelected ? "text-white" : "text-[#003B73]"
                    }`}
                    style={{
                      fontFamily: isSelected
                        ? "Poppins-SemiBold"
                        : "Poppins-Medium",
                    }}
                  >
                    {slot}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Service Address */}
          <Text
            className="text-[15.5px] text-[#003B73] mb-2"
            style={{ fontFamily: "Poppins-Bold" }}
          >
            Service Address
          </Text>

          <View
            style={styles.cardShadow}
            className="bg-white rounded-2xl px-4 py-3.5 mb-4 border border-[#DCEFFB] flex-row items-center justify-between"
          >
            <View className="flex-row items-center flex-1 mr-3">
              <Ionicons name="location" size={18} color="#0099DF" />
              <Text
                className="text-[13.5px] text-[#003B73] ml-2.5 flex-1"
                style={{ fontFamily: "Poppins-Medium" }}
                numberOfLines={1}
              >
                {serviceAddress}
              </Text>
            </View>
            <TouchableOpacity onPress={() => router.push("/address-book/add")}>
              <Text
                className="text-[13px] text-[#00A8E8]"
                style={{ fontFamily: "Poppins-SemiBold" }}
              >
                Change
              </Text>
            </TouchableOpacity>
          </View>

          {/* Additional Details (Optional) */}
          <Text
            className="text-[15px] text-[#003B73] mb-2"
            style={{ fontFamily: "Poppins-Bold" }}
          >
            Additional Details{" "}
            <Text
              className="text-[13px] text-[#7A9BB8]"
              style={{ fontFamily: "Poppins-Regular" }}
            >
              (Optional)
            </Text>
          </Text>

          <View
            style={styles.cardShadow}
            className="bg-white rounded-2xl p-3.5 mb-5 border border-[#DCEFFB]"
          >
            <TextInput
              value={additionalDetails}
              onChangeText={setAdditionalDetails}
              placeholder="e.g. broken pipe, kitchen sink, etc."
              placeholderTextColor="#94B2CC"
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              className="text-[13.5px] text-[#003B73] min-h-18"
              style={{ fontFamily: "Poppins-Regular" }}
            />
          </View>

          {/* Bottom Total Estimate & Confirm Booking Card */}
          <View
            style={styles.cardShadow}
            className="bg-white rounded-2xl p-4 border border-[#DCEFFB]"
          >
            <Text
              className="text-[12px] text-[#5B7C99]"
              style={{ fontFamily: "Poppins-Regular" }}
            >
              Total Estimate
            </Text>
            <Text
              className="text-[22px] text-[#003B73] mb-3.5"
              style={{ fontFamily: "Poppins-Bold" }}
            >
              {matchedArtisan.hourlyRate || "₦15,000"}
            </Text>

            <SlideToConfirm
              label="Slide to confirm booking"
              loadingLabel="Confirming..."
              status={isSubmitting ? "loading" : "idle"}
              onConfirm={handleConfirmBooking}
              variant="blue"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 36,
  },
  timePill: {
    width: "31.5%",
  },
  cardShadow: {
    ...Platform.select({
      ios: {
        shadowColor: "#1664F6",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.08,
        shadowRadius: 14,
      },
      android: {
        elevation: 3,
      },
    }),
  },
});
