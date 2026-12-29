export type UserRole = "client" | "artisan" | "admin";
export type MobileRole = "customer" | "artisan";

export type OnboardingStatus =
  | "not_started"
  | "in_progress"
  | "pending_kyc"
  | "kyc_rejected"
  | "completed";

export type KycStatus =
  | "not_submitted"
  | "draft"
  | "pending_review"
  | "under_review"
  | "resubmission_required"
  | "verified"
  | "reverification_required"
  | "permanently_rejected"
  | "suspended"
  | "pending"
  | "rejected";

export interface ApiUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  phone: string | null;
  role: UserRole;
  onboardingStatus: OnboardingStatus;
  onboardingStep: number;
  city: string | null;
  address: string | null;
  accountStatus: string;
  banned?: boolean;
  mustChangePassword?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApiSession {
  id: string;
  token: string;
  userId: string;
  expiresAt: string;
  updatedAt: string;
}

export interface SessionPolicy {
  role: UserRole;
  maxAgeSeconds: number;
  idleTimeoutSeconds: number;
  expiresAt: string;
  idleExpiresAt: string;
  singleDeviceEnforced?: boolean;
}

export interface OnboardingChecklist {
  accountCreated?: boolean;
  emailVerified: boolean;
  hasRealPhone?: boolean;
  tradeProfileCompleted?: boolean;
  locationProfileCompleted?: boolean;
  kycSubmitted?: boolean;
  kycDocumentsUploaded?: boolean;
  bankDetailsCompleted?: boolean;
  bankNameMatch?: "match" | "partial" | "mismatch" | "unknown";
  guarantorCompleted?: boolean;
  termsAccepted?: boolean;
  termsVersion?: string | null;
  requiredTermsVersion?: string;
  kycVerified?: boolean;
  kycStatus?: KycStatus | null;
  kycRejectionReason?: string | null;
  kycRejectedFields?: string[];
  kycSubmissionCount?: number;
  maxKycAttempts?: number;
  kycSubmittedAt?: string | null;
  kycReviewedAt?: string | null;
  canGoOnline?: boolean;
  canAcceptBookings?: boolean;
  canWithdrawPayouts?: boolean;
  missingRequirements?: string[];
  nextRoute?:
    | "verify_email"
    | "customer_setup"
    | "customer_home"
    | "artisan_wizard"
    | "artisan_kyc"
    | "artisan_status"
    | "artisan_dashboard"
    | "account_suspended";
  currentStatus?: string;
  currentStep?: number;
}

