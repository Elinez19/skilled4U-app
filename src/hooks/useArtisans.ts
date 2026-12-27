import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  marketplaceApi,
  type UpdateArtisanMePayload,
} from "@/api/marketplace.api";
import { queryKeys } from "@/api/queryKeys";
import type { AuthSessionResponse } from "@/types/api";

export function useArtisans(params?: { kycStatus?: string; enabled?: boolean }) {
  const { enabled = true, kycStatus } = params ?? {};
  return useQuery({
    queryKey: queryKeys.artisans.list(kycStatus ? { kycStatus } : undefined),
    queryFn: () => marketplaceApi.getArtisans(kycStatus ? { kycStatus } : undefined),
    enabled,
  });
}

export function useArtisanMe(enabled = true) {
  return useQuery({
    queryKey: queryKeys.artisans.me(),
    queryFn: marketplaceApi.getArtisanMe,
    enabled,
  });
}

export function useUpdateArtisanMeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateArtisanMePayload) =>
      marketplaceApi.updateArtisanMe(payload),
    onSuccess: (updatedArtisan) => {
      queryClient.setQueryData(queryKeys.artisans.me(), updatedArtisan);
      queryClient.setQueryData<AuthSessionResponse | null>(
        queryKeys.auth.me(),
        (prev) =>
          prev
            ? {
                ...prev,
                artisanProfile: updatedArtisan,
              }
            : prev
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.artisans.all });
    },
  });
}
