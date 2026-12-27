import { authApi } from "@/api/auth.api";
import { queryKeys } from "@/api/queryKeys";
import { GlossyBackdrop } from "@/components/motion";
import { colors } from "@/constants/theme";
import { resolvePostAuthRoute, toMobileRole } from "@/hooks/useAuth";
import { markUserHasAuthenticated } from "@/lib/authHistory";
import { queryClient } from "@/lib/queryClient";
import { useDynamicIsland } from "@/motion/DynamicIslandContext";
import type { AuthSessionResponse } from "@/types/api";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useRef } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

WebBrowser.maybeCompleteAuthSession();

/**
 * Deep-link landing route for `skilled4uapp://auth/callback` (and `exp://.../auth/callback`).
 * Prevents Expo Router from flashing "Unmatched Route" when the system browser returns from
 * server-brokered Google OAuth, and also completes sign-in if the app was cold-launched by the link.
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
          showIsland({
            title: "Google Sign-In Failed",
            subtitle:
              params.error_description || "Could not complete Google sign-in.",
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
          const session = await authApi.completeGoogleOAuthSession(params.token);
          queryClient.setQueryData(queryKeys.auth.me(), session);
          await markUserHasAuthenticated(toMobileRole(session.user.role));
          router.replace(resolvePostAuthRoute(session) as any);
          return;
        } catch (err) {
          showIsland({
            title: "Google Sign-In Failed",
            subtitle:
              err instanceof Error
                ? err.message
                : "Could not restore your session.",
            tone: "warning",
          });
          router.replace("/(auth)/sign-in");
          return;
        }
      }

      router.replace("/(auth)/sign-in");
    }, 300);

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
