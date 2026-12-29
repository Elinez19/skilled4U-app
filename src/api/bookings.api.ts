import { apiClient } from "@/lib/apiClient";
import type {
  ApiArtisanAvailability,
  ApiBooking,
  ApiMatchedArtisan,
  BookingStatus,
} from "@/types/api";

export interface CreateBookingPayload {
  artisanId: string;
  artisanName?: string;
  categoryId?: string | null;
  serviceTitle: string;
  description?: string;
  bookingMode?: "express" | "scheduled";
  scheduledDate?: string;
  scheduledTime?: string;
  scheduledStartAt?: string;
  durationMinutes?: number;
  timezoneOffsetMinutes?: number;
  bringMaterials?: boolean;
  promoCode?: string | null;
  idempotencyKey?: string;
  expectedTotal?: number;
  address?: string;
  agreedAmount?: number;
  clientPhone?: string;
}

export interface UpdateBookingStatusPayload {
  id: string;
  status: BookingStatus;
  expectedVersion?: number;
  completionPin?: string;
  cancellationReason?: string;
}

export interface MatchArtisansPayload {
  categoryId?: string | null;
  trade?: string;
  mode?: "express" | "scheduled";
  latitude?: number;
  longitude?: number;
  limit?: number;
}

export const bookingsApi = {
  list: () => apiClient.get<ApiBooking[]>("/bookings"),
  create: (payload: CreateBookingPayload) =>
    apiClient.post<ApiBooking>("/bookings", payload, {
      headers: payload.idempotencyKey
        ? { "Idempotency-Key": payload.idempotencyKey }
        : undefined,
    }),
  updateStatus: (payload: UpdateBookingStatusPayload) =>
    apiClient.patch<ApiBooking>("/bookings", payload),
  verifyPin: (bookingId: string, pin: string) =>
    apiClient.post<ApiBooking>(
      `/bookings/${encodeURIComponent(bookingId)}/verify-pin`,
      { pin }
    ),
  getArtisanAvailability: (
    artisanId: string,
    date: string,
    tzOffset = -new Date().getTimezoneOffset()
  ) =>
    apiClient.get<ApiArtisanAvailability>(
      `/artisans/${encodeURIComponent(artisanId)}/availability?date=${encodeURIComponent(date)}&tzOffset=${encodeURIComponent(String(tzOffset))}`
    ),
  matchArtisans: (payload: MatchArtisansPayload) =>
    apiClient.post<ApiMatchedArtisan[]>("/bookings/match", payload),
};
