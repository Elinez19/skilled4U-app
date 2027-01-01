import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NotificationPreferencesModal } from "../../components/modals";
import { GlossyBackdrop, GlossyCard } from "../../components/motion";
import { colors, gradients, shadows } from "../../constants/theme";
import { useMarketplace } from "../../context/MarketplaceContext";
import { useLogoutMutation } from "../../hooks/useAuth";
import { useDynamicIsland } from "../../motion/DynamicIslandContext";
import { triggerLightHaptic, triggerSelectionHaptic } from "../../motion/haptics";
import { useMotionSounds } from "../../motion/sounds";

const CUSTOMER_MENU_ITEMS = [
  { id: "bookings", title: "My Bookings", icon: "calendar-outline" as const },
  { id: "reviews", title: "My Reviews", icon: "star-outline" as const },
  { id: "wallet", title: "Wallet & Payments", icon: "wallet-outline" as const },
  { id: "saved", title: "Saved Artisans & Services", icon: "heart-outline" as const },
  { id: "radar", title: "Live Artisan Radar", icon: "map-outline" as const },
  { id: "activity", title: "Notifications & Activity", icon: "notifications-outline" as const },
  { id: "notif-prefs", title: "Notification Settings", icon: "options-outline" as const },
  { id: "addresses", title: "Saved Addresses", icon: "location-outline" as const },
  { id: "help", title: "Help & Support", icon: "help-circle-outline" as const },
  { id: "settings", title: "Account Settings", icon: "settings-outline" as const },
];

const ARTISAN_MENU_ITEMS = [
  { id: "wallet", title: "Payouts & Earnings", icon: "wallet-outline" as const },
  { id: "reviews", title: "Ratings & Reviews", icon: "star-outline" as const },
  { id: "edit-profile", title: "Edit Profile", icon: "create-outline" as const },
  { id: "skills", title: "Skills & Experience", icon: "construct-outline" as const },
  { id: "documents", title: "Verification Docs", icon: "document-text-outline" as const },
  { id: "service-area", title: "Service Area", icon: "location-outline" as const },
  { id: "notifications", title: "Notifications & Activity", icon: "notifications-outline" as const },
  { id: "notif-prefs", title: "Notification Settings", icon: "options-outline" as const },
  { id: "help", title: "Help & Support", icon: "help-circle-outline" as const },
];

