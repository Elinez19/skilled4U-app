import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  supportApi,
  type CreateDisputePayload,
  type CreateSupportTicketPayload,
} from "@/api/support.api";
import { queryKeys } from "@/api/queryKeys";

export function useSupportTickets(enabled = true) {
  return useQuery({
    queryKey: queryKeys.support.tickets(),
    queryFn: supportApi.listTickets,
    enabled,
  });
}

export function useCreateSupportTicketMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSupportTicketPayload) =>
      supportApi.createTicket(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.support.tickets() });
    },
  });
}

export function useDisputes(enabled = true) {
  return useQuery({
    queryKey: queryKeys.support.disputes(),
    queryFn: supportApi.listDisputes,
    enabled,
  });
}

export function useCreateDisputeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateDisputePayload) =>
      supportApi.createDispute(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.support.disputes() });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}
