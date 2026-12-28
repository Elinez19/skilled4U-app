import { authApi } from "@/api/auth.api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const STORED_PUSH_TOKEN_KEY = "skilled4u_registered_push_token";

// Configure how notifications display when the app is already open in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function ensureAndroidNotificationChannels(): Promise<void> {
  if (Platform.OS !== "android") return;

  await Notifications.setNotificationChannelAsync("default", {
    name: "General Updates",
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 200, 150, 200],
    lightColor: "#1664F6",
  });

  await Notifications.setNotificationChannelAsync("kyc-updates", {
    name: "Artisan Verification & Account Alerts",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 200, 250],
    lightColor: "#1664F6",
    sound: "default",
  });
}

function getEasProjectId(): string | undefined {
  const fromExpoConfig = (
    Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined
  )?.eas?.projectId;
  const fromEasConfig = (
    Constants as unknown as { easConfig?: { projectId?: string } }
  ).easConfig?.projectId;
  return fromExpoConfig || fromEasConfig;
}

/**
 * Requests notification permission, obtains the device's Expo Push Token,
 * and registers it with `POST /api/v1/notifications/push-token`.
 * Safe no-op on web, simulators, or when user denies permission.
 */
export async function registerDevicePushTokenForUser(
  userId: string
): Promise<string | null> {
  if (Platform.OS === "web") return null;
  if (!Device.isDevice) return null;

  try {
    await ensureAndroidNotificationChannels();

    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      return null;
    }

    const projectId = getEasProjectId();
    const tokenResponse = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    const token = tokenResponse?.data?.trim();
    if (!token) return null;

    const platform: "ios" | "android" | "web" | "unknown" =
      Platform.OS === "ios"
        ? "ios"
        : Platform.OS === "android"
          ? "android"
          : "unknown";
    const deviceId =
      Device.modelName || Device.deviceName || `${Platform.OS}-device`;

    await authApi.registerPushToken({
      token,
      platform,
      deviceId,
    });

    await AsyncStorage.setItem(
      STORED_PUSH_TOKEN_KEY,
      JSON.stringify({ token, userId })
    ).catch(() => {});

    return token;
  } catch (err) {
    // Gracefully ignore in Expo Go without native FCM/APNs credentials
    if (__DEV__) {
      console.warn(
        "Expo push registration skipped:",
        err instanceof Error ? err.message : err
      );
    }
    return null;
  }
}

/**
 * Unregisters the current device's push token from the backend on logout
 * so another account signing in on the same device never receives stale pushes.
 */
export async function unregisterDevicePushToken(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(STORED_PUSH_TOKEN_KEY);
    if (!raw) return;

    const parsed = JSON.parse(raw) as { token?: string };
    if (parsed.token) {
      await authApi.removePushToken(parsed.token).catch(() => {});
    }
  } catch {
    // Best-effort cleanup
  } finally {
    await AsyncStorage.removeItem(STORED_PUSH_TOKEN_KEY).catch(() => {});
  }
}

/**
 * Validates that a push notification payload route is a safe internal Expo Router path.
 */
export function extractSafeNotificationRoute(
  data: Record<string, unknown> | null | undefined
): string | null {
  const rawRoute = data?.route;
  if (typeof rawRoute !== "string") return null;
  const trimmed = rawRoute.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  return trimmed;
}
