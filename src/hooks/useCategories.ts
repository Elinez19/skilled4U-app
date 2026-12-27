import { useQuery } from "@tanstack/react-query";
import { marketplaceApi } from "@/api/marketplace.api";
import { queryKeys } from "@/api/queryKeys";

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories.all,
    queryFn: marketplaceApi.getCategories,
    staleTime: 1000 * 60 * 30, // Categories change infrequently
  });
}
