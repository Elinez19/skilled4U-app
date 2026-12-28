import { FloatingGlassTabBar } from "@/components/motion";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useChatRealtimeStream, useUnreadChatCount } from "@/hooks/useChat";
import { Tabs, useRouter } from "expo-router";
import React from "react";

export default function TabsLayout() {
  const router = useRouter();
  const {
    role,
    isAuthenticated,
    isArtisanVerified,
    artisanProfile,
    openPendingApprovalModal,
  } = useMarketplace();

  useChatRealtimeStream({ enabled: isAuthenticated });
  const unreadChatCount = useUnreadChatCount(isAuthenticated);

  const isArtisan = role === "artisan";
  const isArtisanLocked = isArtisan && isAuthenticated && !isArtisanVerified;
  const isArtisanOnline =
    isArtisan &&
    isArtisanVerified &&
    Boolean(artisanProfile?.isOnline);

  return (
    <Tabs
      tabBar={(props) => (
        <FloatingGlassTabBar
          {...props}
          centerIcon={
            isArtisanLocked
              ? "lock-closed-outline"
              : isArtisan
                ? "radio-outline"
                : "scan-outline"
          }
          centerLabel={
            isArtisanLocked
              ? "Pending Admin Approval"
              : isArtisan
                ? "Live Job Radar"
                : "Instant Pro Dispatch"
          }
          centerIndicatorActive={isArtisanOnline}
          unreadChatCount={unreadChatCount}
          onCenterPress={() => {
            if (isArtisanLocked) {
              openPendingApprovalModal(
                "Live Job Radar is locked until an admin approves your artisan application."
              );
              return;
            }
            router.push(
              (isArtisan ? "/job-radar" : "/booking/instant-dispatch") as any
            );
          }}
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
