import { apiClient } from "@/lib/apiClient";
import type {
  ApiBankOption,
  ApiPayment,
  ApiResolveBankAccountResponse,
} from "@/types/api";

export interface InitializePaymentPayload {
  bookingId: string;
  paymentMethod?: "card" | "bank_transfer" | "mobile_money" | "usdt";
  currency?: "NGN" | "USD" | "GHS" | "KES" | "USDT";
  callbackUrl?: string;
  cancelUrl?: string;
}

export interface InitializePaymentResponse {
  data: ApiPayment;
  checkout: {
    reference?: string;
    checkoutSessionId?: string;
    transactionId: string;
    checkoutUrl: string;
    platformFee: number;
    artisanPayout: number;
    mode?: "live" | "bachs_sandbox" | "mock_sandbox";
  };
  idempotent?: boolean;
}

export interface VerifyPaymentResponse {
  data: ApiPayment;
  synced: boolean;
  gatewayStatus: string | null;
  bookingPaymentStatus: string | null;
}

export const paymentsApi = {
  list: () => apiClient.get<ApiPayment[]>("/payments"),

  initialize: (payload: InitializePaymentPayload) =>
    apiClient.post<InitializePaymentResponse>("/payments/initialize", payload, {
      rawResponse: true,
    }),

  verify: (paymentIdOrBookingId: string) =>
    apiClient.get<VerifyPaymentResponse>(
      `/payments/${encodeURIComponent(paymentIdOrBookingId)}/verify`,
      { rawResponse: true }
    ),

  release: (paymentId: string) =>
    apiClient.post<ApiPayment>("/payments/release", { paymentId }),

  listBanks: () => apiClient.get<ApiBankOption[]>("/banks"),

  resolveBankAccount: (payload: { bankCode: string; accountNumber: string }) =>
    apiClient.post<ApiResolveBankAccountResponse>("/banks/resolve", payload),
};
