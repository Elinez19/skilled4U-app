import { Stack } from "expo-router";
import React from "react";

export default function BookingStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        gestureEnabled: true,
        contentStyle: { backgroundColor: "#F4F9FF" },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="summary" />
      <Stack.Screen
        name="confirmation"
        options={{
          animation: "fade_from_bottom",
          gestureEnabled: false,
        }}
      />
      <Stack.Screen
        name="instant-dispatch"
        options={{
          animation: "slide_from_bottom",
        }}
      />
      <Stack.Screen
        name="rate"
        options={{
          animation: "slide_from_bottom",
        }}
      />
    </Stack>
  );
}
