import { InstantDispatchModal } from "@/components/modals";
import { FloatingGlassTabBar } from "@/components/motion";
import { Tabs } from "expo-router";
import React, { useState } from "react";

export default function TabsLayout() {
  const [showDispatchModal, setShowDispatchModal] = useState(false);

  return (
    <>
      <Tabs
        tabBar={(props) => (
          <FloatingGlassTabBar
            {...props}
            onCenterPress={() => setShowDispatchModal(true)}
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

      <InstantDispatchModal
        visible={showDispatchModal}
        onClose={() => setShowDispatchModal(false)}
      />
    </>
  );
}
