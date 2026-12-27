import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import {
  paymentsApi,
  type InitializePaymentPayload,
} from "@/api/payments.api";
import { queryKeys } from "@/api/queryKeys";

export function usePayments(enabled = true) {
  return useQuery({
    queryKey: queryKeys.payments.all,
    queryFn: paymentsApi.list,
    enabled,
  });
}

export function useInitializePaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: InitializePaymentPayload) => {
      const callbackUrl =
        payload.callbackUrl || Linking.createURL("/(tabs)/jobs");
      const result = await paymentsApi.initialize({
        ...payload,
        callbackUrl,
      });

      if (result.checkout?.checkoutUrl) {
        await WebBrowser.openBrowserAsync(result.checkout.checkoutUrl);
      }

      return result;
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
