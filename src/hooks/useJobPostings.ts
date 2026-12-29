import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  jobPostingsApi,
  type AcceptJobQuotePayload,
  type CreateJobPostingPayload,
  type SubmitJobQuotePayload,
} from "@/api/jobPostings.api";
import { queryKeys } from "@/api/queryKeys";
import { ApiError } from "@/lib/apiClient";

export function useJobPostings(
  params?: { mine?: boolean; trade?: string; lat?: number; lon?: number },
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.jobPostings.list({
      mine: params?.mine,
      trade: params?.trade,
    }),
    queryFn: async () => {
      try {
        return await jobPostingsApi.list(params);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          return [];
        }
        throw err;
      }
    },
    enabled,
    retry: (count, err) =>
      !(err instanceof ApiError && err.status === 404) && count < 2,
    staleTime: 20_000,
  });
}

export function useJobPosting(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.jobPostings.detail(id || ""),
    queryFn: () => jobPostingsApi.getById(id!),
    enabled: Boolean(enabled && id && id.startsWith("jp_")),
    staleTime: 10_000,
  });
}

export function useCreateJobPostingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateJobPostingPayload) =>
      jobPostingsApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.jobPostings.all });
    },
  });
}

export function useSubmitJobQuoteMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      postingId,
      payload,
    }: {
      postingId: string;
      payload: SubmitJobQuotePayload;
    }) => jobPostingsApi.submitQuote(postingId, payload),
    onSuccess: (_quote, vars) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.jobPostings.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.jobPostings.detail(vars.postingId),
      });
    },
  });
}

export function useAcceptJobQuoteMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      postingId,
      payload,
    }: {
      postingId: string;
      payload: AcceptJobQuotePayload;
    }) => jobPostingsApi.acceptQuote(postingId, payload),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.jobPostings.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.jobPostings.detail(vars.postingId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
  });
}

export function useCancelJobPostingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => jobPostingsApi.cancel(id),
    onSuccess: (_res, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.jobPostings.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.jobPostings.detail(id),
      });
    },
  });
}
