import { apiClient } from "@/lib/apiClient";
import type {
  ApiBooking,
  ApiJobPosting,
  ApiJobQuote,
  JobPostingUrgency,
} from "@/types/api";

export interface CreateJobPostingPayload {
  categoryId?: string | null;
  trade: string;
  title: string;
  description: string;
  requirements?: string[];
  photos?: string[];
  address: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  preferredDate?: string | null;
  preferredTime?: string | null;
  urgency?: JobPostingUrgency;
  budgetMin: number;
  budgetMax: number;
}

export interface SubmitJobQuotePayload {
  laborFee: number;
  materialsFee: number;
  estimatedDuration: string;
  warrantyDays?: number;
  note?: string;
}

export interface AcceptJobQuotePayload {
  quoteId: string;
  scheduledDate?: string;
  scheduledTime?: string;
  timezoneOffsetMinutes?: number;
}

export const jobPostingsApi = {
  list: (params?: {
    mine?: boolean;
    trade?: string;
    lat?: number;
    lon?: number;
  }) => {
    const search = new URLSearchParams();
    if (params?.mine) search.set("mine", "true");
    if (params?.trade && params.trade !== "all") {
      search.set("trade", params.trade);
    }
    if (typeof params?.lat === "number") search.set("lat", String(params.lat));
    if (typeof params?.lon === "number") search.set("lon", String(params.lon));
    const qs = search.toString();
    return apiClient.get<ApiJobPosting[]>(`/job-postings${qs ? `?${qs}` : ""}`);
  },

  getById: (id: string) =>
    apiClient.get<ApiJobPosting>(`/job-postings/${encodeURIComponent(id)}`),

  create: (payload: CreateJobPostingPayload) =>
    apiClient.post<ApiJobPosting>("/job-postings", payload),

  cancel: (id: string) =>
    apiClient.patch<ApiJobPosting>(`/job-postings/${encodeURIComponent(id)}`, {
      status: "cancelled",
    }),

  submitQuote: (postingId: string, payload: SubmitJobQuotePayload) =>
    apiClient.post<ApiJobQuote>(
      `/job-postings/${encodeURIComponent(postingId)}/quotes`,
      payload
    ),

  acceptQuote: (postingId: string, payload: AcceptJobQuotePayload) =>
    apiClient.post<{
      booking: ApiBooking;
      quote: ApiJobQuote;
      jobPosting: ApiJobPosting;
    }>(`/job-postings/${encodeURIComponent(postingId)}/accept-quote`, payload),
};
