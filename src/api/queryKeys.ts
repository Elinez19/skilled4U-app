export const queryKeys = {
  auth: {
    all: ["auth"] as const,
    me: () => ["auth", "me"] as const,
  },
  notifications: {
    all: ["notifications"] as const,
  },
  categories: {
    all: ["categories"] as const,
  },
  artisans: {
    all: ["artisans"] as const,
    list: (filters?: { kycStatus?: string }) =>
      ["artisans", "list", filters ?? {}] as const,
    me: () => ["artisans", "me"] as const,
  },
  bookings: {
    all: ["bookings"] as const,
  },
  payments: {
    all: ["payments"] as const,
  },
  reviews: {
    all: ["reviews"] as const,
    byArtisan: (artisanId: string) => ["reviews", artisanId] as const,
  },
  support: {
    tickets: () => ["support", "tickets"] as const,
    disputes: () => ["support", "disputes"] as const,
  },
};
