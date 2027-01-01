import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import {
  paymentsApi,
  type InitializePaymentPayload,
  type InitializePaymentResponse,
} from "@/api/payments.api";
import { queryKeys } from "@/api/queryKeys";
import { ApiError, resolveBackendOrigin } from "@/lib/apiClient";
import type { ApiPayment } from "@/types/api";

export interface CompletedPaymentInitResult extends InitializePaymentResponse {
  verifiedPayment: ApiPayment;
  isPaid: boolean;
  wasCancelled?: boolean;
}

export interface VerifiedPaymentCheckResult {
  payment: ApiPayment;
  isPaid: boolean;
  bookingPaymentStatus: string | null;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isPaymentFunded(
  payment: Pick<ApiPayment, "status" | "escrowStatus"> | null | undefined
): boolean {
  if (!payment) return false;
  return (
    payment.status === "escrowed" ||
    payment.status === "settling" ||
    payment.status === "settled" ||
    payment.escrowStatus === "held" ||
    payment.escrowStatus === "released"
  );
}

function isLocalhostUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return url.includes("localhost") || url.includes("127.0.0.1");
  }
}

function assertValidCheckoutUrl(checkoutUrl: string | null | undefined): string {
  const trimmed = (checkoutUrl || "").trim();
  if (!trimmed || (!trimmed.startsWith("https://") && !trimmed.startsWith("http://"))) {
    throw new Error(
      "Payment gateway did not return a valid checkout URL. Please try again."
    );
  }

  if (trimmed.includes("/admin/payments")) {
    throw new Error(
      "Payment checkout is misconfigured on the server (returned an admin URL). Please contact support or try again shortly."
    );
  }

  let backendIsLocal = false;
  try {
    backendIsLocal = isLocalhostUrl(resolveBackendOrigin());
  } catch {
    backendIsLocal = false;
  }

  if (!backendIsLocal && isLocalhostUrl(trimmed)) {
    throw new Error(
      "Payment gateway returned a localhost checkout link from a live server. Please update backend payment settings and try again."
    );
  }

  return trimmed;
}

function parseCallbackStatus(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = Linking.parse(url);
    const raw = parsed.queryParams?.paymentStatus ?? parsed.queryParams?.status;
    return typeof raw === "string" ? raw.toLowerCase() : null;
  } catch {
    return null;
  }
}

export function usePayments(enabled = true) {
  return useQuery({
    queryKey: queryKeys.payments.all,
    queryFn: paymentsApi.list,
    enabled,
  });
}

export function useNigerianBanks(enabled = true) {
  return useQuery({
    queryKey: ["banks", "NG"],
    queryFn: paymentsApi.listBanks,
    enabled,
    staleTime: 1000 * 60 * 60 * 12,
  });
}

export function useResolveBankAccountMutation() {
  return useMutation({
    mutationFn: (payload: { bankCode: string; accountNumber: string }) =>
      paymentsApi.resolveBankAccount(payload),
  });
}

export function useVerifyPaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      paymentIdOrBookingId: string
    ): Promise<VerifiedPaymentCheckResult> => {
      const res = await paymentsApi.verify(paymentIdOrBookingId);
      const payment = res.data;
      return {
        payment,
        isPaid:
          isPaymentFunded(payment) ||
          res.bookingPaymentStatus === "escrowed" ||
          res.bookingPaymentStatus === "released",
        bookingPaymentStatus: res.bookingPaymentStatus ?? null,
      };
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.payments.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}

export function useInitializePaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      payload: InitializePaymentPayload
    ): Promise<CompletedPaymentInitResult> => {
      const callbackUrl =
        payload.callbackUrl || Linking.createURL("/booking/confirmation");

      let result: InitializePaymentResponse;
      try {
        result = await paymentsApi.initialize({
          ...payload,
          callbackUrl,
          cancelUrl: payload.cancelUrl || callbackUrl,
        });
      } catch (err) {
        // If server reports ALREADY_PAID, verify and treat as paid so UI heals seamlessly
        if (err instanceof ApiError && err.code === "ALREADY_PAID") {
          const verified = await paymentsApi.verify(payload.bookingId);
          return {
            data: verified.data,
            checkout: {
              reference: verified.data.reference,
              transactionId: verified.data.bachsTransactionId || verified.data.id,
              checkoutUrl: verified.data.checkoutUrl || "",
              platformFee: verified.data.platformFee,
              artisanPayout: verified.data.artisanPayout,
            },
            verifiedPayment: verified.data,
            isPaid: true,
            wasCancelled: false,
          };
        }
        if (
          err instanceof ApiError &&
          (err.code === "PAYMENT_GATEWAY_NOT_CONFIGURED" || err.status === 503)
        ) {
          if (__DEV__) {
            console.warn("[Payments] Gateway unavailable:", err.message);
          }
          throw new ApiError(
            "Payment checkout is temporarily unavailable. Please try again shortly.",
            err.status,
            err.code,
            err.details
          );
        }
        throw err;
      }

      const safeCheckoutUrl = assertValidCheckoutUrl(result.checkout?.checkoutUrl);

      let wasCancelled = false;
      try {
        const sessionRes = await WebBrowser.openAuthSessionAsync(
          safeCheckoutUrl,
          callbackUrl
        );
        if (sessionRes.type === "success") {
          const cbStatus = parseCallbackStatus(sessionRes.url);
          if (cbStatus === "cancelled" || cbStatus === "cancel") {
            wasCancelled = true;
          }
        }
      } catch {
        await WebBrowser.openBrowserAsync(safeCheckoutUrl);
      }

      // Actively verify with Bachs.io upon browser return (progressive backoff handles NIP bank transfer lag)
      let latestPayment: ApiPayment = result.data;
      const retryDelays = wasCancelled ? [0] : [0, 1500, 3000, 4500];

      for (const delayMs of retryDelays) {
        if (delayMs > 0) {
          await sleep(delayMs);
        }
        try {
          const check = await paymentsApi.verify(result.data.id);
          if (check?.data) {
            latestPayment = check.data;
          }
          if (
            isPaymentFunded(latestPayment) ||
            check?.bookingPaymentStatus === "escrowed" ||
            check?.bookingPaymentStatus === "released" ||
            latestPayment.status === "failed"
          ) {
            break;
          }
        } catch {
          // Keep last known payment record if verification check fails transiently
        }
      }

      const isPaid = isPaymentFunded(latestPayment);

      return {
        ...result,
        verifiedPayment: latestPayment,
        isPaid,
        wasCancelled: wasCancelled && !isPaid,
      };
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.payments.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}

export function useReleaseEscrowMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (paymentId: string) => paymentsApi.release(paymentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.payments.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}
