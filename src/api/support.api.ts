import { apiClient } from "@/lib/apiClient";
import type { ApiDispute, ApiSupportTicket } from "@/types/api";

export interface CreateSupportTicketPayload {
  requesterName: string;
  subject: string;
  city?: string;
  priority?: "High" | "Normal";
}

export interface CreateDisputePayload {
  bookingId: string;
  reason: string;
}

export const supportApi = {
  listTickets: () => apiClient.get<ApiSupportTicket[]>("/support/tickets"),
  createTicket: (payload: CreateSupportTicketPayload) =>
    apiClient.post<ApiSupportTicket>("/support/tickets", payload),
  listDisputes: () => apiClient.get<ApiDispute[]>("/disputes"),
  createDispute: (payload: CreateDisputePayload) =>
    apiClient.post<ApiDispute>("/disputes", payload),
};
