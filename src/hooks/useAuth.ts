import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import {
  authApi,
  type ArtisanOnboardingPayload,
  type CustomerOnboardingPayload,
  type GoogleAuthPayload,
  type LoginPayload,
  type RegisterPayload,
  type UpdateMePayload,
  type UploadKycDocumentPayload,
  type VerifyOtpPayload,
} from "@/api/auth.api";
import { queryKeys } from "@/api/queryKeys";
import { getStoredSessionToken } from "@/lib/apiClient";
import { markUserHasAuthenticated } from "@/lib/authHistory";
import { unregisterDevicePushToken } from "@/lib/pushNotifications";
import type { AuthSessionResponse, MobileRole } from "@/types/api";

WebBrowser.maybeCompleteAuthSession();

export function toMobileRole(role?: string | null): MobileRole {
  return role === "artisan" ? "artisan" : "customer";
}

export function isArtisanSessionVerified(
  session: AuthSessionResponse | null | undefined
): boolean {
  if (!session?.user || session.user.role !== "artisan") return false;
  if (session.onboardingChecklist?.kycVerified === true) return true;
  return session.artisanProfile?.kycStatus === "verified";
}

export function hasArtisanSubmittedApplication(
  session: AuthSessionResponse | null | undefined
): boolean {
  if (!session?.user || session.user.role !== "artisan") return false;
  if (isArtisanSessionVerified(session)) return true;
  const checklist = session.onboardingChecklist;
  const kycStatus = checklist?.kycStatus || session.artisanProfile?.kycStatus;
  if (checklist?.kycSubmitted === true) return true;
  if (
    session.user.onboardingStatus === "pending_kyc" ||
    session.user.onboardingStatus === "kyc_rejected"
  ) {
    return true;
  }
  if (
    checklist?.nextRoute === "artisan_status" ||
    checklist?.nextRoute === "artisan_dashboard"
  ) {
    return true;
  }
  return (
    kycStatus === "pending_review" ||
    kycStatus === "under_review" ||
    kycStatus === "pending" ||
    kycStatus === "resubmission_required" ||
    kycStatus === "reverification_required" ||
    kycStatus === "permanently_rejected" ||
    kycStatus === "rejected"
  );
}

export function isArtisanPendingApproval(
  session: AuthSessionResponse | null | undefined
): boolean {
  if (!session?.user || session.user.role !== "artisan") return false;
  return (
    hasArtisanSubmittedApplication(session) && !isArtisanSessionVerified(session)
  );
}

/**
 * Determines the Expo Router destination based on live backend user & KYC state.
 * Artisans who have submitted their application can sign in to the artisan app
 * before admin approval, where job browsing/applying stays locked behind an
 * admin-approval notification modal until verified.
 */
export function resolvePostAuthRoute(
  session: AuthSessionResponse | null | undefined
): string {
  if (!session?.user) {
    return "/";
  }

  const { user, artisanProfile, onboardingChecklist } = session;
  const mobileRole = toMobileRole(user.role);

  if (user.banned || user.accountStatus === "suspended") {
    return `/(auth)/sign-in?role=${mobileRole}`;
  }

  if (!user.emailVerified) {
    return `/(auth)/verify-otp?email=${encodeURIComponent(user.email)}&role=${mobileRole}`;
  }

  if (mobileRole === "artisan") {
    const nextRoute = onboardingChecklist?.nextRoute;
    const kycStatus =
      onboardingChecklist?.kycStatus || artisanProfile?.kycStatus || "not_submitted";

    if (
      nextRoute === "artisan_dashboard" ||
      kycStatus === "verified" ||
      hasArtisanSubmittedApplication(session)
    ) {
      return "/(tabs)?role=artisan";
    }

    if (nextRoute === "artisan_kyc") {
      return "/artisan-kyc";
    }

    return "/(auth)/profile-setup?role=artisan";
  }

  const hasValidPhone =
    Boolean(user.phone) &&
    !/^\+?234\s*80[03]\s*000\s*0000$/.test(user.phone || "");
  const needsCustomerSetup =
    onboardingChecklist?.nextRoute === "customer_setup" ||
    user.onboardingStatus === "not_started" ||
    user.onboardingStatus === "in_progress" ||
    !hasValidPhone ||
    !user.address;

  if (needsCustomerSetup) {
    return "/(auth)/profile-setup?role=customer";
  }

  return "/(tabs)?role=customer";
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

export function formatGoogleOAuthError(
  code: string,
  description?: string | null
): string {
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
    case "google_state_invalid":
      return "Google sign-in expired or could not be verified. Please try again.";
    case "rate_limited":
      return "Too many sign-in attempts. Please wait a minute and try again.";
    default:
      return "Could not complete Google sign-in. Please try again.";
  }
}

