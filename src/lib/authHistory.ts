import AsyncStorage from "@react-native-async-storage/async-storage";
import { getStoredSessionToken } from "@/lib/apiClient";
import type { MobileRole } from "@/types/api";

const HAS_AUTHENTICATED_KEY = "skilled4u_has_authenticated";
const LAST_AUTH_ROLE_KEY = "skilled4u_last_auth_role";

export interface AuthHistory {
  hasAuthenticated: boolean;
  lastRole: MobileRole;
}

/**
 * Records that this device has completed sign-up or sign-in at least once.
 * Intentionally preserved on sign-out so returning users skip onboarding screens.
 */
export async function markUserHasAuthenticated(role?: MobileRole): Promise<void> {
  try {
    const ops: [string, string][] = [[HAS_AUTHENTICATED_KEY, "true"]];
    if (role) {
      ops.push([LAST_AUTH_ROLE_KEY, role]);
    }
    await AsyncStorage.multiSet(ops);
  } catch {
    // ignore storage errors
  }
}

export async function getAuthHistory(): Promise<AuthHistory> {
  try {
    const [flag, savedRole, draftRaw, storedToken] = await Promise.all([
      AsyncStorage.getItem(HAS_AUTHENTICATED_KEY),
      AsyncStorage.getItem(LAST_AUTH_ROLE_KEY),
      AsyncStorage.getItem("skilled4u_user_draft"),
      getStoredSessionToken(),
    ]);

    let draftEmail = "";
    let draftRole: MobileRole = "customer";
    if (draftRaw) {
      try {
        const parsed = JSON.parse(draftRaw);
        if (typeof parsed.email === "string") draftEmail = parsed.email.trim();
        if (parsed.role === "artisan") draftRole = "artisan";
      } catch {
        // ignore malformed draft
      }
    }

    const lastRole: MobileRole =
      savedRole === "artisan"
        ? "artisan"
        : savedRole === "customer"
          ? "customer"
          : draftRole;

    const hasAuthenticated =
      flag === "true" || Boolean(storedToken) || Boolean(draftEmail);

    return { hasAuthenticated, lastRole };
  } catch {
    return { hasAuthenticated: false, lastRole: "customer" };
  }
}
