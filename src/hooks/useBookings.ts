import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  bookingsApi,
  type CreateBookingPayload,
  type MatchArtisansPayload,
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

export function useArtisanAvailability(
  artisanId: string | undefined,
  date: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.artisans.availability(artisanId || "", date || ""),
    queryFn: () => bookingsApi.getArtisanAvailability(artisanId!, date!),
    enabled: Boolean(enabled && artisanId && date),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

export function useCreateBookingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateBookingPayload) => bookingsApi.create(payload),
    onSuccess: (created) => {
      queryClient.setQueryData<ApiBooking[]>(queryKeys.bookings.all, (prev) => {
        if (!prev) return [created];
        const exists = prev.some((b) => b.id === created.id);
        return exists
          ? prev.map((b) => (b.id === created.id ? created : b))
          : [created, ...prev];
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.artisans.all });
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
      queryClient.invalidateQueries({ queryKey: queryKeys.artisans.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all });
    },
  });
}

export function useVerifyBookingPinMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, pin }: { bookingId: string; pin: string }) =>
      bookingsApi.verifyPin(bookingId, pin),
    onSuccess: (updated) => {
      queryClient.setQueryData<ApiBooking[]>(queryKeys.bookings.all, (prev) =>
        prev ? prev.map((b) => (b.id === updated.id ? updated : b)) : [updated]
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.artisans.all });
    },
  });
}

export function useMatchArtisansMutation() {
  return useMutation({
    mutationFn: (payload: MatchArtisansPayload) =>
      bookingsApi.matchArtisans(payload),
  });
}
