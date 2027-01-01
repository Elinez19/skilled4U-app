import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ImageSourcePropType } from "react-native";
import Toast from "react-native-toast-message";
import { images } from "../constants/images";
import { Artisan, ARTISANS } from "../data/artisans";
import { Category, POPULAR_CATEGORIES } from "../data/categories";
import { useArtisans, useUpdateArtisanMeMutation } from "../hooks/useArtisans";
import {
  isArtisanPendingApproval as checkArtisanPendingApproval,
  isArtisanSessionVerified,
  toMobileRole,
  useAuthSession,
  useBackendNotifications,
  useMarkNotificationsReadMutation,
} from "../hooks/useAuth";
import {
  useBookings,
  useCreateBookingMutation,
  useUpdateBookingStatusMutation,
  useVerifyBookingPinMutation,
} from "../hooks/useBookings";
import { useCategories } from "../hooks/useCategories";
import {
  useInitializePaymentMutation,
  usePayments,
  useReleaseEscrowMutation,
  useVerifyPaymentMutation,
} from "../hooks/usePayments";
import {
  useCreateReviewMutation,
  useUpdateReviewMutation,
} from "../hooks/useReviews";
import type {
  CreateReviewPayload,
  UpdateReviewPayload,
} from "../api/marketplace.api";
import {
  formatBookingDateTime,
  formatBookingStatusLabel,
  formatLocalYmd,
  formatNaira,
  mapApiArtisanToUi,
  mapApiCategoryToUi,
  mapBookingStatusToTab,
} from "../lib/mappers";
import { resolveMediaUrl } from "../lib/apiClient";
import type {
  ApiArtisan,
  ApiBooking,
  ApiBookingPricingBreakdown,
  ApiPayment,
  ApiUser,
  BookingStatus as ApiBookingStatus,
} from "../types/api";

export type UserRole = "customer" | "artisan";
export type BookingTab = "Upcoming" | "Completed" | "Cancelled";
export type BookingStatus =
  | "Pending"
  | "Confirmed"
  | "On the Way"
  | "Arrived"
  | "In Progress"
  | "Completed"
  | "Cancelled";

export interface LiveBooking {
  id: string;
  bookingCode?: string;
  jobId: string;
  artisanId: string;
  service: string;
  artisanName: string;
  artisanTrade: string;
  clientName: string;
  clientPhone?: string;
  artisanPhone?: string;
  dateTime: string;
  scheduledStartAt?: string;
  price: string;
  priceNumeric: number;
  pricingBreakdown?: ApiBookingPricingBreakdown | null;
  status: BookingStatus;
  paymentStatus?: "unpaid" | "escrowed" | "released" | "refunded" | "refund_pending";
  bookingMode?: "express" | "scheduled";
  version?: number;
  holdExpiresAt?: string | null;
  pinRequiredForCompletion?: boolean;
  cancellationReason?: string | null;
  avatar: ImageSourcePropType;
  jobImage: ImageSourcePropType;
  address: string;
  distance: string;
  etaMinutes: number;
  securityPin: string;
  tab: BookingTab;
  notes?: string;
  isLiveApi?: boolean;
  hasReview?: boolean;
  reviewId?: string | null;
  reviewRating?: number | null;
}

export interface WalletTransaction {
  id: string;
  role: UserRole;
  title: string;
  subtitle: string;
  dateTime: string;
  amount: string;
  isCredit: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  paymentId?: string;
  escrowStatus?: ApiPayment["escrowStatus"];
}

export interface AppNotification {
  id: string;
  category: "Bookings" | "Payments" | "Messages" | "Offers";
  title: string;
  subtitle: string;
  details: string;
  timeAgo: string;
  timeGroup: "new" | "earlier";
  unread: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  amountBadge?: string;
  actionLabel?: string;
  route?: string;
  securityPin?: string;
  counterpartyName?: string;
  counterpartyAvatar?: ImageSourcePropType;
}

export interface NotificationPrefs {
  bookings: boolean;
  liveArrival: boolean;
  payments: boolean;
  messages: boolean;
  offers: boolean;
  cadence: "Instant" | "Summary Digest" | "Urgent Only";
}

export interface LiveAlertData {
  id: string;
  eyebrow: string;
  title: string;
  message: string;
  badgeText?: string;
  securityPin?: string;
  avatar?: ImageSourcePropType;
  primaryLabel: string;
  primaryRoute: string;
  secondaryLabel?: string;
}

export interface CreateBookingInput {
  artisanId?: string;
  categoryId?: string | null;
  service: string;
  artisanName: string;
  artisanTrade?: string;
  dateTime: string;
  bookingMode?: "express" | "scheduled";
  scheduledDate?: string;
  scheduledTime?: string;
  scheduledStartAt?: string;
  bringMaterials?: boolean;
  promoCode?: string | null;
  idempotencyKey?: string;
  expectedTotal?: number;
  clientPhone?: string;
  priceNumeric: number;
  address: string;
  notes?: string;
  paymentMethod?: "card" | "bank_transfer" | "mobile_money" | "usdt" | string;
}

interface MarketplaceContextValue {
  // Auth & live session
  isAuthenticated: boolean;
  isSessionLoading: boolean;
  authUser: ApiUser | null;
  artisanProfile: ApiArtisan | null;
  isArtisanVerified: boolean;
  isArtisanPendingApproval: boolean;
  pendingApprovalModalVisible: boolean;
  pendingApprovalNotice: string | null;
  openPendingApprovalModal: (notice?: string) => void;
  closePendingApprovalModal: () => void;

  role: UserRole;
  setRole: (next: UserRole) => void;
  userName: string;
  userEmail: string;
  userAvatar: string | null;
  setUserAvatar: (uri: string | null) => void;
  savedAddress: string;
  setSavedAddress: (addr: string) => void;
  coords: { lat: number; lon: number };
  setCoords: (next: { lat: number; lon: number }) => void;

  // Live marketplace catalog
  categories: Category[];
  isCategoriesLoading: boolean;
  artisans: Artisan[];
  isArtisansLoading: boolean;
  artisansError: string | null;

  // Live bookings & payments
  bookings: LiveBooking[];
  isBookingsLoading: boolean;
  bookingsError: string | null;
  activeBooking: LiveBooking;
  appliedJobIds: string[];
  payments: ApiPayment[];
  isPaymentsLoading: boolean;
  customerBalance: number;
  artisanBalance: number;
  artisanHeldEscrow: number;
  artisanSettlingTotal: number;
  transactions: WalletTransaction[];
  notifications: AppNotification[];
  notifPrefs: NotificationPrefs;
  liveAlert: LiveAlertData | null;

