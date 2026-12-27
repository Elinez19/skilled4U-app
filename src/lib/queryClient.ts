import NetInfo from "@react-native-community/netinfo";
import { focusManager, onlineManager, QueryClient } from "@tanstack/react-query";
import { AppState, type AppStateStatus, Platform } from "react-native";
import { ApiError } from "@/lib/apiClient";

// Sync React Query online state with native network connectivity
onlineManager.setEventListener((setOnline) => {
  return NetInfo.addEventListener((state) => {
    setOnline(Boolean(state.isConnected ?? true));
  });
});

// Refetch stale queries when the user returns to the app (e.g. after Bachs.io checkout)
let appStateSubscribed = false;
export function attachAppStateFocusListener() {
  if (appStateSubscribed || Platform.OS === "web") return () => {};
  appStateSubscribed = true;

  const subscription = AppState.addEventListener(
    "change",
    (status: AppStateStatus) => {
      focusManager.setFocused(status === "active");
    }
  );

  return () => {
    subscription.remove();
    appStateSubscribed = false;
  };
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2, // 2 minutes
      gcTime: 1000 * 60 * 15, // 15 minutes
      retry: (failureCount, error) => {
        if (error instanceof ApiError) {
          if ([400, 401, 403, 404, 409, 422, 429].includes(error.status)) {
            return false;
          }
        }
        return failureCount < 2;
      },
    },
    mutations: {
      retry: false,
    },
  },
});
