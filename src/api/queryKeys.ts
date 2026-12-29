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
    availability: (artisanId: string, date: string) =>
      ["artisans", "availability", artisanId, date] as const,
  },
  bookings: {
    all: ["bookings"] as const,
  },
  payments: {
    all: ["payments"] as const,
  },
  reviews: {
    all: ["reviews"] as const,
    byArtisan: (
      artisanId: string,
      filters?: { rating?: number | null; sort?: "newest" | "highest" | "lowest" }
    ) => ["reviews", "artisan", artisanId, filters ?? {}] as const,
    mine: () => ["reviews", "mine"] as const,
    byBooking: (bookingId: string) => ["reviews", "booking", bookingId] as const,
  },
  support: {
    tickets: () => ["support", "tickets"] as const,
    disputes: () => ["support", "disputes"] as const,
  },
  chat: {
    all: ["chat"] as const,
    conversations: () => ["chat", "conversations"] as const,
    messages: (conversationId: string) =>
      ["chat", "messages", conversationId] as const,
  },
};