  createBooking: (input: CreateBookingInput) => LiveBooking;
  createBookingAsync: (input: CreateBookingInput) => Promise<LiveBooking>;
  updateBookingStatus: (bookingId: string, nextStatus: BookingStatus) => void;
  updateBookingStatusAsync: (
    bookingId: string,
    nextStatus: BookingStatus,
    options?: { cancellationReason?: string; completionPin?: string }
  ) => Promise<void>;
  verifyBookingPinAsync: (bookingId: string, pin: string) => Promise<void>;
  cancelBooking: (bookingId: string, reason: string) => void;
  payBookingEscrow: (
    bookingId: string,
    paymentMethod?: "card" | "bank_transfer" | "mobile_money" | "usdt"
  ) => Promise<{
    paymentId: string;
    isPaid: boolean;
    status: string;
    checkoutUrl?: string;
    wasCancelled?: boolean;
  }>;
  verifyBookingPayment: (paymentIdOrBookingId: string) => Promise<{
    paymentId: string;
    isPaid: boolean;
    status: string;
  }>;
  releaseBookingEscrow: (paymentId: string) => Promise<void>;
  submitBookingReview: (input: CreateReviewPayload) => Promise<void>;
  updateBookingReview: (id: string, payload: UpdateReviewPayload) => Promise<void>;
  toggleArtisanOnline: (isOnline: boolean) => Promise<void>;
  isTogglingOnline: boolean;
  refreshMarketplace: () => Promise<void>;

  applyToJobLead: (
    jobId: string,
    title: string,
    budgetNumeric: number,
    clientName: string
  ) => void;
  topUpCustomerWallet: (amount: number, method?: string) => void;
  withdrawArtisanWallet: (amount: number, bankLabel: string) => boolean;
  pushNotification: (
    notif: Omit<AppNotification, "id" | "timeAgo" | "timeGroup" | "unread">
  ) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearAllNotifications: () => void;
  dismissNotification: (id: string) => void;
  updateNotifPrefs: (patch: Partial<NotificationPrefs>) => void;
  triggerLiveAlert: (alert: LiveAlertData) => void;
  dismissLiveAlert: () => void;
}

const INITIAL_BOOKINGS: LiveBooking[] = [
  {
    id: "cb-1",
    jobId: "job-1",
    artisanId: "emeka-okafor",
    service: "Fix leaking kitchen sink",
    artisanName: "Emeka Okafor",
    artisanTrade: "Master Plumber",
    clientName: "Aisha Bello",
    dateTime: "Today • 11:00 AM",
    price: "₦15,000",
    priceNumeric: 15000,
    status: "On the Way",
    avatar: images.artisanEmeka,
    jobImage: images.featuredSinkPipes,
    address: "12 Freedom Street, Wuse 2, Abuja",
    distance: "2.3 km",
    etaMinutes: 12,
    securityPin: "4921",
    tab: "Upcoming",
  },
  {
    id: "cb-2",
    jobId: "job-2",
    artisanId: "aisha-yusuf",
    service: "Install ceiling fan",
    artisanName: "Aisha Yusuf",
    artisanTrade: "Certified Electrician",
    clientName: "John Musa",
    dateTime: "Fri, 16 May • 2:00 PM",
    price: "₦12,000",
    priceNumeric: 12000,
    status: "Confirmed",
    avatar: images.artisanAisha,
    jobImage: images.electricianWork1,
    address: "12 Freedom Street, Wuse 2, Abuja",
    distance: "1.8 km",
    etaMinutes: 20,
    securityPin: "6318",
    tab: "Upcoming",
  },
  {
    id: "cb-3",
    jobId: "job-3",
    artisanId: "tunde-bello",
    service: "Electrical wiring repair",
    artisanName: "Tunde Bello",
    artisanTrade: "Master Carpenter",
    clientName: "Grace Uche",
    dateTime: "Mon, 19 May • 10:00 AM",
    price: "₦18,000",
    priceNumeric: 18000,
    status: "Pending",
    avatar: images.artisanTunde,
    jobImage: images.carpenterWork1,
    address: "12 Freedom Street, Wuse 2, Abuja",
    distance: "3.1 km",
    etaMinutes: 25,
    securityPin: "8042",
    tab: "Upcoming",
  },
  {
    id: "cb-4",
    jobId: "job-4",
    artisanId: "emeka-okafor",
    service: "Bathroom tile repair",
    artisanName: "Emeka Okafor",
    artisanTrade: "Master Plumber",
    clientName: "Chinedu Okafor",
    dateTime: "Sun, 4 May • 10:00 AM",
    price: "₦20,000",
    priceNumeric: 20000,
    status: "Completed",
    avatar: images.artisanEmeka,
    jobImage: images.plumberWork1,
    address: "12 Freedom Street, Wuse 2, Abuja",
    distance: "1.5 km",
    etaMinutes: 0,
    securityPin: "2910",
    tab: "Completed",
  },
];

