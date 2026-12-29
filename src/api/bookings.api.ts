import { apiClient } from "@/lib/apiClient";
import type {
  ApiArtisanAvailability,
  ApiBooking,
  ApiBookingAdjustment,
  ApiBookingOffer,
  ApiDispatchWaveResponse,
  ApiMatchedArtisan,
  ApiOfferWaveStatus,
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

export interface StartDispatchWavePayload {
  categoryId?: string | null;
  trade: string;
  serviceTitle?: string;
  description?: string;
  mode?: "express" | "scheduled";
  address: string;
  latitude?: number;
  longitude?: number;
  bringMaterials?: boolean;
  timezoneOffsetMinutes?: number;
  idempotencyKey?: string;
}

export interface CreateBookingAdjustmentPayload {
  reason: string;
  extraLabor: number;
  extraMaterials: number;
  photoUrl?: string | null;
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
  startDispatchWave: (payload: StartDispatchWavePayload) =>
    apiClient.post<ApiDispatchWaveResponse>("/bookings/dispatch", payload, {
      headers: payload.idempotencyKey
        ? { "Idempotency-Key": payload.idempotencyKey }
        : undefined,
    }),
  getArtisanOffers: () => apiClient.get<ApiBookingOffer[]>("/bookings/offers"),
  getDispatchWaveStatus: (bookingId: string) =>
    apiClient.get<ApiOfferWaveStatus>(
      `/bookings/offers?bookingId=${encodeURIComponent(bookingId)}`
    ),
  respondToOffer: (offerId: string, action: "accept" | "decline") =>
    apiClient.post<ApiBooking | { status: string; cascaded: boolean; exhausted: boolean }>(
      `/bookings/offers/${encodeURIComponent(offerId)}/respond`,
      { action }
    ),
  updateArtisanLocation: (latitude: number, longitude: number) =>
    apiClient.patch<{
      artisanId: string;
      latitude: number;
      longitude: number;
      updatedAt: string;
    }>("/artisans/me/location", { latitude, longitude }),
  getAdjustments: (bookingId: string) =>
    apiClient.get<ApiBookingAdjustment[]>(
      `/bookings/${encodeURIComponent(bookingId)}/adjustments`
    ),
  createAdjustment: (
    bookingId: string,
    payload: CreateBookingAdjustmentPayload
  ) =>
    apiClient.post<ApiBookingAdjustment>(
      `/bookings/${encodeURIComponent(bookingId)}/adjustments`,
      payload
    ),
  respondAdjustment: (
    bookingId: string,
    payload: { adjustmentId: string; action: "approve" | "reject" }
  ) =>
    apiClient.patch<{ adjustment: ApiBookingAdjustment; booking: ApiBooking }>(
      `/bookings/${encodeURIComponent(bookingId)}/adjustments`,
      payload
    ),
};
