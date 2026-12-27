import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import {
  authApi,
  type ArtisanOnboardingPayload,
  type CustomerOnboardingPayload,
  type GoogleAuthPayload,
  type LoginPayload,
  type RegisterPayload,
  type UpdateMePayload,
  type VerifyOtpPayload,
} from "@/api/auth.api";
import { queryKeys } from "@/api/queryKeys";
import { getStoredSessionToken } from "@/lib/apiClient";
import { markUserHasAuthenticated } from "@/lib/authHistory";
import type { AuthSessionResponse, MobileRole } from "@/types/api";

WebBrowser.maybeCompleteAuthSession();

export function toMobileRole(role?: string | null): MobileRole {
  return role === "artisan" ? "artisan" : "customer";
}

/**
 * Determines the right Expo Router destination based on real backend user state.
 */
export function resolvePostAuthRoute(
  session: AuthSessionResponse | null | undefined
): string {
  if (!session?.user) {
    return "/";
  }

  const { user } = session;
  const mobileRole = toMobileRole(user.role);

  if (!user.emailVerified) {
    return `/(auth)/verify-otp?email=${encodeURIComponent(user.email)}&role=${mobileRole}`;
  }

  const needsProfileSetup =
    mobileRole === "artisan"
      ? user.onboardingStatus === "not_started" ||
        (user.onboardingStatus === "in_progress" &&
          (user.onboardingStep ?? 0) < 3)
      : user.onboardingStatus === "not_started" ||
        user.onboardingStatus === "in_progress";

  if (needsProfileSetup) {
    return `/(auth)/profile-setup?role=${mobileRole}`;
  }

  return `/(tabs)?role=${mobileRole}`;
}

export function useAuthSession(enabled = true) {
  return useQuery({
    queryKey: queryKeys.auth.me(),
    enabled,
    staleTime: 1000 * 60 * 5,
    retry: false,
    queryFn: async (): Promise<AuthSessionResponse | null> => {
      const token = await getStoredSessionToken();
      if (!token) return null;
      const session = await authApi.getMe();
      if (session?.user) {
        void markUserHasAuthenticated(toMobileRole(session.user.role));
      }
      return session;
    },
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: LoginPayload) => authApi.login(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.auth.me(), data);
      if (data?.user) {
        void markUserHasAuthenticated(toMobileRole(data.user.role));
      }
    },
  });
}

export function useRegisterMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RegisterPayload) => authApi.register(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.auth.me(), data);
      if (data?.user) {
        void markUserHasAuthenticated(toMobileRole(data.user.role));
      }
    },
  });
}

export function useVerifyOtpMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: VerifyOtpPayload) => authApi.verifyOtp(payload),
    onSuccess: (data, variables) => {
      if (variables.action === "verify-email" || variables.action === "sign-in") {
        queryClient.invalidateQueries({ queryKey: queryKeys.auth.me() });
        if (data.user) {
          void markUserHasAuthenticated(toMobileRole(data.user.role));
          queryClient.setQueryData<AuthSessionResponse | null>(
            queryKeys.auth.me(),
            (prev) => ({
              ...(prev ?? {}),
              ...data,
              user: data.user,
            })
          );
        }
      }
    },
  });
}

export function useGoogleAuthMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: GoogleAuthPayload) => authApi.googleAuth(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.auth.me(), data);
    },
  });
}

function getQueryParam(url: string, key: string): string | null {
  try {
    const parsedUrl = new URL(url);
    const val = parsedUrl.searchParams.get(key);
    if (val) return val;
  } catch {
    // Fallback to expo-linking parser for custom schemes
  }

  const linked = Linking.parse(url);
  const raw = linked.queryParams?.[key];
  if (Array.isArray(raw)) return raw[0] ?? null;
  return typeof raw === "string" ? raw : null;
}