const inFlightGoogleSessionByToken = new Map<
  string,
  Promise<AuthSessionResponse>
>();

/**
 * Deduplicated Google OAuth token finalizer shared by `useGoogleOAuth` and `app/auth/callback.tsx`.
 * Prevents concurrent `/auth/me` calls when Android fires both the Linking listener and Expo Router
 * deep-link route for the same callback URL.
 */
export async function finalizeGoogleOAuthToken(
  token: string,
  client: QueryClient
): Promise<AuthSessionResponse> {
  const cached = client.getQueryData<AuthSessionResponse | null>(
    queryKeys.auth.me()
  );
  if (cached?.user && cached.token === token) {
    return cached;
  }

  const existingPromise = inFlightGoogleSessionByToken.get(token);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async () => {
    const session = await authApi.completeGoogleOAuthSession(token);
    client.setQueryData(queryKeys.auth.me(), session);
    await markUserHasAuthenticated(toMobileRole(session.user.role));

    const existingDraftRaw = await AsyncStorage.getItem(
      "skilled4u_user_draft"
    ).catch(() => null);
    const existingDraft = existingDraftRaw ? JSON.parse(existingDraftRaw) : null;
    const preservedLocalAvatar =
      existingDraft?.email &&
      existingDraft.email.toLowerCase() === session.user.email.toLowerCase()
        ? existingDraft.avatar || null
        : null;
    const serverAvatar =
      session.user.image ||
      (session.artisanProfile?.profileImage &&
      !session.artisanProfile.profileImage.endsWith(".svg")
        ? session.artisanProfile.profileImage
        : null);

    await AsyncStorage.setItem(
      "skilled4u_user_draft",
      JSON.stringify({
        fullName: session.user.name,
        email: session.user.email,
        role: session.user.role === "artisan" ? "artisan" : "customer",
        address: session.user.address || session.user.city || "",
        avatar: serverAvatar || preservedLocalAvatar,
      })
    ).catch(() => {});

    return session;
  })();

  inFlightGoogleSessionByToken.set(token, task);
  try {
    return await task;
  } finally {
    inFlightGoogleSessionByToken.delete(token);
  }
}

export interface GoogleOAuthResult {
  cancelled: boolean;
  session?: AuthSessionResponse;
}

function isMatchingOAuthCallbackUrl(url: string, expectedCallbackUrl: string): boolean {
  if (url.startsWith(expectedCallbackUrl)) return true;
  return url.includes("auth/callback");
}

async function createMobileOAuthNonce(): Promise<string> {
  try {
    const bytes = await Crypto.getRandomBytesAsync(32);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return `${Crypto.randomUUID().replace(/-/g, "")}${Crypto.randomUUID().replace(/-/g, "")}`;
  }
}

/**
 * Server-brokered PKCE Google OAuth via `GET /v1/auth/google` + `WebBrowser.openAuthSessionAsync`.
 * Works in Expo Go (`exp://`, `exps://`) and standalone/dev builds (`skilled4uapp://`).
 * Uses `createTask: false` on Android so Custom Tabs runs in the same task and auto-closes on
 * deep-link return, plus a single-use `mobileNonce` exchange fallback (`POST /v1/auth/google/exchange`)
 * so closing the browser tab after sign-in still completes authentication seamlessly.
 */