const INITIAL_TRANSACTIONS: WalletTransaction[] = [
  {
    id: "tx-c1",
    role: "customer",
    title: "Protected Payment — Sink Repair",
    subtitle: "Emeka Okafor • Plumber",
    dateTime: "Today • 10:35 AM",
    amount: "-₦15,000",
    isCredit: false,
    icon: "shield-checkmark-outline",
  },
  {
    id: "tx-c2",
    role: "customer",
    title: "Wallet Top Up",
    subtitle: "Instant Card Funding",
    dateTime: "Yesterday • 4:20 PM",
    amount: "+₦25,000",
    isCredit: true,
    icon: "card-outline",
  },
  {
    id: "tx-a1",
    role: "artisan",
    title: "Job Payout Released",
    subtitle: "Bathroom pipe replacement",
    dateTime: "Today • 10:00 AM",
    amount: "+₦20,000",
    isCredit: true,
    icon: "construct-outline",
  },
  {
    id: "tx-a2",
    role: "artisan",
    title: "Instant Bank Withdrawal",
    subtitle: "GTBank •••• 4821",
    dateTime: "2 days ago • 9:00 AM",
    amount: "-₦20,000",
    isCredit: false,
    icon: "wallet-outline",
  },
];

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: "n-1",
    category: "Bookings",
    title: "Emeka Okafor is 12 mins away",
    subtitle: "Fix leaking kitchen sink • Live GPS active",
    details:
      "Emeka Okafor has departed for 12 Freedom Street, Wuse 2, Abuja. Share Handshake PIN 4921 upon arrival to start protected work.",
    timeAgo: "Just now",
    timeGroup: "new",
    unread: true,
    icon: "navigate",
    actionLabel: "Track",
    route: "/booking-tracking/emeka-okafor",
    securityPin: "4921",
    counterpartyName: "Emeka Okafor",
    counterpartyAvatar: images.artisanEmeka,
  },
  {
    id: "n-2",
    category: "Payments",
    title: "Payment Protection Active",
    subtitle: "₦15,000 held safely until work is approved",
    details:
      "Your payment of ₦15,000 for Kitchen Sink Repair is held safely by Skilled4U and only releases when you verify completion.",
    timeAgo: "18m ago",
    timeGroup: "new",
    unread: true,
    icon: "shield-checkmark",
    amountBadge: "₦15,000",
    route: "/(tabs)/market",
    counterpartyName: "Skilled4U Safe Pay",
  },
  {
    id: "n-3",
    category: "Offers",
    title: "20% Off Weekend Repairs",
    subtitle: "Apply FIRSTFIX20 on your next service booking",
    details:
      "Enjoy up to ₦4,000 off plumbing, electrical, or AC repairs booked through Skilled4U this weekend.",
    timeAgo: "2h ago",
    timeGroup: "earlier",
    unread: false,
    icon: "sparkles",
    amountBadge: "20% OFF",
    route: "/explore",
  },
];

const DEFAULT_PREFS: NotificationPrefs = {
  bookings: true,
  liveArrival: true,
  payments: true,
  messages: true,
  offers: true,
  cadence: "Instant",
};

function toApiBookingStatus(status: BookingStatus): ApiBookingStatus {
  switch (status) {
    case "Confirmed":
      return "accepted";
    case "On the Way":
      return "en_route";
    case "Arrived":
      return "arrived";
    case "In Progress":
      return "in_progress";
    case "Completed":
      return "completed";
    case "Cancelled":
      return "cancelled";
    default:
      return "pending";
  }
}

function mapApiBookingToLive(
  row: ApiBooking,
  artisansList: Artisan[]
): LiveBooking {
  const matched =
    artisansList.find(
      (a) => a.id === row.artisanId || a.name === row.artisanName
    ) ?? ARTISANS[0];

  // SECURITY: Never derive Handshake PIN from public bookingCode digits.
  // Use only the server-provided handshakePin (which is redacted for artisans).
  const serverPin = row.handshakePin || "";

  return {
    id: row.id,
    bookingCode: row.bookingCode,
    jobId: row.id,
    artisanId: row.artisanId,
    service: row.serviceTitle,
    artisanName: row.artisanName,
    artisanTrade: matched?.trade || "Skilled4U Pro",
    clientName: row.clientName,
    clientPhone: row.clientPhone || undefined,
    artisanPhone: matched?.phone || undefined,
    dateTime: formatBookingDateTime(row),
    scheduledStartAt: row.scheduledStartAt,
    price: formatNaira(row.agreedAmount),
    priceNumeric: row.agreedAmount,
    pricingBreakdown: row.pricingBreakdown ?? null,
    status: formatBookingStatusLabel(row.status),
    paymentStatus: row.paymentStatus,
    bookingMode: row.bookingMode,
    version: row.version,
    holdExpiresAt: row.holdExpiresAt ?? null,
    pinRequiredForCompletion: Boolean(row.pinRequiredForCompletion),
    cancellationReason: row.cancellationReason ?? null,
    avatar: matched?.avatarSource ?? images.artisanEmeka,
    jobImage: matched?.recentWork?.[0] ?? images.featuredSinkPipes,
    address: row.address,
    distance: matched?.distance || "2.0 km",
    etaMinutes:
      row.status === "en_route"
        ? 12
        : row.status === "arrived" || row.status === "in_progress"
          ? 0
          : 20,
    securityPin: serverPin,
    tab: mapBookingStatusToTab(row.status),
    notes: row.description,
    isLiveApi: true,
    hasReview: Boolean(row.hasReview),
    reviewId: row.reviewId ?? null,
    reviewRating: row.reviewRating ?? null,
  };
}

