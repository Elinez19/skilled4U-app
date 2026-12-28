import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  marketplaceApi,
  type ArtisanReviewsQueryParams,
  type CreateReviewPayload,
  type UpdateReviewPayload,
} from "@/api/marketplace.api";
import { queryKeys } from "@/api/queryKeys";

export function useArtisanReviews(
  artisanId: string | null | undefined,
  params: ArtisanReviewsQueryParams = {}
) {
  return useQuery({
    queryKey: queryKeys.reviews.byArtisan(artisanId || "", {
      rating: params.rating ?? null,
      sort: params.sort ?? "newest",
    }),
    queryFn: () =>
      marketplaceApi.getArtisanReviewsWithSummary(artisanId!, params),
    enabled: Boolean(artisanId),
  });
}

export function useMyReviews(enabled = true) {
  return useQuery({
    queryKey: queryKeys.reviews.mine(),
    queryFn: () => marketplaceApi.getMyReviews(true),
    enabled,
  });
}

export function useBookingReview(
  bookingId: string | null | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.reviews.byBooking(bookingId || ""),
    queryFn: () => marketplaceApi.getBookingReview(bookingId!),
    enabled: Boolean(bookingId) && enabled,
  });
}

export function useCreateReviewMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateReviewPayload) =>
      marketplaceApi.createReview(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.artisans.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me() });
    },
  });
}

export function useUpdateReviewMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateReviewPayload }) =>
      marketplaceApi.updateReview(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.artisans.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}

export function useReplyToReviewMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reply }: { id: string; reply: string }) =>
      marketplaceApi.replyToReview(id, reply),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.artisans.me() });
    },
  });
}

export function useUploadReviewPhotoMutation() {
  return useMutation({
    mutationFn: (payload: {
      dataUri: string;
      captureSource?: "camera" | "gallery";
    }) => marketplaceApi.uploadReviewPhoto(payload),
  });
}
