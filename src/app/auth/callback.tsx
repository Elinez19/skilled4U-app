import { queryKeys } from "@/api/queryKeys";
import { GlossyBackdrop } from "@/components/motion";
import { colors } from "@/constants/theme";
import {
  finalizeGoogleOAuthToken,
  formatGoogleOAuthError,
  resolvePostAuthRoute,
} from "@/hooks/useAuth";
import { queryClient } from "@/lib/queryClient";
import { useDynamicIsland } from "@/motion/DynamicIslandContext";
import type { AuthSessionResponse } from "@/types/api";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useRef } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Toast from "react-native-toast-message";

WebBrowser.maybeCompleteAuthSession();

/**
 * Deep-link landing route for `skilled4uapp://auth/callback`, `exp://.../auth/callback`,
 * and `exps://.../auth/callback`.
 * Prevents Expo Router from flashing "Unmatched Route" when the system browser returns from
 * server-brokered Google OAuth, and completes sign-in seamlessly on both warm and cold launches.
 */
export default function OAuthCallbackScreen() {
  const router = useRouter();
  const { showIsland } = useDynamicIsland();
  const params = useLocalSearchParams<{
    token?: string;
    error?: string;
    error_description?: string;
  }>();
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const timer = setTimeout(async () => {
      if (params.error) {
        if (params.error !== "google_cancelled") {
          const message = formatGoogleOAuthError(
            params.error,
            params.error_description
          );
          Toast.show({
            type: "error",
            text1: "Google Sign-In Failed",
            text2: message,
          });
          showIsland({
            title: "Google Sign-In Failed",
            subtitle: message,
            tone: "warning",
          });
        }
        router.replace("/(auth)/sign-in");
        return;
      }

      if (params.token) {
        const cached = queryClient.getQueryData<AuthSessionResponse | null>(
          queryKeys.auth.me()
        );
        if (cached?.user && cached.token === params.token) {
          router.replace(resolvePostAuthRoute(cached) as any);
          return;
        }

        try {
          const session = await finalizeGoogleOAuthToken(
            params.token,
            queryClient
          );
          Toast.show({
            type: "success",
            text1: "Welcome to Skilled4U!",
            text2: `Signed in as ${session.user.name}`,
          });
          showIsland({
            title: "Welcome to Skilled4U!",
            subtitle: `Signed in as ${session.user.name}`,
            tone: "success",
          });
          router.replace(resolvePostAuthRoute(session) as any);
          return;
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : "Could not restore your session.";
          Toast.show({
            type: "error",
            text1: "Google Sign-In Failed",
            text2: message,
          });
          showIsland({
            title: "Google Sign-In Failed",
            subtitle: message,
            tone: "warning",
          });
          router.replace("/(auth)/sign-in");
          return;
        }
      }

      router.replace("/(auth)/sign-in");
    }, 200);

    return () => clearTimeout(timer);
  }, [params.error, params.error_description, params.token, router, showIsland]);

  return (
    <View style={styles.container}>
      <GlossyBackdrop variant="onboarding" />
      <ActivityIndicator size="large" color={colors.brand.royal} />
      <Text style={styles.label}>Completing Google Sign-In...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EBF4FF",
  },
  label: {
    marginTop: 14,
    fontFamily: "Poppins-Medium",
    fontSize: 14,
    color: colors.brand.slate,
  },
});