function mapApiPaymentToTx(
  row: ApiPayment,
  role: UserRole
): WalletTransaction {
  const created = new Date(row.createdAt);
  const dateLabel = Number.isNaN(created.getTime())
    ? "Recently"
    : created.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });

  if (role === "artisan") {
    const isSettled = row.escrowStatus === "released" || row.status === "settled";
    return {
      id: row.id,
      role: "artisan",
      title: isSettled
        ? `Payout Settled • ${row.reference.slice(-6)}`
        : `Payment ${row.escrowStatus === "held" ? "Protected" : "Pending"}`,
      subtitle: `Client: ${row.clientName}`,
      dateTime: dateLabel,
      amount: `+${formatNaira(row.artisanPayout || row.amount)}`,
      isCredit: true,
      icon: isSettled ? "checkmark-done-outline" : "shield-checkmark-outline",
      paymentId: row.id,
      escrowStatus: row.escrowStatus,
    };
  }

  return {
    id: row.id,
    role: "customer",
    title:
      row.escrowStatus === "released"
        ? `Released to ${row.artisanName}`
        : row.escrowStatus === "held"
          ? `Protected — ${row.artisanName}`
          : `Payment (${row.status})`,
    subtitle: `${row.paymentMethod.replace("_", " ")} • ${row.reference.slice(-6)}`,
    dateTime: dateLabel,
    amount: `-${formatNaira(row.amount)}`,
    isCredit: row.escrowStatus === "refunded",
    icon:
      row.escrowStatus === "held"
        ? "shield-checkmark-outline"
        : "card-outline",
    paymentId: row.id,
    escrowStatus: row.escrowStatus,
  };
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function MarketplaceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // 1. Live Auth & TanStack Query Hooks
  const authQuery = useAuthSession();
  const authUser = authQuery.data?.user ?? null;
  const artisanProfile = authQuery.data?.artisanProfile ?? null;
  const isAuthenticated = Boolean(authUser);
  const isArtisanVerified = isArtisanSessionVerified(authQuery.data);
  const isArtisanPendingApproval = checkArtisanPendingApproval(authQuery.data);
  const [pendingApprovalModalVisible, setPendingApprovalModalVisible] =
    useState(false);
  const [pendingApprovalNotice, setPendingApprovalNotice] = useState<
    string | null
  >(null);

  const openPendingApprovalModal = useCallback((notice?: string) => {
    setPendingApprovalNotice(notice ?? null);
    setPendingApprovalModalVisible(true);
  }, []);

  const closePendingApprovalModal = useCallback(() => {
    setPendingApprovalModalVisible(false);
    setPendingApprovalNotice(null);
  }, []);

  useEffect(() => {
    if (!isArtisanPendingApproval && pendingApprovalModalVisible) {
      setPendingApprovalModalVisible(false);
      setPendingApprovalNotice(null);
    }
  }, [isArtisanPendingApproval, pendingApprovalModalVisible]);

  const categoriesQuery = useCategories();
  const artisansQuery = useArtisans({ kycStatus: "verified" });
  const bookingsQuery = useBookings(isAuthenticated);
  const paymentsQuery = usePayments(isAuthenticated);
  const backendNotificationsQuery = useBackendNotifications(isAuthenticated);
  const markBackendNotifReadMutation = useMarkNotificationsReadMutation();

  const createBookingMutation = useCreateBookingMutation();
  const updateBookingMutation = useUpdateBookingStatusMutation();
  const verifyBookingPinMutation = useVerifyBookingPinMutation();
  const initPaymentMutation = useInitializePaymentMutation();
  const verifyPaymentMutation = useVerifyPaymentMutation();
  const releaseEscrowMutation = useReleaseEscrowMutation();
  const createReviewMutation = useCreateReviewMutation();
  const updateReviewMutation = useUpdateReviewMutation();
  const updateArtisanMeMutation = useUpdateArtisanMeMutation();

  // 2. Local client UI & guest-mode fallback state
  const [localRole, setLocalRoleState] = useState<UserRole>("customer");
  const [localUserName, setLocalUserName] = useState("Elijah A.");
  const [localUserAvatar, setLocalUserAvatar] = useState<string | null>(null);
  const [localDraftEmail, setLocalDraftEmail] = useState<string | null>(null);
  const [savedAddress, setSavedAddressState] = useState(
    "12 Freedom Street, Wuse 2, Abuja"
  );
  const [coords, setCoordsState] = useState({ lat: 9.0765, lon: 7.4765 });

  const [localBookings, setLocalBookings] =
    useState<LiveBooking[]>(INITIAL_BOOKINGS);
  const [appliedJobIds, setAppliedJobIds] = useState<string[]>(["job-1"]);
  const [localCustomerBalance, setLocalCustomerBalance] = useState(45000);
  const [localArtisanBalance, setLocalArtisanBalance] = useState(165000);
  const [localTransactions, setLocalTransactions] =
    useState<WalletTransaction[]>(INITIAL_TRANSACTIONS);
  const [localNotifications, setNotifications] =
    useState<AppNotification[]>(INITIAL_NOTIFICATIONS);

  const notifications: AppNotification[] = useMemo(() => {
    const serverRows = backendNotificationsQuery.data?.notifications;
    if (!isAuthenticated || !serverRows || serverRows.length === 0) {
      return localNotifications;
    }

    const mappedServer: AppNotification[] = serverRows.map((row) => {
      const route =
        typeof row.data?.route === "string"
          ? row.data.route
          : row.type.startsWith("kyc_")
            ? "/artisan-status"
            : row.type === "new_review" || row.type === "review_reply"
              ? "/reviews"
              : undefined;
      const icon: keyof typeof Ionicons.glyphMap =
        row.type === "kyc_approved"
          ? "shield-checkmark"
          : row.type === "kyc_resubmission_required" ||
              row.type === "kyc_reverification_required"
            ? "alert-circle"
            : row.type === "kyc_rejected"
              ? "close-circle"
              : row.type === "new_review"
                ? "star"
                : row.type === "review_reply"
                  ? "chatbubble-ellipses"
                  : "notifications";
      const created = new Date(row.createdAt);
      const timeAgo = Number.isNaN(created.getTime())
        ? "Just now"
        : created.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          });

      return {
        id: row.id,
        category: row.type.startsWith("kyc_") ? "Bookings" : "Messages",
        title: row.title,
        subtitle: row.body,
        details: row.body,
        timeAgo,
        timeGroup: row.isRead ? "earlier" : "new",
        unread: !row.isRead,
        icon,
        actionLabel:
          row.type === "kyc_resubmission_required"
            ? "Fix & Re-Submit"
            : row.type === "kyc_approved"
              ? "Go Online"
              : "View",
        route,
      };
    });

    const serverIds = new Set(mappedServer.map((n) => n.id));
    return [
      ...mappedServer,
      ...localNotifications.filter((n) => !serverIds.has(n.id)),
    ];
  }, [backendNotificationsQuery.data?.notifications, isAuthenticated, localNotifications]);
  const [notifPrefs, setNotifPrefs] =
    useState<NotificationPrefs>(DEFAULT_PREFS);
  const [liveAlert, setLiveAlert] = useState<LiveAlertData | null>(null);

  // Hydrate local preferences & location
  useEffect(() => {
    const hydrate = async () => {
      try {
        const [draftRaw, locRaw, prefsRaw] = await Promise.all([
          AsyncStorage.getItem("skilled4u_user_draft"),
          AsyncStorage.getItem("skilled4u_selected_location"),
          AsyncStorage.getItem("skilled4u_notif_prefs"),
        ]);
        if (draftRaw) {
          const d = JSON.parse(draftRaw);
          if (d.role === "artisan" || d.role === "customer")
            setLocalRoleState(d.role);
          if (d.fullName) setLocalUserName(d.fullName);
          if (typeof d.email === "string") setLocalDraftEmail(d.email);
          if (typeof d.avatar === "string" && d.avatar.trim()) {
            setLocalUserAvatar(d.avatar);
          }
          if (d.address) setSavedAddressState(d.address);
        }
        if (locRaw) {
          const l = JSON.parse(locRaw);
          if (l.address) setSavedAddressState(l.address);
          if (
            typeof l.latitude === "number" &&
            typeof l.longitude === "number"
          ) {
            setCoordsState({ lat: l.latitude, lon: l.longitude });
          }
        }
        if (prefsRaw) {
          setNotifPrefs({ ...DEFAULT_PREFS, ...JSON.parse(prefsRaw) });
        }
      } catch {
        // ignore storage errors
      }
    };
    hydrate();
  }, []);

  // Sync savedAddress from authenticated backend user when available
  useEffect(() => {
    if (authUser?.address) {
      setSavedAddressState(authUser.address);
    } else if (authUser?.city) {
      setSavedAddressState(authUser.city);
    }
  }, [authUser?.address, authUser?.city]);

  // Real authenticated role takes precedence over local demo toggle
  const role: UserRole = authUser ? toMobileRole(authUser.role) : localRole;
  const userName = authUser?.name || localUserName;
  const userEmail = authUser?.email || "elijah@skilled4u.app";

  const userAvatar = useMemo(() => {
    const normalize = (raw: string | null | undefined): string | null => {
      if (!raw) return null;
      const trimmed = raw.trim();
      if (!trimmed || trimmed.endsWith(".svg")) return null;
      return resolveMediaUrl(trimmed);
    };

    const fromAuthUser = normalize(authUser?.image);
    if (fromAuthUser) return fromAuthUser;

    const fromArtisanProfile =
      role === "artisan" ? normalize(artisanProfile?.profileImage) : null;
    if (fromArtisanProfile) return fromArtisanProfile;

    if (
      authUser &&
      localDraftEmail &&
      localDraftEmail.toLowerCase() !== authUser.email.toLowerCase()
    ) {
      return null;
    }

    return normalize(localUserAvatar);
  }, [
    artisanProfile?.profileImage,
    authUser,
    localDraftEmail,
    localUserAvatar,
    role,
  ]);

  const setUserAvatar = useCallback(
    (uri: string | null) => {
      const next = uri && uri.trim() ? uri.trim() : null;
      setLocalUserAvatar(next);
      if (authUser?.email) {
        setLocalDraftEmail(authUser.email);
      }
      AsyncStorage.getItem("skilled4u_user_draft")
        .then((raw) => {
          const existing = raw ? JSON.parse(raw) : {};
          return AsyncStorage.setItem(
            "skilled4u_user_draft",
            JSON.stringify({
              ...existing,
              ...(authUser?.email ? { email: authUser.email } : {}),
              avatar: next,
            })
          );
        })
        .catch(() => {});
    },
    [authUser?.email]
  );

  const categories: Category[] = useMemo(() => {
    if (categoriesQuery.data && categoriesQuery.data.length > 0) {
      return categoriesQuery.data
        .filter((c) => c.isActive !== false)
        .map(mapApiCategoryToUi);
    }
    return POPULAR_CATEGORIES;
  }, [categoriesQuery.data]);

  const artisans: Artisan[] = useMemo(() => {
    if (artisansQuery.data && artisansQuery.data.length > 0) {
      return artisansQuery.data.map((a) => mapApiArtisanToUi(a, coords));
    }
    return ARTISANS;
  }, [artisansQuery.data, coords]);

  const bookings: LiveBooking[] = useMemo(() => {
    if (isAuthenticated && bookingsQuery.data) {
      return bookingsQuery.data.map((b) => mapApiBookingToLive(b, artisans));
    }
    return localBookings;
  }, [artisans, bookingsQuery.data, isAuthenticated, localBookings]);

  const payments: ApiPayment[] = useMemo(
    () => (isAuthenticated && paymentsQuery.data ? paymentsQuery.data : []),
    [isAuthenticated, paymentsQuery.data]
  );

  const transactions: WalletTransaction[] = useMemo(() => {
    if (isAuthenticated && paymentsQuery.data) {
      return paymentsQuery.data.map((p) => mapApiPaymentToTx(p, role));
    }
    return localTransactions;
  }, [isAuthenticated, localTransactions, paymentsQuery.data, role]);

  const customerBalance = useMemo(() => {
    if (isAuthenticated && paymentsQuery.data) {
      return paymentsQuery.data
        .filter((p) => p.escrowStatus === "held")
        .reduce((sum, p) => sum + p.amount, 0);
    }
    return localCustomerBalance;
  }, [isAuthenticated, localCustomerBalance, paymentsQuery.data]);

  const artisanBalance = useMemo(() => {
    if (isAuthenticated && paymentsQuery.data) {
      return paymentsQuery.data
        .filter(
          (p) => p.escrowStatus === "released" || p.status === "settled"
        )
        .reduce((sum, p) => sum + (p.artisanPayout || p.amount), 0);
    }
    return localArtisanBalance;
  }, [isAuthenticated, localArtisanBalance, paymentsQuery.data]);

  const artisanHeldEscrow = useMemo(() => {
    if (isAuthenticated && paymentsQuery.data) {
      return paymentsQuery.data
        .filter((p) => p.status === "escrowed" && p.escrowStatus === "held")
        .reduce((sum, p) => sum + (p.artisanPayout || p.amount), 0);
    }
    return 0;
  }, [isAuthenticated, paymentsQuery.data]);

  const artisanSettlingTotal = useMemo(() => {
    if (isAuthenticated && paymentsQuery.data) {
      return paymentsQuery.data
        .filter((p) => p.status === "settling")
        .reduce((sum, p) => sum + (p.artisanPayout || p.amount), 0);
    }
    return 0;
  }, [isAuthenticated, paymentsQuery.data]);

  const setRole = useCallback(
    (next: UserRole) => {
      // Authenticated sessions are strictly bound to their server-verified account role.
      if (authUser) return;
      setLocalRoleState(next);
      AsyncStorage.getItem("skilled4u_user_draft")
        .then((raw) => {
          const existing = raw ? JSON.parse(raw) : {};
          return AsyncStorage.setItem(
            "skilled4u_user_draft",
            JSON.stringify({ ...existing, role: next })
          );
        })
        .catch(() => {});
    },
    [authUser]
  );

  const setSavedAddress = useCallback(
    (addr: string) => {
      setSavedAddressState(addr);
      AsyncStorage.setItem(
        "skilled4u_selected_location",
        JSON.stringify({
          address: addr,
          latitude: coords.lat,
          longitude: coords.lon,
        })
      ).catch(() => {});
    },
    [coords.lat, coords.lon]
  );

  const setCoords = useCallback(
    (next: { lat: number; lon: number }) => {
      setCoordsState(next);
      AsyncStorage.setItem(
        "skilled4u_selected_location",
        JSON.stringify({
          address: savedAddress,
          latitude: next.lat,
          longitude: next.lon,
        })
      ).catch(() => {});
    },
    [savedAddress]
  );

  const pushNotification = useCallback(
    (
      notif: Omit<AppNotification, "id" | "timeAgo" | "timeGroup" | "unread">
    ) => {
      const created: AppNotification = {
        ...notif,
        id: `n-${Date.now()}`,
        timeAgo: "Just now",
        timeGroup: "new",
        unread: true,
      };
      setNotifications((prev) => [created, ...prev]);
    },
    []
  );

  const createBookingAsync = useCallback(
    async (input: CreateBookingInput): Promise<LiveBooking> => {
      const matched =
        artisans.find(
          (a) => a.id === input.artisanId || a.name === input.artisanName
        ) ?? artisans[0];

      if (isAuthenticated) {
        const created = await createBookingMutation.mutateAsync({
          artisanId: input.artisanId || matched.id,
          artisanName: input.artisanName || matched.name,
          categoryId: input.categoryId ?? (matched.categoryId || null),
          serviceTitle: input.service,
          description: input.notes || input.service,
          bookingMode:
            input.bookingMode ??
            (/express|instant|now/i.test(input.scheduledTime || "")
              ? "express"
              : "scheduled"),
          scheduledDate:
            input.scheduledDate || formatLocalYmd(new Date()),
          scheduledTime: input.scheduledTime || "10:00 AM",
          scheduledStartAt: input.scheduledStartAt,
          timezoneOffsetMinutes: -new Date().getTimezoneOffset(),
          bringMaterials: Boolean(input.bringMaterials),
          promoCode:
            input.promoCode && input.promoCode !== "NONE"
              ? input.promoCode
              : null,
          idempotencyKey: input.idempotencyKey,
          expectedTotal: input.expectedTotal,
          clientPhone: input.clientPhone,
          address: input.address || savedAddress,
        });

        const mapped = mapApiBookingToLive(created, artisans);
        pushNotification({
          category: "Bookings",
          title: `Booking Confirmed (${created.bookingCode})`,
          subtitle: `${input.service} • ${matched.name}`,
          details: `Your booking for ${input.service} at ${mapped.address} has been sent to ${matched.name}.`,
          icon: "navigate",
          actionLabel: "View",
          amountBadge: mapped.price,
          route: "/(tabs)/jobs",
          securityPin: mapped.securityPin,
          counterpartyName: matched.name,
          counterpartyAvatar: matched.avatarSource,
        });
        return mapped;
      }

      // Guest/demo fallback
      const pin = String(1000 + Math.floor(Math.random() * 8999));
      const formattedPrice = formatNaira(input.priceNumeric);
      const newBooking: LiveBooking = {
        id: `cb-${Date.now()}`,
        jobId: "job-1",
        artisanId: matched.id,
        service: input.service,
        artisanName: matched.name,
        artisanTrade: input.artisanTrade || matched.trade,
        clientName: userName,
        dateTime: input.dateTime,
        price: formattedPrice,
        priceNumeric: input.priceNumeric,
        status: "Pending",
        avatar: matched.avatarSource,
        jobImage: matched.recentWork[0] ?? images.featuredSinkPipes,
        address: input.address || savedAddress,
        distance: matched.distance,
        etaMinutes: 12,
        securityPin: pin,
        tab: "Upcoming",
        notes: input.notes,
      };
      setLocalBookings((prev) => [newBooking, ...prev]);
      setLocalCustomerBalance((b) => Math.max(0, b - input.priceNumeric));
      setLocalTransactions((prev) => [
        {
          id: `tx-${Date.now()}`,
          role: "customer",
          title: `Safe Pay — ${input.service}`,
          subtitle: `${matched.name} (${matched.trade})`,
          dateTime: "Just now",
          amount: `-${formattedPrice}`,
          isCredit: false,
          icon: "shield-checkmark-outline",
        },
        ...prev,
      ]);
      return newBooking;
    },
    [
      artisans,
      createBookingMutation,
      isAuthenticated,
      pushNotification,
      savedAddress,
      userName,
    ]
  );

  const createBooking = useCallback(
    (input: CreateBookingInput): LiveBooking => {
      const matched =
        artisans.find(
          (a) => a.id === input.artisanId || a.name === input.artisanName
        ) ?? artisans[0];
      const pin = String(1000 + Math.floor(Math.random() * 8999));
      const optimistic: LiveBooking = {
        id: `cb-${Date.now()}`,
        jobId: "job-1",
        artisanId: matched.id,
        service: input.service,
        artisanName: matched.name,
        artisanTrade: input.artisanTrade || matched.trade,
        clientName: userName,
        dateTime: input.dateTime,
        price: formatNaira(input.priceNumeric),
        priceNumeric: input.priceNumeric,
        status: "Pending",
        avatar: matched.avatarSource,
        jobImage: matched.recentWork[0] ?? images.featuredSinkPipes,
        address: input.address || savedAddress,
        distance: matched.distance,
        etaMinutes: 12,
        securityPin: pin,
        tab: "Upcoming",
        notes: input.notes,
      };

      void createBookingAsync(input).catch(() => {
        // Error surfaced via mutation state / callers using createBookingAsync
      });

      return optimistic;
    },
    [artisans, createBookingAsync, savedAddress, userName]
  );

  const updateBookingStatusAsync = useCallback(
    async (
      bookingId: string,
      nextStatus: BookingStatus,
      options?: { cancellationReason?: string; completionPin?: string }
    ): Promise<void> => {
      const target = bookings.find((b) => b.id === bookingId);

      if (isAuthenticated && target?.isLiveApi) {
        await updateBookingMutation.mutateAsync({
          id: bookingId,
          status: toApiBookingStatus(nextStatus),
          expectedVersion: target.version,
          cancellationReason: options?.cancellationReason,
          completionPin: options?.completionPin,
        });
      } else {
        setLocalBookings((prev) =>
          prev.map((b) => {
            if (b.id !== bookingId) return b;
            const nextTab: BookingTab =
              nextStatus === "Completed"
                ? "Completed"
                : nextStatus === "Cancelled"
                  ? "Cancelled"
                  : "Upcoming";
            return { ...b, status: nextStatus, tab: nextTab };
          })
        );
      }

      if (target) {
        pushNotification({
          category: "Bookings",
          title: `Booking ${nextStatus}`,
          subtitle: `${target.service} • ${target.artisanName}`,
          details: `Live status updated to ${nextStatus} for ${target.service}.`,
          icon: "navigate",
          route: "/(tabs)/jobs",
          counterpartyName: target.artisanName,
          counterpartyAvatar: target.avatar,
        });
      }
    },
    [bookings, isAuthenticated, pushNotification, updateBookingMutation]
  );

  const verifyBookingPinAsync = useCallback(
    async (bookingId: string, pin: string): Promise<void> => {
      const target = bookings.find((b) => b.id === bookingId);
      if (isAuthenticated && target?.isLiveApi) {
        await verifyBookingPinMutation.mutateAsync({ bookingId, pin });
      } else {
        if (target?.securityPin && pin !== target.securityPin) {
          throw new Error("Incorrect 4-digit Handshake PIN.");
        }
        await updateBookingStatusAsync(bookingId, "Completed");
      }
    },
    [
      bookings,
      isAuthenticated,
      updateBookingStatusAsync,
      verifyBookingPinMutation,
    ]
  );

  const updateBookingStatus = useCallback(
    (bookingId: string, nextStatus: BookingStatus) => {
      void updateBookingStatusAsync(bookingId, nextStatus).catch((err) => {
        Toast.show({
          type: "error",
          text1: "Booking Update Failed",
          text2:
            err instanceof Error
              ? err.message
              : "Could not update booking status.",
        });
      });
    },
    [updateBookingStatusAsync]
  );

  const cancelBooking = useCallback(
    (bookingId: string, reason: string) => {
      void updateBookingStatusAsync(bookingId, "Cancelled", {
        cancellationReason: reason,
      })
        .then(() => {
          pushNotification({
            category: "Bookings",
            title: "Booking Cancelled",
            subtitle: `Reason: ${reason}`,
            details: `Your cancellation request (${reason}) has been processed.`,
            icon: "close-circle-outline",
            route: "/(tabs)/jobs",
          });
        })
        .catch((err) => {
          Toast.show({
            type: "error",
            text1: "Cancellation Failed",
            text2:
              err instanceof Error
                ? err.message
                : "Could not cancel this booking.",
          });
        });
    },
    [pushNotification, updateBookingStatusAsync]
  );

  const payBookingEscrow = useCallback(
    async (
      bookingId: string,
      paymentMethod: "card" | "bank_transfer" | "mobile_money" | "usdt" = "card"
    ) => {
      const res = await initPaymentMutation.mutateAsync({
        bookingId,
        paymentMethod,
        currency: "NGN",
      });
      return {
        paymentId: res.verifiedPayment?.id || res.data.id,
        isPaid: res.isPaid,
        status: res.verifiedPayment?.status || res.data.status,
        checkoutUrl: res.checkout?.checkoutUrl,
        wasCancelled: res.wasCancelled,
      };
    },
    [initPaymentMutation]
  );

  const verifyBookingPayment = useCallback(
    async (paymentIdOrBookingId: string) => {
      const res = await verifyPaymentMutation.mutateAsync(paymentIdOrBookingId);
      return {
        paymentId: res.payment.id,
        isPaid: res.isPaid,
        status: res.payment.status,
      };
    },
    [verifyPaymentMutation]
  );

  const releaseBookingEscrow = useCallback(
    async (paymentId: string) => {
      await releaseEscrowMutation.mutateAsync(paymentId);
      pushNotification({
        category: "Payments",
        title: "Payment Released",
        subtitle: "Artisan payout initiated",
        details: "Funds have been released safely to the artisan's bank account.",
        icon: "checkmark-done-outline",
        route: "/(tabs)/market",
      });
    },
    [pushNotification, releaseEscrowMutation]
  );

  const submitBookingReview = useCallback(
    async (input: CreateReviewPayload) => {
      if (isAuthenticated) {
        await createReviewMutation.mutateAsync(input);
      } else {
        setLocalBookings((prev) =>
          prev.map((b) =>
            b.id === input.bookingId
              ? {
                  ...b,
                  hasReview: true,
                  reviewId: `rev_local_${Date.now()}`,
                  reviewRating: input.rating,
                }
              : b
          )
        );
      }
    },
    [createReviewMutation, isAuthenticated]
  );

  const updateBookingReview = useCallback(
    async (id: string, payload: UpdateReviewPayload) => {
      if (isAuthenticated) {
        await updateReviewMutation.mutateAsync({ id, payload });
      } else if (payload.rating !== undefined) {
        setLocalBookings((prev) =>
          prev.map((b) =>
            b.reviewId === id ? { ...b, reviewRating: payload.rating } : b
          )
        );
      }
    },
    [isAuthenticated, updateReviewMutation]
  );

  const toggleArtisanOnline = useCallback(
    async (isOnline: boolean) => {
      if (isOnline && isAuthenticated && role === "artisan" && !isArtisanVerified) {
        openPendingApprovalModal(
          "You cannot go online until an admin approves your artisan application."
        );
        return;
      }
      await updateArtisanMeMutation.mutateAsync({ isOnline });
    },
    [
      isArtisanVerified,
      isAuthenticated,
      openPendingApprovalModal,
      role,
      updateArtisanMeMutation,
    ]
  );

  const refreshMarketplace = useCallback(async () => {
    await Promise.all([
      authQuery.refetch(),
      categoriesQuery.refetch(),
      artisansQuery.refetch(),
      ...(isAuthenticated
        ? [bookingsQuery.refetch(), paymentsQuery.refetch()]
        : []),
    ]);
  }, [
    artisansQuery,
    authQuery,
    bookingsQuery,
    categoriesQuery,
    isAuthenticated,
    paymentsQuery,
  ]);

  const applyToJobLead = useCallback(
    (
      jobId: string,
      title: string,
      budgetNumeric: number,
      clientName: string
    ) => {
      if (isAuthenticated && role === "artisan" && !isArtisanVerified) {
        openPendingApprovalModal(
          "You cannot apply for jobs until an admin approves your artisan application."
        );
        return;
      }
      setAppliedJobIds((prev) =>
        prev.includes(jobId) ? prev : [...prev, jobId]
      );
      if (!isAuthenticated) {
        const existing = localBookings.find((b) => b.jobId === jobId);
        if (!existing) {
          const created: LiveBooking = {
            id: `ab-${Date.now()}`,
            jobId,
            artisanId: "emeka-okafor",
            service: title,
            artisanName: userName,
            artisanTrade: "Verified Artisan",
            clientName,
            dateTime: "Today • Scheduled",
            price: formatNaira(budgetNumeric),
            priceNumeric: budgetNumeric,
            status: "Confirmed",
            avatar: images.artisanEmeka,
            jobImage: images.featuredSinkPipes,
            address: savedAddress,
            distance: "2.1 km",
            etaMinutes: 15,
            securityPin: "5842",
            tab: "Upcoming",
          };
          setLocalBookings((prev) => [created, ...prev]);
        }
      }

      pushNotification({
        category: "Bookings",
        title: "Job Lead Accepted",
        subtitle: `${title} • Client: ${clientName}`,
        details: `You accepted "${title}" (${formatNaira(budgetNumeric)}).`,
        icon: "briefcase",
        amountBadge: formatNaira(budgetNumeric),
        route: `/job/${jobId}`,
        counterpartyName: clientName,
      });
    },
    [
      isArtisanVerified,
      isAuthenticated,
      localBookings,
      openPendingApprovalModal,
      pushNotification,
      role,
      savedAddress,
      userName,
    ]
  );

  const topUpCustomerWallet = useCallback(
    (amount: number, method = "Instant Card Funding") => {
      setLocalCustomerBalance((prev) => prev + amount);
      setLocalTransactions((prev) => [
        {
          id: `tx-${Date.now()}`,
          role: "customer",
          title: "Wallet Top Up",
          subtitle: method,
          dateTime: "Just now",
          amount: `+${formatNaira(amount)}`,
          isCredit: true,
          icon: "card-outline",
        },
        ...prev,
      ]);
      pushNotification({
        category: "Payments",
        title: "Wallet Funded",
        subtitle: `+${formatNaira(amount)} via ${method}`,
        details: `${formatNaira(amount)} has been credited to your Skilled4U Wallet.`,
        icon: "wallet",
        amountBadge: `+${formatNaira(amount)}`,
        route: "/(tabs)/market",
      });
    },
    [pushNotification]
  );

  const withdrawArtisanWallet = useCallback(
    (amount: number, bankLabel: string) => {
      if (amount <= 0 || amount > artisanBalance) return false;
      setLocalArtisanBalance((prev) => prev - amount);
      setLocalTransactions((prev) => [
        {
          id: `tx-${Date.now()}`,
          role: "artisan",
          title: "Bank Withdrawal",
          subtitle: bankLabel,
          dateTime: "Just now",
          amount: `-${formatNaira(amount)}`,
          isCredit: false,
          icon: "arrow-up-circle-outline",
        },
        ...prev,
      ]);
      pushNotification({
        category: "Payments",
        title: "Withdrawal Initiated",
        subtitle: `${formatNaira(amount)} → ${bankLabel}`,
        details: `Your payout of ${formatNaira(amount)} to ${bankLabel} is processing.`,
        icon: "cash-outline",
        amountBadge: `-${formatNaira(amount)}`,
        route: "/(tabs)/market",
      });
      return true;
    },
    [artisanBalance, pushNotification]
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === id ? { ...n, unread: false, timeGroup: "earlier" } : n
        )
      );
      if (isAuthenticated && id.startsWith("ntf_")) {
        markBackendNotifReadMutation.mutate({ ids: [id] });
      }
    },
    [isAuthenticated, markBackendNotifReadMutation]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, unread: false, timeGroup: "earlier" }))
    );
    if (isAuthenticated) {
      markBackendNotifReadMutation.mutate({ markAll: true });
    }
  }, [isAuthenticated, markBackendNotifReadMutation]);

  const clearAllNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const updateNotifPrefs = useCallback((patch: Partial<NotificationPrefs>) => {
    setNotifPrefs((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem("skilled4u_notif_prefs", JSON.stringify(next)).catch(
        () => {}
      );
      return next;
    });
  }, []);

  const activeBooking =
    bookings.find((b) => b.tab === "Upcoming") ??
    bookings[0] ??
    INITIAL_BOOKINGS[0];

  return (
    <MarketplaceContext.Provider
      value={{
        isAuthenticated,
        isSessionLoading: authQuery.isLoading,
        authUser,
        artisanProfile,
        isArtisanVerified,
        isArtisanPendingApproval,
        pendingApprovalModalVisible,
        pendingApprovalNotice,
        openPendingApprovalModal,
        closePendingApprovalModal,
        role,
        setRole,
        userName,
        userEmail,
        userAvatar,
        setUserAvatar,
        savedAddress,
        setSavedAddress,
        coords,
        setCoords,
        categories,
        isCategoriesLoading: categoriesQuery.isLoading,
        artisans,
        isArtisansLoading: artisansQuery.isLoading,
        artisansError: artisansQuery.error?.message ?? null,
        bookings,
        isBookingsLoading: isAuthenticated && bookingsQuery.isLoading,
        bookingsError: bookingsQuery.error?.message ?? null,
        activeBooking,
        appliedJobIds,
        payments,
        isPaymentsLoading: isAuthenticated && paymentsQuery.isLoading,
        customerBalance,
        artisanBalance,
        artisanHeldEscrow,
        artisanSettlingTotal,
        transactions,
        notifications,
        notifPrefs,
        liveAlert,
        createBooking,
        createBookingAsync,
        updateBookingStatus,
        updateBookingStatusAsync,
        verifyBookingPinAsync,
        cancelBooking,
        payBookingEscrow,
        verifyBookingPayment,
        releaseBookingEscrow,
        submitBookingReview,
        updateBookingReview,
        toggleArtisanOnline,
        isTogglingOnline: updateArtisanMeMutation.isPending,
        refreshMarketplace,
        applyToJobLead,
        topUpCustomerWallet,
        withdrawArtisanWallet,
        pushNotification,
        markNotificationRead,
        markAllNotificationsRead,
        clearAllNotifications,
        dismissNotification,
        updateNotifPrefs,
        triggerLiveAlert: setLiveAlert,
        dismissLiveAlert: () => setLiveAlert(null),
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) {
    throw new Error("useMarketplace must be used inside MarketplaceProvider");
  }
  return ctx;
}
