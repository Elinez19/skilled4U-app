import {
  NotificationDetailModal,
  NotificationPreferencesModal,
} from "@/components/modals";
import { GlossyBackdrop, GlossyCard } from "@/components/motion";
import { colors, shadows } from "@/constants/theme";
import { AppNotification, useMarketplace } from "@/context/MarketplaceContext";
import { ARTISANS } from "@/data/artisans";
import { useDynamicIsland } from "@/motion/DynamicIslandContext";
import { triggerLightHaptic, triggerSelectionHaptic } from "@/motion/haptics";
import { playMotionSound } from "@/motion/sounds";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type NotifCategory = "All" | "Bookings" | "Payments" | "Messages" | "Offers";

export default function NotificationsCenterScreen() {
  const router = useRouter();
  const { showIsland } = useDynamicIsland();
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    dismissNotification,
    triggerLiveAlert,
    activeBooking,
  } = useMarketplace();

  const [filter, setFilter] = useState<NotifCategory>("All");
  const [selectedNotif, setSelectedNotif] = useState<AppNotification | null>(
    null
  );
  const [showPrefs, setShowPrefs] = useState(false);

  const visibleItems =
    filter === "All"
      ? notifications
      : notifications.filter((i) => i.category === filter);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <GlossyBackdrop variant="app" />

      <View style={styles.header}>
        <View className="flex-row items-center flex-1 mr-2">
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              playMotionSound("tap");
              router.back();
            }}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
          </Pressable>

          <Text style={[styles.title, { marginLeft: 12 }]} numberOfLines={1}>
            Activity
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => {
              playMotionSound("confirm");
              markAllNotificationsRead();
              showIsland({
                title: "All Caught Up",
                subtitle: "Notifications marked as read",
                tone: "success",
              });
            }}
            style={styles.markReadPill}
          >
            <Text style={styles.markReadText}>Read all</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              triggerLightHaptic();
              playMotionSound("tap");
              setShowPrefs(true);
            }}
            style={styles.backBtn}
          >
            <Ionicons
              name="options-outline"
              size={18}
              color={colors.brand.royal}
            />
          </Pressable>
        </View>
      </View>

      {/* Filter Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
        style={{ maxHeight: 46, marginBottom: 14 }}
      >
        {(
          ["All", "Bookings", "Payments", "Messages", "Offers"] as NotifCategory[]
        ).map((cat) => {
          const active = filter === cat;
          return (
            <Pressable
              key={cat}
              onPress={() => {
                triggerSelectionHaptic();
                playMotionSound("tick");
                setFilter(cat);
              }}
              style={[styles.filterPill, active && styles.filterPillActive]}
            >
              <Text
                style={[styles.filterText, active && { color: "#FFFFFF" }]}
              >
                {cat}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Quick Live Alert Preview Banner */}
        <GlossyCard
          variant="blue"
          borderRadius={22}
          onPress={() => {
            playMotionSound("pop");
            triggerLiveAlert({
              id: `alert-${Date.now()}`,
              eyebrow: "LIVE ARRIVAL ALERT",
              title: `${activeBooking.artisanName} is arriving`,
              message: `${activeBooking.service} at ${activeBooking.address}. Share Handshake PIN to start insured work.`,
              badgeText: `${activeBooking.etaMinutes}m ETA`,
              securityPin: activeBooking.securityPin,
              avatar: activeBooking.avatar ?? ARTISANS[0].avatarSource,
              primaryLabel: "Track Live Map",
              primaryRoute: `/booking-tracking/${activeBooking.artisanId}`,
              secondaryLabel: "Dismiss",
            });
          }}
          style={{ marginBottom: 14 }}
          contentStyle={styles.liveAlertBanner}
        >
          <View className="flex-row items-center flex-1 mr-3">
            <View style={styles.liveBannerIcon}>
              <Ionicons name="notifications-outline" size={18} color="#FFFFFF" />
            </View>
            <View className="flex-1">
              <Text style={styles.liveBannerTitle}>Preview Live Arrival Alert</Text>
              <Text style={styles.liveBannerSub}>
                Test real-time glossy popup & Handshake PIN modal
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
        </GlossyCard>

        {visibleItems.length === 0 ? (
          <GlossyCard variant="white" borderRadius={24} contentStyle={styles.emptyBox}>
            <Ionicons
              name="notifications-off-outline"
              size={30}
              color={colors.brand.royal}
            />
            <Text style={styles.emptyTitle}>No alerts in {filter}</Text>
            <Text style={styles.emptySub}>
              New bookings, payment releases, and arrival alerts will appear here.
            </Text>
          </GlossyCard>
        ) : (
          visibleItems.map((item) => (
            <GlossyCard
              key={item.id}
              variant="white"
              borderRadius={22}
              onPress={() => {
                triggerLightHaptic();
                playMotionSound("tap");
                markNotificationRead(item.id);
                setSelectedNotif(item);
              }}
              style={{ marginBottom: 11 }}
              contentStyle={styles.cardRow}
            >
              <View
                style={[
                  styles.iconWrap,
                  item.unread && { backgroundColor: colors.brand.royal },
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={19}
                  color={item.unread ? "#FFFFFF" : colors.brand.royal}
                />
              </View>
              <View className="flex-1 ml-3">
                <View className="flex-row items-center justify-between">
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.cardTime}>{item.timeAgo}</Text>
                </View>
                <Text style={styles.cardBody} numberOfLines={2}>
                  {item.subtitle}
                </Text>
              </View>
            </GlossyCard>
          ))
        )}
      </ScrollView>

      <NotificationDetailModal
        visible={!!selectedNotif}
        notification={selectedNotif}
        onClose={() => setSelectedNotif(null)}
        onDismissNotification={dismissNotification}
        onOpenPreferences={() => setShowPrefs(true)}
      />

      <NotificationPreferencesModal
        visible={showPrefs}
        onClose={() => setShowPrefs(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#E4F0FF",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  title: {
    fontFamily: "Poppins-Bold",
    fontSize: 19,
    color: colors.brand.ink,
  },
  markReadPill: {
    height: 40,
    paddingHorizontal: 13,
    borderRadius: 20,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  markReadText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.royal,
  },
  filterRow: {
    paddingHorizontal: 18,
    gap: 8,
    alignItems: "center",
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.94)",
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
  },
  filterPillActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
    ...shadows.blueGlow,
  },
  filterText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.slate,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 32,
  },
  liveAlertBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
  },
  liveBannerIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  liveBannerTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 13.5,
    color: "#FFFFFF",
  },
  liveBannerSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: "rgba(235, 246, 255, 0.88)",
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.ink,
    flex: 1,
    marginRight: 8,
  },
  cardTime: {
    fontFamily: "Poppins-Medium",
    fontSize: 11,
    color: colors.brand.muted,
  },
  cardBody: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
    marginTop: 2,
  },
  emptyBox: {
    alignItems: "center",
    padding: 28,
  },
  emptyTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: colors.brand.ink,
    marginTop: 10,
  },
  emptySub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
    textAlign: "center",
    marginTop: 4,
  },
});
