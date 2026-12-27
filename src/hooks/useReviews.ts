import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  marketplaceApi,
  type CreateReviewPayload,
} from "@/api/marketplace.api";
import { queryKeys } from "@/api/queryKeys";

export function useArtisanReviews(artisanId: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.reviews.byArtisan(artisanId || ""),
    queryFn: () => marketplaceApi.getArtisanReviews(artisanId!),
    enabled: Boolean(artisanId),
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
    },
  });
}
