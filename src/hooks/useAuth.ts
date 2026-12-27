import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import type { AuthSessionResponse, MobileRole } from "@/types/api";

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

  if (
    user.onboardingStatus === "not_started" ||
    user.onboardingStatus === "in_progress"
  ) {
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
      return authApi.getMe();
    },
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: LoginPayload) => authApi.login(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.auth.me(), data);
    },
  });
}

export function useRegisterMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RegisterPayload) => authApi.register(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.auth.me(), data);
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
