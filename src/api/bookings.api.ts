import { apiClient } from "@/lib/apiClient";
import type { ApiBooking, BookingStatus } from "@/types/api";

export interface CreateBookingPayload {
  artisanId: string;
  artisanName?: string;
  categoryId?: string | null;
  serviceTitle: string;
  description?: string;
  scheduledDate?: string;
  scheduledTime?: string;
  address?: string;
  agreedAmount: number;
  clientPhone?: string;
}

export interface UpdateBookingStatusPayload {
  id: string;
  status: BookingStatus;
}

export const bookingsApi = {
  list: () => apiClient.get<ApiBooking[]>("/bookings"),
  create: (payload: CreateBookingPayload) =>
    apiClient.post<ApiBooking>("/bookings", payload),
  updateStatus: (payload: UpdateBookingStatusPayload) =>
    apiClient.patch<ApiBooking>("/bookings", payload),
};
