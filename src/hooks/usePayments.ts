import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import {
  paymentsApi,
  type InitializePaymentPayload,
  type InitializePaymentResponse,
} from "@/api/payments.api";
import { queryKeys } from "@/api/queryKeys";
import type { ApiPayment } from "@/types/api";

export interface CompletedPaymentInitResult extends InitializePaymentResponse {
  verifiedPayment: ApiPayment;
  isPaid: boolean;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

export function useInitializePaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      payload: InitializePaymentPayload
    ): Promise<CompletedPaymentInitResult> => {
      const callbackUrl =
        payload.callbackUrl || Linking.createURL("/booking/confirmation");
      const result = await paymentsApi.initialize({
        ...payload,
        callbackUrl,
        cancelUrl: payload.cancelUrl || callbackUrl,
      });

      if (result.checkout?.checkoutUrl) {
        try {
          await WebBrowser.openAuthSessionAsync(
            result.checkout.checkoutUrl,
            callbackUrl
          );
        } catch {
          await WebBrowser.openBrowserAsync(result.checkout.checkoutUrl);
        }
      }

      // Actively verify with Bachs.io upon browser return (with 1 short retry for propagation)
      let latestPayment: ApiPayment = result.data;
      try {
        const firstCheck = await paymentsApi.verify(result.data.id);
        if (firstCheck?.data) {
          latestPayment = firstCheck.data;
        }
        if (latestPayment.status === "initialized") {
          await sleep(1500);
          const secondCheck = await paymentsApi.verify(result.data.id);
          if (secondCheck?.data) {
            latestPayment = secondCheck.data;
          }
        }
      } catch {
        // Keep last known payment record if verification check fails transiently
      }

      const isPaid =
        latestPayment.status === "escrowed" ||
        latestPayment.status === "settling" ||
        latestPayment.status === "settled" ||
        latestPayment.escrowStatus === "held" ||
        latestPayment.escrowStatus === "released";

      return {
        ...result,
        verifiedPayment: latestPayment,
        isPaid,
      };
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}

export function useReleaseEscrowMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (paymentId: string) => paymentsApi.release(paymentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}
