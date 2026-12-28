import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { GlossyBackdrop } from "../components/motion";
import { colors } from "../constants/theme";
import { useBookingFlow } from "../context/BookingFlowContext";
import { useMarketplace } from "../context/MarketplaceContext";
import { ARTISANS } from "../data/artisans";

// Legacy /schedule-appointment deep-link bridge → routes seamlessly into the connected /booking flow.
export default function ScheduleAppointmentBridgeScreen() {
  const router = useRouter();
  const { artisans } = useMarketplace();
  const { startBooking } = useBookingFlow();
  const params = useLocalSearchParams<{
    artisanId?: string;
    artisanName?: string;
    artisanTrade?: string;
  }>();

  useEffect(() => {
    const pool = artisans.length > 0 ? artisans : ARTISANS;
    const matchedArtisan =
      pool.find(
        (a) =>
          a.id === params.artisanId ||
          a.name.toLowerCase() === (params.artisanName || "").toLowerCase()
      ) || pool[0];

    startBooking(matchedArtisan, { mode: "scheduled" });
    router.replace("/booking" as any);
  }, [artisans, params.artisanId, params.artisanName, router, startBooking]);

  return (
    <View style={styles.root}>
      <GlossyBackdrop variant="app" />
      <ActivityIndicator size="large" color={colors.brand.royal} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F4F9FF",
  },
});