function formatGoogleOAuthError(code: string, description?: string | null): string {
  if (description) return description;
  switch (code) {
    case "role_mismatch":
      return "This Google email is already registered under a different role (Client vs Artisan).";
    case "account_suspended":
      return "This account has been suspended. Please contact Skilled4U support.";
    case "google_unverified_email":
      return "Your Google account email must be verified before signing in.";
    case "google_cancelled":
      return "Google sign-in was cancelled.";
    default:
      return "Could not complete Google sign-in. Please try again.";
  }
}

export interface GoogleOAuthResult {
  cancelled: boolean;
  session?: AuthSessionResponse;
}

/**
 * Server-brokered PKCE Google OAuth via `GET /v1/auth/google` + `WebBrowser.openAuthSessionAsync`.
 * Works in both Expo Go (`exp://`) and standalone/dev builds (`skilled4uapp://`).
 */
export function useGoogleOAuth() {
  const queryClient = useQueryClient();

  return useMutation<GoogleOAuthResult, Error, { role: MobileRole }>({
    mutationFn: async ({ role }) => {
      const callbackUrl = Linking.createURL("auth/callback");
      const authUrl = authApi.buildGoogleOAuthUrl({
        portal: role,
        role: role === "artisan" ? "artisan" : "client",
        callbackUrl,
      });

      const result = await WebBrowser.openAuthSessionAsync(authUrl, callbackUrl);

      if (result.type === "cancel" || result.type === "dismiss") {
        return { cancelled: true };
      }

      if (result.type !== "success" || !result.url) {
        throw new Error("Google sign-in did not complete. Please try again.");
      }

      const errorCode = getQueryParam(result.url, "error");
      if (errorCode) {
        if (errorCode === "google_cancelled") {
          return { cancelled: true };
        }
        const errorDescription = getQueryParam(result.url, "error_description");
        throw new Error(formatGoogleOAuthError(errorCode, errorDescription));
      }

      const token = getQueryParam(result.url, "token");
      if (!token) {
        throw new Error("No session token was returned from Google sign-in.");
      }

      const session = await authApi.completeGoogleOAuthSession(token);
      queryClient.setQueryData(queryKeys.auth.me(), session);
      await markUserHasAuthenticated(toMobileRole(session.user.role));

      await AsyncStorage.setItem(
        "skilled4u_user_draft",
        JSON.stringify({
          fullName: session.user.name,
          email: session.user.email,
          role: session.user.role === "artisan" ? "artisan" : "customer",
          address: session.user.address || session.user.city || "",
        })
      ).catch(() => {});

      return { cancelled: false, session };
    },
  });
}

export function useForgotPasswordMutation() {
  return useMutation({
    mutationFn: authApi.forgotPassword,
  });
}

export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: authApi.resetPassword,
  });
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: authApi.changePassword,
  });
}

export function useUpdateMeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateMePayload) => authApi.updateMe(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.auth.me(), data);
      queryClient.invalidateQueries({ queryKey: queryKeys.artisans.all });
    },
  });
}

export function useCustomerOnboardingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CustomerOnboardingPayload) =>
      authApi.completeCustomerOnboarding(payload),
    onSuccess: (data) => {
      queryClient.setQueryData<AuthSessionResponse | null>(
        queryKeys.auth.me(),
        (prev) => ({
          ...(prev ?? {}),
          ...data,
          user: data.user,
        })
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me() });
    },
  });
}

export function useArtisanOnboardingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ArtisanOnboardingPayload) =>
      authApi.submitArtisanOnboarding(payload),
    onSuccess: (data) => {
      queryClient.setQueryData<AuthSessionResponse | null>(
        queryKeys.auth.me(),
        (prev) => ({
          ...(prev ?? {}),
          ...data,
          user: data.user,
          artisanProfile: data.artisanProfile ?? prev?.artisanProfile ?? null,
        })
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me() });
      queryClient.invalidateQueries({ queryKey: queryKeys.artisans.all });
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: () => {
      queryClient.setQueryData(queryKeys.auth.me(), null);
      queryClient.clear();
    },
  });
}
