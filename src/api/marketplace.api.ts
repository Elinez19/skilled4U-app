import { apiClient } from "@/lib/apiClient";
import type { ApiArtisan, ApiCategory, ApiReview } from "@/types/api";

export interface UpdateArtisanMePayload {
  isOnline?: boolean;
  trade?: string;
  categoryId?: string | null;
  hourlyRateNumeric?: number;
  about?: string;
  skills?: string[];
  portfolioImages?: string[];
  profileImage?: string;
  city?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
}

export interface CreateReviewPayload {
  bookingId: string;
  rating: number;
  comment: string;
  serviceTitle?: string;
}

export const marketplaceApi = {
  getCategories: () =>
    apiClient.get<ApiCategory[]>("/categories", { skipAuth: true }),

  getArtisans: (params?: { kycStatus?: string }) => {
    const query = params?.kycStatus
      ? `?kycStatus=${encodeURIComponent(params.kycStatus)}`
      : "";
    return apiClient.get<ApiArtisan[]>(`/artisans${query}`);
  },

  getArtisanMe: () => apiClient.get<ApiArtisan>("/artisans/me"),

  updateArtisanMe: (payload: UpdateArtisanMePayload) =>
    apiClient.patch<ApiArtisan>("/artisans/me", payload),

  getArtisanReviews: (artisanId: string, verifiedOnly = true) =>
    apiClient.get<ApiReview[]>(
      `/reviews?artisanId=${encodeURIComponent(artisanId)}&verifiedOnly=${verifiedOnly}`,
      { skipAuth: true }
    ),

  createReview: (payload: CreateReviewPayload) =>
    apiClient.post<ApiReview>("/reviews", payload),
};