export default function AccountScreen() {
  const router = useRouter();
  const { showIsland } = useDynamicIsland();
  const { enabled: soundsEnabled, toggle: toggleSounds } = useMotionSounds();
  const {
    isAuthenticated,
    isArtisanVerified,
    authUser: liveAuthUser,
    artisanProfile,
    role,
    setRole,
    userName,
    userEmail,
    userAvatar,
  } = useMarketplace();
  const logoutMutation = useLogoutMutation();

  const displayName = liveAuthUser?.name || userName;
  const displayEmail = liveAuthUser?.email || userEmail;
  const craftLabel = artisanProfile?.trade || "Master Plumber";
  const artisanKycStatus = artisanProfile?.kycStatus;
  const artisanNeedsKycAction =
    artisanKycStatus === "rejected" ||
    artisanKycStatus === "resubmission_required" ||
    artisanKycStatus === "reverification_required";
  const artisanBadgeLabel = !isAuthenticated || isArtisanVerified
    ? `${(artisanProfile?.rating ?? 5.0).toFixed(1)}★ (${artisanProfile?.reviewsCount ?? 0}) · Verified Pro`
    : artisanNeedsKycAction
      ? "Action Required · Update KYC"
      : "Pending Admin Approval";
  const artisanBadgeIcon: keyof typeof Ionicons.glyphMap =
    !isAuthenticated || isArtisanVerified
      ? "checkmark-circle"
      : artisanNeedsKycAction
        ? "alert-circle"
        : "time-outline";

  const [showNotifPrefs, setShowNotifPrefs] = useState(false);

  const handleToggleRole = () => {
    triggerSelectionHaptic();
    if (isAuthenticated) {
      showIsland({
        title: "Account Role Locked",
        subtitle: "Each email is bound to one role. Sign out to switch accounts.",
        tone: "info",
      });
      return;
    }
    const nextRole = role === "customer" ? "artisan" : "customer";
    setRole(nextRole);
    showIsland({
      title: nextRole === "artisan" ? "Artisan Mode" : "Client Mode",
      subtitle: "Profile & tabs switched",
      tone: "info",
    });
  };

  const handleMenuPress = (id: string) => {
    triggerLightHaptic();
    switch (id) {
      case "bookings":
        router.push("/(tabs)/jobs");
        break;
      case "reviews":
        router.push("/reviews" as any);
        break;
      case "wallet":
        router.push("/(tabs)/market");
        break;
      case "saved":
        router.push("/saved" as any);
        break;
      case "radar":
        router.push("/explore" as any);
        break;
      case "activity":
      case "notifications":
        router.push("/notifications" as any);
        break;
      case "notif-prefs":
        setShowNotifPrefs(true);
        break;
      case "addresses":
      case "service-area":
        router.push({
          pathname: "/address-book",
          params: { role: role === "artisan" ? "artisan" : "customer" },
        });
        break;
      case "edit-profile":
      case "settings":
        router.push("/profile-details");
        break;
      case "skills":
        router.push("/(auth)/profile-setup?role=artisan&step=3");
        break;
      case "documents":
        router.push("/artisan-kyc" as any);
        break;
      case "help":
        router.push("/(tabs)/support?tab=tickets" as any);
        break;
      default:
        showIsland({
          title: "Verified & Up to Date",
          subtitle: "All documents and ratings synced",
          tone: "success",
        });
    }
  };

  const handleLogOut = async () => {
    try {
      await logoutMutation.mutateAsync();
    } catch {
      // ignore network failure on sign-out
    }
    showIsland({
      title: "Signed Out",
      subtitle: "See you next time on Skilled4U",
      tone: "info",
    });
    router.replace("/(auth)/sign-in");
  };

  const menuItems =
    role === "artisan" ? ARTISAN_MENU_ITEMS : CUSTOMER_MENU_ITEMS;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GlossyBackdrop variant="app" />

      {/* Header */}
      <View className="flex-row items-center justify-between px-5 pt-2 pb-3">
        <View>
          <Text style={styles.eyebrow}>
            {role === "artisan" ? "Artisan Account" : "Client Account"}
          </Text>
          <Text style={styles.pageTitle}>Profile</Text>
        </View>

        {!isAuthenticated ? (
          <Pressable onPress={handleToggleRole} style={styles.roleSwitchPill}>
            <Ionicons name="swap-horizontal" size={14} color={colors.brand.royal} />
            <Text style={styles.roleSwitchText}>
              {role === "artisan" ? "Artisan" : "Client"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Glossy Blue Hero Profile Card */}
        <GlossyCard
          variant="blue"
          onPress={() => router.push("/profile-details")}
          style={{ marginBottom: 18 }}
          contentStyle={styles.profileHeroBody}
        >
          <View style={styles.profileAvatarRing}>
            <LinearGradient
              colors={[...gradients.glossyBlue]}
              style={StyleSheet.absoluteFill}
            />
            {userAvatar ? (
              <Image
                source={{ uri: userAvatar }}
                style={styles.profileAvatarImg}
                resizeMode="cover"
              />
            ) : (
              <Ionicons name="person" size={30} color="#FFFFFF" />
            )}
          </View>

          <View className="flex-1 ml-4">
            <Text style={styles.heroName} numberOfLines={1}>
              {role === "artisan" && displayName === "Elijah A."
                ? "Emeka Okafor"
                : displayName}
            </Text>
            <Text style={styles.heroSub} numberOfLines={1}>
              {role === "artisan" ? craftLabel : displayEmail}
            </Text>

            <View className="flex-row items-center mt-2">
              <View style={styles.verifiedGlassPill}>
                <Ionicons
                  name={role === "artisan" ? artisanBadgeIcon : "checkmark-circle"}
                  size={13}
                  color="#FFFFFF"
                />
                <Text style={styles.verifiedGlassText} numberOfLines={1}>
                  {role === "artisan" ? artisanBadgeLabel : "Verified Member"}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.editBadgeBtn}>
            <Ionicons name="create-outline" size={16} color="#FFFFFF" />
          </View>
        </GlossyCard>

        {/* Motion Sounds Preference Toggle */}
        <GlossyCard
          variant="white"
          borderRadius={20}
          onPress={() => {
            triggerSelectionHaptic();
            toggleSounds();
            showIsland({
              title: soundsEnabled ? "Motion Sounds Muted" : "Motion Sounds On",
              subtitle: soundsEnabled
                ? "Haptics remain active"
                : "Tactile UI audio enabled",
              icon: soundsEnabled ? "volume-mute" : "volume-high",
              tone: "info",
            });
          }}
          style={{ marginBottom: 12 }}
          contentStyle={styles.menuRow}
        >
          <View className="flex-row items-center flex-1 mr-3">
            <View style={styles.menuIconWrap}>
              <Ionicons
                name={soundsEnabled ? "volume-high-outline" : "volume-mute-outline"}
                size={19}
                color={colors.brand.royal}
              />
            </View>
            <View className="flex-1 min-w-0">
              <Text style={styles.menuTitle} numberOfLines={1}>
                Motion Sounds
              </Text>
              <Text
                style={{
                  fontFamily: "Poppins-Regular",
                  fontSize: 11.5,
                  color: colors.brand.slate,
                }}
                numberOfLines={1}
              >
                Tactile audio feedback for animations
              </Text>
            </View>
          </View>
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: soundsEnabled
                ? colors.brand.royal
                : colors.brand.iceTint,
            }}
          >
            <Text
              style={{
                fontFamily: "Poppins-SemiBold",
                fontSize: 11.5,
                color: soundsEnabled ? "#FFFFFF" : colors.brand.slate,
              }}
            >
              {soundsEnabled ? "ON" : "OFF"}
            </Text>
          </View>
        </GlossyCard>

        {/* Glossy White Menu Cards */}
        <View className="mb-3">
          {menuItems.map((item) => (
            <GlossyCard
              key={item.id}
              variant="white"
              borderRadius={20}
              onPress={() => handleMenuPress(item.id)}
              style={{ marginBottom: 10 }}
              contentStyle={styles.menuRow}
            >
              <View className="flex-row items-center flex-1 mr-3">
                <View style={styles.menuIconWrap}>
                  <Ionicons
                    name={item.icon}
                    size={19}
                    color={colors.brand.royal}
                  />
                </View>
                <Text style={styles.menuTitle} numberOfLines={1}>
                  {item.title}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.brand.muted}
              />
            </GlossyCard>
          ))}
        </View>

        {/* Log Out */}
        <GlossyCard
          variant="white"
          borderRadius={20}
          onPress={handleLogOut}
          contentStyle={styles.menuRow}
        >
          <View className="flex-row items-center">
            <View style={styles.logoutIconWrap}>
              <Ionicons
                name="log-out-outline"
                size={19}
                color={colors.semantic.error}
              />
            </View>
            <Text style={styles.logoutText}>Log Out</Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.semantic.error}
          />
        </GlossyCard>
      </ScrollView>

      <NotificationPreferencesModal
        visible={showNotifPrefs}
        onClose={() => setShowNotifPrefs(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  eyebrow: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: colors.brand.slate,
  },
  pageTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 28,
    lineHeight: 34,
    color: colors.brand.ink,
  },
  roleSwitchPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.94)",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    ...shadows.card,
  },
  roleSwitchText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.ink,
    marginLeft: 5,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 118,
  },
  profileHeroBody: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
  },
  profileAvatarRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.9)",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  profileAvatarImg: {
    width: "100%",
    height: "100%",
  },
  heroName: {
    fontFamily: "Poppins-Bold",
    fontSize: 19,
    color: "#FFFFFF",
  },
  heroSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: "rgba(235, 245, 255, 0.88)",
  },
  verifiedGlassPill: {
    flexDirection: "row",
    alignItems: "center",
    maxWidth: "100%",
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  verifiedGlassText: {
    flexShrink: 1,
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: "#FFFFFF",
    marginLeft: 5,
  },
  editBadgeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 15,
    paddingVertical: 14,
  },
  menuIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  menuTitle: {
    flexShrink: 1,
    fontFamily: "Poppins-SemiBold",
    fontSize: 14.5,
    color: colors.brand.ink,
  },
  logoutIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.semantic.errorBg,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  logoutText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 14.5,
    color: colors.semantic.error,
  },
});
