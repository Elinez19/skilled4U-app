import { FloatingGlassTabBar } from "@/components/motion";
import { Tabs, useRouter } from "expo-router";
import React from "react";

export default function TabsLayout() {
  const router = useRouter();

  return (
    <Tabs
      tabBar={(props) => (
        <FloatingGlassTabBar
          {...props}
          onCenterPress={() => router.push("/booking/instant-dispatch" as any)}
        />
      )}
      screenOptions={{
        headerShown: false,
        animation: "none",
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="jobs" options={{ title: "Bookings" }} />
      <Tabs.Screen name="market" options={{ title: "Wallet" }} />
      <Tabs.Screen name="support" options={{ title: "Chats" }} />
      <Tabs.Screen name="account" options={{ title: "Profile" }} />
    </Tabs>
  );
}