export interface ApiArtisan {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  phone: string;
  trade: string;
  categoryId: string | null;
  serviceKey: string;
  profileImage: string;
  hourlyRate: string;
  hourlyRateNumeric: number;
  about: string;
  skills: string[];
  portfolioImages: string[];
  yearsOfExperience?: string | null;
  serviceRadiusKm?: number;
  rating: number;
  reviewsCount: number;
  completedJobs: number;
  distance: string;
  city: string;
  address: string;
  latitude: number;
  longitude: number;
  isOnline: boolean;
  isBusy?: boolean;
  availabilityStatus?: "available_now" | "busy_on_job" | "offline";
  nextAvailableAt?: string | null;
  kycStatus: KycStatus;
  ninNumber: string | null;
  ninMasked?: string | null;
  kycSelfieUrl: string | null;
  kycSelfieSource?: "camera" | "gallery" | null;
  kycIdDocumentUrl: string | null;
  kycIdBackUrl?: string | null;
  kycIdType: string | null;
  kycProofOfAddressUrl?: string | null;
  tradeCertificateUrl?: string | null;
  kycRejectionReason: string | null;
  kycRejectedFields?: string[];
  kycSubmissionCount?: number;
  kycSubmittedAt?: string | null;
  kycReviewedAt?: string | null;
  guarantorName?: string | null;
  guarantorPhone?: string | null;
  guarantorRelationship?: string | null;
  termsAcceptedAt?: string | null;
  termsVersion?: string | null;
  bankName: string | null;
  bankCode?: string | null;
  bankAccountNumber: string | null;
  bankAccountName: string | null;
  bankAccountVerifiedName?: string | null;
  bachsPayoutDestinationId?: string | null;
  bankVerified?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApiNotification {
  id: string;
  recipientUserId: string;
  recipientRole: "admin" | "artisan" | "client";
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface ApiCategory {
  id: string;
  title: string;
  slug: string;
  iconName: string;
  iconFamily: "Ionicons" | "MaterialCommunityIcons" | "FontAwesome5" | string;
  description: string | null;
  subServices: string[];
  basePrice: number;
  isPopular: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus =
  | "pending"
  | "accepted"
  | "en_route"
  | "arrived"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "expired"
  | "disputed";

export type PaymentStatus =
  | "unpaid"
  | "escrowed"
  | "released"
  | "refunded"
  | "refund_pending";

export interface ApiBookingPricingBreakdown {
  baseLabor: number;
  diagnosticFee: number;
  expressFee: number;
  materialsAllowance: number;
  promoCode: string | null;
  promoDiscount: number;
  subtotal: number;
  totalAmount: number;
  commissionPercent: number;
  platformFee: number;
  artisanPayout: number;
}

export interface ApiBooking {
  id: string;
  bookingCode: string;
  clientId: string | null;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  artisanId: string;
  artisanName: string;
  categoryId: string | null;
  serviceTitle: string;
  description: string;
  status: BookingStatus;
  bookingMode?: "express" | "scheduled";
  scheduledDate: string;
  scheduledTime: string;
  scheduledStartAt?: string;
  scheduledEndAt?: string;
  durationMinutes?: number;
  bufferMinutes?: number;
  holdExpiresAt?: string | null;
  offerExpiresAt?: string | null;
  version?: number;
  address: string;
  agreedAmount: number;
  pricingBreakdown?: ApiBookingPricingBreakdown | null;
  promoCode?: string | null;
  paymentStatus: PaymentStatus;
  handshakePin?: string | null;
  pinRequiredForCompletion?: boolean;
  cancellationReason?: string | null;
  hasReview?: boolean;
  reviewId?: string | null;
  reviewRating?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiAvailabilitySlot {
  time: string;
  startAt: string;
  endAt: string;
  available: boolean;
  reason?: "past" | "booked";
}

export interface ApiArtisanAvailability {
  artisanId: string;
  date: string;
  isOnline: boolean;
  availabilityStatus: "available_now" | "busy_on_job" | "offline";
  canBookExpressNow: boolean;
  nextAvailableAt: string;
  bookedWindows: Array<{ startAt: string; endAt: string; status: string }>;
  slots: ApiAvailabilitySlot[];
}

export interface ApiMatchedArtisan {
  id: string;
  name: string;
  trade: string;
  categoryId: string | null;
  serviceKey: string;
  profileImage: string;
  hourlyRate: string;
  hourlyRateNumeric: number;
  rating: number;
  reviewsCount: number;
  completedJobs: number;
  isOnline: boolean;
  availabilityStatus: "available_now";
  distanceKm: number;
  distance: string;
  etaMinutes: number;
  city: string;
  latitude: number;
  longitude: number;
}

export type PaymentRecordStatus =
  | "initialized"
  | "escrowed"
  | "settling"
  | "settled"
  | "failed"
  | "refund_pending"
  | "refunded";

export type EscrowStatus = "pending" | "held" | "released" | "refunded";

export interface ApiPayment {
  id: string;
  reference: string;
  bachsTransactionId: string | null;
  bachsCheckoutSessionId?: string | null;
  bachsChargeId?: string | null;
  bachsPayoutId?: string | null;
  bachsRefundId?: string | null;
  bookingId: string | null;
  clientName: string;
  clientEmail: string;
  artisanId: string | null;
  artisanName: string;
  amount: number;
  platformFee: number;
  artisanPayout: number;
  gatewayFee?: number;
  currency: "NGN" | "USD" | "GHS" | "KES" | "USDT";
  paymentMethod: "card" | "bank_transfer" | "mobile_money" | "usdt";
  status: PaymentRecordStatus;
  escrowStatus: EscrowStatus;
  checkoutUrl: string | null;
  payoutFailureReason?: string | null;
  paidAt: string | null;
  releasedAt: string | null;
  refundedAt?: string | null;
  autoReleaseAt?: string | null;
  createdAt: string;
}

export interface ApiBankOption {
  code: string;
  name: string;
}

export interface ApiResolveBankAccountResponse {
  resolved: boolean;
  accountName: string | null;
  accountNumber: string;
  message: string | null;
  mode: string;
}

export type WouldHireAgainOption = "definitely" | "probably" | "maybe" | "no";

export interface ApiReview {
  id: string;
  bookingId?: string | null;
  artisanId?: string;
  clientId?: string | null;
  clientName: string;
  clientAvatar?: string | null;
  artisanName: string;
  serviceTitle: string;
  rating: number;
  comment: string;
  tags?: string[];
  images?: string[];
  wouldHireAgain?: WouldHireAgainOption | null;
  isPublic?: boolean;
  tipAmount?: number;
  artisanReply?: string | null;
  artisanRepliedAt?: string | null;
  status: "verified" | "pending" | "rejected";
  createdAt: string;
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface ApiReviewSummary {
  averageRating: number;
  totalReviews: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  wouldHireAgainPercent: number | null;
  topTags: Array<{ tag: string; count: number }>;
}

export interface ApiReviewsWithSummary {
  data: ApiReview[];
  total: number;
  summary: ApiReviewSummary;
}

export interface ApiSupportTicket {
  id: string;
  ticketCode: string;
  requesterName: string;
  requesterRole: "Client" | "Artisan Pro";
  subject: string;
  city: string;
  priority: "High" | "Normal";
  status: "pending" | "in_progress" | "completed";
  updatedAt: string;
}

export interface ApiDispute {
  id: string;
  caseCode: string;
  bookingCode: string;
  clientName: string;
  artisanName: string;
  serviceTitle: string;
  escrowAmount: number;
  reason: string;
  status: "disputed" | "held" | "resolved";
  createdAt: string;
}

export interface AuthSessionResponse {
  user: ApiUser;
  token?: string | null;
  session?: ApiSession | null;
  sessionPolicy?: SessionPolicy | null;
  artisanProfile?: ApiArtisan | null;
  onboardingChecklist?: OnboardingChecklist | null;
  onboarding?: {
    role: string;
    status: string;
    step: number;
    nextStep?: string;
    kycStatus?: KycStatus;
    readyToBook?: boolean;
  } | null;
  verificationEmailSent?: boolean;
  welcomeEmailSent?: boolean;
  adminNotified?: boolean;
}

export type ChatRole = "client" | "artisan" | "admin";

export interface ApiChatParticipant {
  userId: string;
  name: string;
  email: string;
  role: ChatRole;
  avatarUrl: string | null;
  trade: string | null;
  lastReadMessageId: string | null;
  lastReadAt: string | null;
  unreadCount: number;
}

export interface ApiChatConversation {
  id: string;
  type: "booking" | "direct" | "support";
  status: "open" | "closed" | "archived";
  title: string;
  bookingId: string | null;
  bookingCode: string | null;
  supportTicketId: string | null;
  ticketCode: string | null;
  clientUserId: string | null;
  artisanUserId: string | null;
  assignedAdminId: string | null;
  lastMessageText: string | null;
  lastMessageSenderId: string | null;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
  unreadCount: number;
  counterparty: {
    userId: string | null;
    name: string;
    role: ChatRole;
    roleLabel: string;
    avatarUrl: string | null;
    trade: string | null;
  };
  participants: ApiChatParticipant[];
}

export interface ApiChatMessage {
  id: string;
  conversationId: string;
  senderUserId: string | null;
  senderName: string;
  senderRole: "client" | "artisan" | "admin" | "system";
  body: string;
  messageType: "text" | "image" | "system";
  attachmentUrl: string | null;
  clientTempId: string | null;
  createdAt: string;
}

export interface ApiChatConversationsResponse {
  data: ApiChatConversation[];
  totalUnreadCount: number;
}

export interface ApiChatMessagesResponse {
  data: ApiChatMessage[];
  conversation: ApiChatConversation | null;
  counterpartyLastReadAt: string | null;
}

// ============================================================
// Phase 2 & 3: Job Postings, Quotes, Offer Cascade & Adjustments
// ============================================================

export type JobPostingUrgency = "urgent" | "standard" | "flexible";
export type JobPostingStatus = "open" | "assigned" | "cancelled" | "expired";
export type JobQuoteStatus = "pending" | "accepted" | "rejected" | "withdrawn";
export type BookingOfferStatus =
  | "queued"
  | "offered"
  | "accepted"
  | "declined"
  | "expired"
  | "superseded";
export type BookingAdjustmentStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "paid";

export interface ApiJobQuote {
  id: string;
  jobPostingId: string;
  artisanId: string;
  artisanName: string;
  artisanTrade: string;
  artisanAvatar: string | null;
  artisanRating: number;
  laborFee: number;
  materialsFee: number;
  totalAmount: number;
  estimatedDuration: string;
  warrantyDays: number;
  note: string;
  status: JobQuoteStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ApiJobPosting {
  id: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  categoryId: string | null;
  trade: string;
  title: string;
  description: string;
  requirements: string[];
  photos: string[];
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  preferredDate: string | null;
  preferredTime: string | null;
  urgency: JobPostingUrgency;
  budgetMin: number;
  budgetMax: number;
  status: JobPostingStatus;
  acceptedQuoteId: string | null;
  bookingId: string | null;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  distanceKm: number;
  distance: string;
  quotesCount: number;
  hasSubmittedQuote: boolean;
  myQuote: ApiJobQuote | null;
  quotes: ApiJobQuote[];
}

export interface ApiBookingOffer {
  id: string;
  bookingId: string;
  artisanId: string;
  candidateRank: number;
  distanceKm: number;
  etaMinutes: number;
  status: BookingOfferStatus;
  offeredAt: string | null;
  expiresAt: string | null;
  respondedAt: string | null;
  createdAt: string;
  booking?: ApiBooking;
  artisan?: {
    id: string;
    name: string;
    trade: string;
    rating: number;
    profileImage: string;
    hourlyRate: string;
  } | null;
}

export interface ApiDispatchWaveResponse {
  booking: ApiBooking;
  wave: {
    totalCandidates: number;
    activeCandidateRank: number;
    activeArtisan: {
      id: string;
      name: string;
      trade: string;
      rating: number;
      distance: string;
      etaMinutes: number;
      hourlyRate: string;
    };
    offerExpiresAt: string;
    payAfterAccept: boolean;
  };
}

export interface ApiOfferWaveStatus {
  booking: ApiBooking;
  totalCandidates: number;
  activeOffer: ApiBookingOffer | null;
  offers: ApiBookingOffer[];
}

export interface ApiBookingAdjustment {
  id: string;
  bookingId: string;
  artisanId: string;
  reason: string;
  extraLabor: number;
  extraMaterials: number;
  deltaAmount: number;
  photoUrl: string | null;
  status: BookingAdjustmentStatus;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
