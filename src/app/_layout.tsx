import "../../global.css";
import { ArtisanPendingApprovalModal } from "@/components/modals/artisan/ArtisanPendingApprovalModal";
import { LiveAlertModal } from "@/components/modals/common/LiveAlertModal";
import { GlossyBackdrop } from "@/components/motion/GlossyBackdrop";
import { images } from "@/constants/images";
import { colors, gradients, shadows } from "@/constants/theme";
import { MarketplaceProvider, useMarketplace } from "@/context/MarketplaceContext";
import { BookingFlowProvider } from "@/context/BookingFlowContext";
import { DynamicIslandProvider, useDynamicIsland } from "@/motion/DynamicIslandContext";
import { initMotionSounds } from "@/motion/sounds";
import { MOTION_CURVES, MOTION_SPRINGS } from "@/motion/tokens";
import {
  attachAppStateFocusListener,
  queryClient,
} from "@/lib/queryClient";
import { setUnauthorizedHandler } from "@/lib/apiClient";
import {
  hasArtisanSubmittedApplication,
  isArtisanPendingApproval,
  isArtisanSessionVerified,
  resolvePostAuthRoute,
  useAuthSession,
} from "@/hooks/useAuth";
import { queryKeys } from "@/api/queryKeys";
import {
  extractSafeNotificationRoute,
  registerDevicePushTokenForUser,
} from "@/lib/pushNotifications";
import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { LinearGradient } from "expo-linear-gradient";
import * as Notifications from "expo-notifications";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { Provider } from "react-redux";
import { store } from "../store/store";

if (typeof setImmediate === "undefined") {
  (globalThis as any).setImmediate = (fn: any, ...args: any[]) =>
    setTimeout(fn, 0, ...args);
}

SplashScreen.preventAutoHideAsync().catch(() => {});