export function useGoogleOAuth() {
  const queryClient = useQueryClient();

  return useMutation<GoogleOAuthResult, Error, { role: MobileRole }>({
    mutationFn: async ({ role }) => {
      const callbackUrl = Linking.createURL("auth/callback");
      const mobileNonce = await createMobileOAuthNonce();
      const authUrl = authApi.buildGoogleOAuthUrl({
        portal: role,
        role: role === "artisan" ? "artisan" : "client",
        callbackUrl,
        mobileNonce,
      });

      const previousToken =
        queryClient.getQueryData<AuthSessionResponse | null>(
          queryKeys.auth.me()
        )?.token ?? null;

      let capturedUrl: string | null = null;
      let resolvePendingUrl: ((url: string | null) => void) | null = null;

      const urlSub = Linking.addEventListener("url", ({ url }) => {
        if (url && isMatchingOAuthCallbackUrl(url, callbackUrl)) {
          capturedUrl = url;
          resolvePendingUrl?.(url);
          resolvePendingUrl = null;
        }
      });

      let finalCallbackUrl: string | null = null;

      try {
        const result = await WebBrowser.openAuthSessionAsync(
          authUrl,
          callbackUrl,
          Platform.OS === "android"
            ? { createTask: false, showInRecents: false }
            : undefined
        );

        if (result.type === "success" && result.url) {
          finalCallbackUrl = result.url;
        } else if (capturedUrl) {
          finalCallbackUrl = capturedUrl;
        } else if (
          Platform.OS === "android" &&
          (result.type === "dismiss" || result.type === "cancel")
        ) {
          // On Android, AppState -> "active" often beats Linking's "url" event by ~50-300ms.
          // Give the deep link a brief grace window before falling back to nonce exchange.
          finalCallbackUrl = await new Promise<string | null>((resolve) => {
            if (capturedUrl) {
              resolve(capturedUrl);
              return;
            }
            const timer = setTimeout(() => {
              resolvePendingUrl = null;
              resolve(capturedUrl);
            }, 600);
            resolvePendingUrl = (url) => {
              clearTimeout(timer);
              resolve(url);
            };
          });
        }
      } finally {
        urlSub.remove();
      }

      if (!finalCallbackUrl) {
        // 1. Check if `app/auth/callback.tsx` already completed sign-in during the Android transition
        const hydrated = queryClient.getQueryData<AuthSessionResponse | null>(
          queryKeys.auth.me()
        );
        if (hydrated?.user && hydrated.token && hydrated.token !== previousToken) {
          return { cancelled: false, session: hydrated };
        }

        // 2. Fallback: claim the single-use server-side handoff created for this OAuth attempt.
        // This guarantees sign-in succeeds even if an Android OEM browser blocked deep-link return
        // and the user simply tapped ✕ to close the browser tab.
        let exchanged: Awaited<ReturnType<typeof authApi.exchangeGoogleOAuthNonce>> | null =
          null;
        try {
          exchanged = await authApi.exchangeGoogleOAuthNonce(mobileNonce);
        } catch {
          exchanged = null;
        }

        if (exchanged?.status === "success" && exchanged.token) {
          const session = await finalizeGoogleOAuthToken(
            exchanged.token,
            queryClient
          );
          return { cancelled: false, session };
        }
        if (exchanged?.status === "error") {
          if (exchanged.error === "google_cancelled") {
            return { cancelled: true };
          }
          throw new Error(
            formatGoogleOAuthError(exchanged.error, exchanged.errorDescription)
          );
        }

        return { cancelled: true };
      }

      const errorCode = getQueryParam(finalCallbackUrl, "error");
      if (errorCode) {
        if (errorCode === "google_cancelled") {
          return { cancelled: true };
        }
        const errorDescription = getQueryParam(
          finalCallbackUrl,
          "error_description"
        );
        throw new Error(formatGoogleOAuthError(errorCode, errorDescription));
      }

      const token = getQueryParam(finalCallbackUrl, "token");
      if (!token) {
        throw new Error("No session token was returned from Google sign-in.");
      }

      const session = await finalizeGoogleOAuthToken(token, queryClient);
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

export function useUploadKycDocumentMutation() {
  return useMutation({
    mutationFn: (payload: UploadKycDocumentPayload) =>
      authApi.uploadKycDocument(payload),
  });
}

export function useBackendNotifications(enabled = true) {
  return useQuery({
    queryKey: queryKeys.notifications.all,
    enabled,
    staleTime: 1000 * 30,
    refetchInterval: 1000 * 45,
    queryFn: () => authApi.getNotifications(),
  });
}

export function useMarkNotificationsReadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { ids?: string[]; markAll?: boolean }) =>
      authApi.markNotificationsRead(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await unregisterDevicePushToken();
      await authApi.logout();
    },
    onSettled: () => {
      queryClient.setQueryData(queryKeys.auth.me(), null);
      queryClient.clear();
    },
  });
}
