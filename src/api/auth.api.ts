import {
  apiClient,
  clearStoredSessionToken,
  getApiBaseUrl,
  setStoredSessionToken,
} from "@/lib/apiClient";
import type {
  ApiNotification,
  AuthSessionResponse,
  MobileRole,
} from "@/types/api";

export interface LoginPayload {
  email: string;
  password: string;
  portal: MobileRole;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: "client" | "artisan";
  phone?: string;
  city?: string;
  address?: string;
  trade?: string;
  categoryId?: string;
  hourlyRateNumeric?: number;
}

export interface VerifyOtpPayload {
  email: string;
  action: "send" | "verify-email" | "sign-in" | "reset-password";
  otp?: string;
  type?: "sign-in" | "email-verification" | "forget-password";
  portal?: MobileRole;
  newPassword?: string;
}

export interface GoogleAuthPayload {
  idToken: string;
  accessToken?: string;
  portal: MobileRole;
  role: "client" | "artisan";
}

export type GoogleOAuthExchangeResponse =
  | { status: "pending" }
  | { status: "success"; token: string; role: string }
  | { status: "error"; error: string; errorDescription?: string };

export interface CustomerOnboardingPayload {
  name?: string;
  phone: string;
  city: string;
  address?: string;
}

export interface ArtisanOnboardingPayload {
  step?:
    | "personal_trade"
    | "location"
    | "skills_portfolio"
    | "trade_profile"
    | "kyc_submission"
    | "complete_all";
  name?: string;
  phone?: string;
  city?: string;
  address?: string;
  trade?: string;
  categoryId?: string | null;
  hourlyRateNumeric?: number;
  about?: string;
  skills?: string[];
  portfolioImages?: string[];
  profileImage?: string;
  yearsOfExperience?: string;
  serviceRadiusKm?: number;
  latitude?: number;
  longitude?: number;
  ninNumber?: string;
  bankName?: string;
  bankCode?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
  kycSelfieUrl?: string;
  kycSelfieSource?: "camera" | "gallery";
  kycIdDocumentUrl?: string;
  kycIdBackUrl?: string | null;
  kycProofOfAddressUrl?: string | null;
  tradeCertificateUrl?: string | null;
  kycIdType?:
    | "nin_slip"
    | "national_id"
    | "drivers_license"
    | "voters_card"
    | "passport";
  guarantorName?: string;
  guarantorPhone?: string;
  guarantorRelationship?: string;
  termsAccepted?: boolean;
  termsVersion?: string;
}

export interface UploadKycDocumentPayload {
  documentType:
    | "selfie"
    | "id_front"
    | "id_back"
    | "proof_of_address"
    | "trade_certificate"
    | "portfolio"
    | "avatar"
    | "review_photo";
  dataUri: string;
  captureSource?: "camera" | "gallery";
}

export interface UpdateMePayload {
  name?: string;
  phone?: string;
  city?: string;
  address?: string;
  image?: string;
}

