import { apiClient } from "@/lib/apiClient";
import type { ApiPayment } from "@/types/api";

export interface InitializePaymentPayload {
  bookingId: string;
  paymentMethod?: "card" | "bank_transfer" | "mobile_money" | "usdt";
  currency?: "NGN" | "USD" | "GHS" | "KES" | "USDT";
  callbackUrl?: string;
}

export interface InitializePaymentResponse {
  data: ApiPayment;
  checkout: {
    transactionId: string;
    checkoutUrl: string;
    platformFee: number;
    artisanPayout: number;
  };
}

export const paymentsApi = {
  list: () => apiClient.get<ApiPayment[]>("/payments"),

  initialize: (payload: InitializePaymentPayload) =>
    apiClient.post<InitializePaymentResponse>("/payments/initialize", payload, {
      rawResponse: true,
    }),

  release: (paymentId: string) =>
    apiClient.post<ApiPayment>("/payments/release", { paymentId }),
};