function SessionGate() {
  const router = useRouter();
  const segments = useSegments();
  const { showIsland } = useDynamicIsland();
  const { openPendingApprovalModal, closePendingApprovalModal } =
    useMarketplace();
  const hasAutoRouted = useRef(false);
  const registeredPushUserId = useRef<string | null>(null);
  const promptedPendingUserId = useRef<string | null>(null);
  const wasPendingApproval = useRef(false);
  const { data: session, isLoading } = useAuthSession();

  // Register Expo push token once per authenticated user session
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) {
      registeredPushUserId.current = null;
      return;
    }
    if (registeredPushUserId.current === userId) return;
    registeredPushUserId.current = userId;
    void registerDevicePushTokenForUser(userId);
  }, [session?.user?.id]);

  // Listen for foreground push notifications & notification taps (cold + warm launch)
  useEffect(() => {
    const syncPushCaches = () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.me() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.artisans.me() });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.notifications.all,
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.chat.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.bookings.offers(),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.jobPostings.all,
      });
    };

    const handleNotificationResponse = (
      response: Notifications.NotificationResponse | null
    ) => {
      if (!response) return;
      syncPushCaches();
      const data = response.notification.request.content.data as
        | Record<string, unknown>
        | undefined;
      const route = extractSafeNotificationRoute(data);
      if (route) {
        router.push(route as any);
      }
    };

    const receivedSub = Notifications.addNotificationReceivedListener(
      (notification) => {
        syncPushCaches();
        const content = notification.request.content;
        const data = content.data as Record<string, unknown> | undefined;
        const notifType = typeof data?.type === "string" ? data.type : "";
        if (content.title) {
          showIsland({
            title: content.title,
            subtitle: content.body || undefined,
            tone:
              notifType === "kyc_approved"
                ? "success"
                : notifType.includes("rejected") ||
                    notifType.includes("resubmission") ||
                    notifType.includes("reverification")
                  ? "warning"
                  : "info",
          });
        }
      }
    );

    const responseSub =
      Notifications.addNotificationResponseReceivedListener(
        handleNotificationResponse
      );

    void Notifications.getLastNotificationResponseAsync()
      .then((lastResponse) => {
        if (lastResponse) {
          handleNotificationResponse(lastResponse);
        }
      })
      .catch(() => {});

    return () => {
      receivedSub.remove();
      responseSub.remove();
    };
  }, [router, showIsland]);

  useEffect(() => {
    const detachFocus = attachAppStateFocusListener();
    setUnauthorizedHandler((apiError) => {
      queryClient.clear();
      showIsland({
        title:
          apiError.code === "ACCOUNT_SUSPENDED"
            ? "Account Suspended"
            : "Session Expired",
        subtitle: apiError.message,
        tone: "warning",
      });
      router.replace("/(auth)/sign-in");
    });

    return () => {
      detachFocus();
      setUnauthorizedHandler(null);
    };
  }, [router, showIsland]);

  // Enforce session routing & Pending Admin Approval job browsing gate
  useEffect(() => {
    if (isLoading) return;

    if (!session?.user) {
      promptedPendingUserId.current = null;
      wasPendingApproval.current = false;
      return;
    }

    const segs = segments as string[];
    const topSegment = segs[0] || "";
    const onRootLauncher =
      segs.length === 0 || (segs.length === 1 && topSegment === "index");
    const targetRoute = resolvePostAuthRoute(session);

    if (onRootLauncher && !hasAutoRouted.current) {
      hasAutoRouted.current = true;
      router.replace(targetRoute as any);
      return;
    }

    if (session.user.role === "artisan") {
      const submitted = hasArtisanSubmittedApplication(session);
      const pending = isArtisanPendingApproval(session);
      const verified = isArtisanSessionVerified(session);

      // Celebrate live unlock if admin approves while signed in
      if (verified && wasPendingApproval.current) {
        wasPendingApproval.current = false;
        closePendingApprovalModal();
        showIsland({
          title: "You're Approved!",
          subtitle: "Job browsing & applications are now unlocked.",
          tone: "success",
        });
      }

      // Incomplete artisan who hasn't submitted KYC yet cannot enter /(tabs)
      if (!submitted && topSegment === "(tabs)") {
        router.replace(targetRoute as any);
        return;
      }

      if (pending) {
        wasPendingApproval.current = true;

        // Block direct access to job browsing & job application routes
        if (
          topSegment === "available-jobs" ||
          topSegment === "job-radar" ||
          topSegment === "job"
        ) {
          router.replace("/(tabs)?role=artisan" as any);
          openPendingApprovalModal(
            "You cannot browse or apply for jobs until an admin approves your application."
          );
          return;
        }

        // Automatically show notification modal once per session upon entering /(tabs)
        if (
          topSegment === "(tabs)" &&
          promptedPendingUserId.current !== session.user.id
        ) {
          promptedPendingUserId.current = session.user.id;
          openPendingApprovalModal();
        }
      }
    }
  }, [
    closePendingApprovalModal,
    isLoading,
    openPendingApprovalModal,
    router,
    segments,
    session,
    showIsland,
  ]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    "Poppins-Regular": require("../../assets/fonts/Poppins-Regular.ttf"),
    "Poppins-Medium": require("../../assets/fonts/Poppins-Medium.ttf"),
    "Poppins-SemiBold": require("../../assets/fonts/Poppins-SemiBold.ttf"),
    "Poppins-Bold": require("../../assets/fonts/Poppins-Bold.ttf"),
  });

  const [showCustomSplash, setShowCustomSplash] = useState(true);

  const splashOpacity = useSharedValue(1);
  const emblemScale = useSharedValue(0.88);
  const progress = useSharedValue(0.12);

  useEffect(() => {
    initMotionSounds().catch(() => {});
    emblemScale.set(withSpring(1, MOTION_SPRINGS.bouncy));
    progress.set(
      withTiming(1, { duration: 1350, easing: MOTION_CURVES.easeOut })
    );
  }, [emblemScale, progress]);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});

      const timer = setTimeout(() => {
        splashOpacity.set(
          withTiming(0, { duration: 340, easing: MOTION_CURVES.easeOut })
        );
        setTimeout(() => {
          setShowCustomSplash(false);
        }, 360);
      }, 1400);

      return () => clearTimeout(timer);
    }
  }, [fontsLoaded, fontError, splashOpacity]);

  const splashOverlayStyle = useAnimatedStyle(() => ({
    opacity: splashOpacity.get(),
  }));

  const emblemStyle = useAnimatedStyle(() => ({
    transform: [{ scale: emblemScale.get() }],
  }));

  const progressBarStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progress.get() * 100)}%`,
  }));

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.flexRoot}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <Provider store={store}>
            <MarketplaceProvider>
              <BookingFlowProvider>
                <DynamicIslandProvider>
                <SessionGate />
                <StatusBar style="dark" />
              <View className="flex-1 bg-[#F2F7FF]">
              <Stack
                screenOptions={{
                  headerShown: false,
                  animation: "fade_from_bottom",
                }}
              >
                <Stack.Screen name="index" />
                <Stack.Screen name="(auth)" />
                <Stack.Screen
                  name="booking"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="available-jobs"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="job-radar"
                  options={{ animation: "slide_from_bottom" }}
                />
                <Stack.Screen
                  name="post-job"
                  options={{ animation: "slide_from_bottom" }}
                />
                <Stack.Screen
                  name="reviews"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="chat/[id]"
                  options={{ animation: "slide_from_right" }}
                />
              </Stack>

              {showCustomSplash ? (
                <Animated.View
                  pointerEvents="none"
                  style={[styles.splashOverlay, splashOverlayStyle]}
                >
                  {/* Pure glossy white & blue gradient — zero background shapes */}
                  <GlossyBackdrop variant="onboarding" />

                  <View className="flex-1 items-center justify-center px-8">
                    <Animated.View style={[styles.logoWrap, emblemStyle]}>
                      <Image
                        source={images.logoIcon}
                        style={styles.logoImage}
                        resizeMode="contain"
                      />
                    </Animated.View>

                    <Text style={styles.wordmark}>
                      Skilled<Text style={{ color: colors.brand.royal }}>4U</Text>
                    </Text>

                    <Text style={styles.tagline}>
                      Skilled Hands. Closer to You.
                    </Text>

                    <View style={styles.progressTrack}>
                      <Animated.View style={[styles.progressFill, progressBarStyle]}>
                        <LinearGradient
                          colors={[...gradients.glossyBlue]}
                          start={{ x: 0, y: 0.5 }}
                          end={{ x: 1, y: 0.5 }}
                          style={StyleSheet.absoluteFill}
                        />
                      </Animated.View>
                    </View>
                  </View>
                </Animated.View>
              ) : null}

              <LiveAlertModal />
              <ArtisanPendingApprovalModal />
              <Toast topOffset={56} />
            </View>
            </DynamicIslandProvider>
            </BookingFlowProvider>
          </MarketplaceProvider>
        </Provider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flexRoot: {
    flex: 1,
  },
  splashOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
  },
  logoWrap: {
    width: 132,
    height: 132,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    ...shadows.blueGlow,
  },
  logoImage: {
    width: 124,
    height: 124,
  },
  wordmark: {
    fontFamily: "Poppins-Bold",
    fontSize: 36,
    lineHeight: 44,
    color: colors.brand.ink,
    textAlign: "center",
  },
  tagline: {
    fontFamily: "Poppins-Medium",
    fontSize: 14,
    color: colors.brand.slate,
    textAlign: "center",
    marginTop: 2,
    marginBottom: 28,
  },
  progressTrack: {
    width: 160,
    height: 5,
    borderRadius: 999,
    backgroundColor: "rgba(22, 100, 246, 0.16)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    overflow: "hidden",
  },
});