export const authApi = {
  async login(payload: LoginPayload): Promise<AuthSessionResponse> {
    const data = await apiClient.post<AuthSessionResponse>(
      "/auth/login",
      payload,
      { skipAuth: true }
    );
    if (data.token) {
      await setStoredSessionToken(data.token);
    }
    return data;
  },

  async register(payload: RegisterPayload): Promise<AuthSessionResponse> {
    const data = await apiClient.post<AuthSessionResponse>(
      "/auth/register",
      payload,
      { skipAuth: true }
    );
    if (data.token) {
      await setStoredSessionToken(data.token);
    }
    return data;
  },

  async verifyOtp(payload: VerifyOtpPayload): Promise<AuthSessionResponse & { verified?: boolean; sent?: boolean }> {
    const data = await apiClient.post<
      AuthSessionResponse & { verified?: boolean; sent?: boolean }
    >("/auth/verify-otp", payload, { skipAuth: true });
    if (data.token) {
      await setStoredSessionToken(data.token);
    }
    return data;
  },

  buildGoogleOAuthUrl(params: {
    portal: MobileRole;
    role: "client" | "artisan";
    callbackUrl: string;
    mobileNonce?: string;
  }): string {
    const url = new URL(`${getApiBaseUrl()}/auth/google`);
    url.searchParams.set("portal", params.portal);
    url.searchParams.set("role", params.role);
    url.searchParams.set("callbackUrl", params.callbackUrl);
    if (params.mobileNonce) {
      url.searchParams.set("mobileNonce", params.mobileNonce);
    }
    return url.toString();
  },

  async exchangeGoogleOAuthNonce(
    nonce: string
  ): Promise<GoogleOAuthExchangeResponse> {
    return apiClient.post<GoogleOAuthExchangeResponse>(
      "/auth/google/exchange",
      { nonce },
      { skipAuth: true }
    );
  },

  async completeGoogleOAuthSession(token: string): Promise<AuthSessionResponse> {
    await setStoredSessionToken(token);
    try {
      const session = await authApi.getMe();
      return { ...session, token };
    } catch (error) {
      await clearStoredSessionToken();
      throw error;
    }
  },

  async googleAuth(payload: GoogleAuthPayload): Promise<AuthSessionResponse> {
    const data = await apiClient.post<AuthSessionResponse>(
      "/auth/google",
      payload,
      { skipAuth: true }
    );
    if (data.token) {
      await setStoredSessionToken(data.token);
    }
    return data;
  },

  async forgotPassword(payload: {
    email: string;
    portal?: MobileRole;
    deliveryMethod?: "otp" | "link" | "both";
  }): Promise<{ email: string; sent: boolean }> {
    return apiClient.post("/auth/forgot-password", {
      deliveryMethod: "otp",
      ...payload,
    }, { skipAuth: true });
  },

  async resetPassword(payload: {
    email: string;
    otp: string;
    newPassword: string;
    portal?: MobileRole;
  }): Promise<{ email?: string; sessionsRevoked: boolean }> {
    return apiClient.post("/auth/reset-password", payload, { skipAuth: true });
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
    revokeOtherSessions?: boolean;
  }): Promise<{ success: boolean }> {
    return apiClient.post("/auth/change-password", payload);
  },

  async getMe(): Promise<AuthSessionResponse> {
    return apiClient.get<AuthSessionResponse>("/auth/me");
  },

  async updateMe(payload: UpdateMePayload): Promise<AuthSessionResponse> {
    return apiClient.patch<AuthSessionResponse>("/auth/me", payload);
  },

  async completeCustomerOnboarding(
    payload: CustomerOnboardingPayload
  ): Promise<AuthSessionResponse> {
    return apiClient.post<AuthSessionResponse>(
      "/auth/onboarding/customer",
      payload
    );
  },

  async submitArtisanOnboarding(
    payload: ArtisanOnboardingPayload
  ): Promise<AuthSessionResponse> {
    return apiClient.post<AuthSessionResponse>(
      "/auth/onboarding/artisan",
      payload
    );
  },

  async uploadKycDocument(
    payload: UploadKycDocumentPayload
  ): Promise<{ id: string; url: string; mimeType: string; sizeBytes: number }> {
    return apiClient.post("/uploads/kyc", payload);
  },

  async getNotifications(): Promise<{
    notifications: ApiNotification[];
    unreadCount: number;
  }> {
    return apiClient.get("/notifications?limit=40");
  },

  async markNotificationsRead(payload: {
    ids?: string[];
    markAll?: boolean;
  }): Promise<{ updated: boolean }> {
    return apiClient.patch("/notifications", payload);
  },

  async registerPushToken(payload: {
    token: string;
    platform: "ios" | "android" | "web" | "unknown";
    deviceId?: string;
  }): Promise<{ id: string; token: string }> {
    return apiClient.post("/notifications/push-token", payload);
  },

  async removePushToken(token?: string): Promise<{ removed: boolean }> {
    const query = token ? `?token=${encodeURIComponent(token)}` : "";
    return apiClient.delete(`/notifications/push-token${query}`);
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post("/auth/logout");
    } catch {
      // Clear local session even if server token already expired
    } finally {
      await clearStoredSessionToken();
    }
  },
};
