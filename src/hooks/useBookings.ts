import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  bookingsApi,
  type CreateBookingAdjustmentPayload,
  type CreateBookingPayload,
  type MatchArtisansPayload,
  type StartDispatchWavePayload,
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

export function useStartDispatchWaveMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: StartDispatchWavePayload) =>
      bookingsApi.startDispatchWave(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}

export function useArtisanOffers(enabled = true) {
  return useQuery({
    queryKey: queryKeys.bookings.offers(),
    queryFn: bookingsApi.getArtisanOffers,
    enabled,
    refetchInterval: enabled ? 8_000 : false,
    staleTime: 4_000,
  });
}

export function useDispatchWaveStatus(
  bookingId: string | null | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.bookings.wave(bookingId || ""),
    queryFn: () => bookingsApi.getDispatchWaveStatus(bookingId!),
    enabled: Boolean(enabled && bookingId),
    refetchInterval: enabled && bookingId ? 4_000 : false,
    staleTime: 2_000,
  });
}

export function useRespondToOfferMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      offerId,
      action,
    }: {
      offerId: string;
      action: "accept" | "decline";
    }) => bookingsApi.respondToOffer(offerId, action),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.offers() });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}

export function useUpdateArtisanLocationMutation() {
  return useMutation({
    mutationFn: ({
      latitude,
      longitude,
    }: {
      latitude: number;
      longitude: number;
    }) => bookingsApi.updateArtisanLocation(latitude, longitude),
  });
}

export function useBookingAdjustments(
  bookingId: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.bookings.adjustments(bookingId || ""),
    queryFn: () => bookingsApi.getAdjustments(bookingId!),
    enabled: Boolean(enabled && bookingId && bookingId.startsWith("bk_")),
    staleTime: 10_000,
  });
}

export function useCreateBookingAdjustmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      bookingId,
      payload,
    }: {
      bookingId: string;
      payload: CreateBookingAdjustmentPayload;
    }) => bookingsApi.createAdjustment(bookingId, payload),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.bookings.adjustments(vars.bookingId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}

export function useRespondBookingAdjustmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      bookingId,
      adjustmentId,
      action,
    }: {
      bookingId: string;
      adjustmentId: string;
      action: "approve" | "reject";
    }) => bookingsApi.respondAdjustment(bookingId, { adjustmentId, action }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.bookings.adjustments(vars.bookingId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}
