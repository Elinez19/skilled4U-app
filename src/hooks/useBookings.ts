import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  bookingsApi,
  type CreateBookingPayload,
  type UpdateBookingStatusPayload,
} from "@/api/bookings.api";
import { queryKeys } from "@/api/queryKeys";
import type { ApiBooking } from "@/types/api";

export function useBookings(enabled = true) {
  return useQuery({
    queryKey: queryKeys.bookings.all,
    queryFn: bookingsApi.list,
    enabled,
  });
}

export function useCreateBookingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateBookingPayload) => bookingsApi.create(payload),
    onSuccess: (created) => {
      queryClient.setQueryData<ApiBooking[]>(queryKeys.bookings.all, (prev) =>
        prev ? [created, ...prev] : [created]
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}

export function useUpdateBookingStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateBookingStatusPayload) =>
      bookingsApi.updateStatus(payload),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.bookings.all });
      const previous = queryClient.getQueryData<ApiBooking[]>(
        queryKeys.bookings.all
      );
      if (previous) {
        queryClient.setQueryData<ApiBooking[]>(
          queryKeys.bookings.all,
          previous.map((b) =>
            b.id === variables.id ? { ...b, status: variables.status } : b
          )
        );
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.bookings.all, context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}
