import { apiClient } from "@/lib/apiClient";
import type {
  ApiArtisan,
  ApiCategory,
  ApiReview,
  ApiReviewsWithSummary,
  WouldHireAgainOption,
} from "@/types/api";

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
  comment?: string;
  serviceTitle?: string;
  tags?: string[];
  images?: string[];
  wouldHireAgain?: WouldHireAgainOption | null;
  isPublic?: boolean;
  tipAmount?: number;
}

export interface UpdateReviewPayload {
  rating?: number;
  comment?: string;
  tags?: string[];
  images?: string[];
  wouldHireAgain?: WouldHireAgainOption | null;
  isPublic?: boolean;
}

export interface ArtisanReviewsQueryParams {
  verifiedOnly?: boolean;
  rating?: number | null;
  sort?: "newest" | "highest" | "lowest";
  limit?: number;
  offset?: number;
}

const EMPTY_REVIEW_SUMMARY = {
  averageRating: 0,
  totalReviews: 0,
  distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } as Record<
    1 | 2 | 3 | 4 | 5,
    number
  >,
  wouldHireAgainPercent: null,
  topTags: [],
};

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

  async getArtisanReviewsWithSummary(
    artisanId: string,
    params: ArtisanReviewsQueryParams = {}
  ): Promise<ApiReviewsWithSummary> {
    const search = new URLSearchParams();
    search.set("artisanId", artisanId);
    search.set("verifiedOnly", String(params.verifiedOnly ?? true));
    search.set("includeSummary", "true");
    if (params.rating && params.rating >= 1 && params.rating <= 5) {
      search.set("rating", String(params.rating));
    }
    if (params.sort) {
      search.set("sort", params.sort);
    }
    if (params.limit) {
      search.set("limit", String(params.limit));
    }
    if (params.offset) {
      search.set("offset", String(params.offset));
    }

    const res = await apiClient.get<Partial<ApiReviewsWithSummary>>(
      `/reviews?${search.toString()}`,
      { skipAuth: true, rawResponse: true }
    );
    return {
      data: Array.isArray(res?.data) ? res.data : [],
      total: typeof res?.total === "number" ? res.total : res?.data?.length ?? 0,
      summary: res?.summary ?? EMPTY_REVIEW_SUMMARY,
    };
  },

  async getMyReviews(includeSummary = true): Promise<ApiReviewsWithSummary> {
    const res = await apiClient.get<Partial<ApiReviewsWithSummary>>(
      `/reviews?mine=true&includeSummary=${includeSummary}`,
      { rawResponse: true }
    );
    return {
      data: Array.isArray(res?.data) ? res.data : [],
      total: typeof res?.total === "number" ? res.total : res?.data?.length ?? 0,
      summary: res?.summary ?? EMPTY_REVIEW_SUMMARY,
    };
  },

  async getBookingReview(bookingId: string): Promise<ApiReview | null> {
    const list = await apiClient.get<ApiReview[]>(
      `/reviews?bookingId=${encodeURIComponent(bookingId)}`
    );
    return Array.isArray(list) && list.length > 0 ? list[0] : null;
  },

  createReview: (payload: CreateReviewPayload) =>
    apiClient.post<ApiReview>("/reviews", payload),

  updateReview: (id: string, payload: UpdateReviewPayload) =>
    apiClient.patch<ApiReview>(`/reviews/${encodeURIComponent(id)}`, payload),

  deleteReview: (id: string) =>
    apiClient.delete<{ success: boolean; id: string }>(
      `/reviews/${encodeURIComponent(id)}`
    ),

  replyToReview: (id: string, reply: string) =>
    apiClient.post<ApiReview>(`/reviews/${encodeURIComponent(id)}/reply`, {
      reply,
    }),

  uploadReviewPhoto: (payload: {
    dataUri: string;
    captureSource?: "camera" | "gallery";
  }) =>
    apiClient.post<{ id: string; url: string; mimeType: string; sizeBytes: number }>(
      "/uploads/kyc",
      {
        documentType: "review_photo",
        dataUri: payload.dataUri,
        captureSource: payload.captureSource,
      }
    ),
};
