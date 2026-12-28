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
  bankAccountNumber: string | null;
  bankAccountName: string | null;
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
  | "in_progress"
  | "completed"
  | "cancelled"
  | "disputed";

export type PaymentStatus = "unpaid" | "escrowed" | "released" | "refunded";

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
  scheduledDate: string;
  scheduledTime: string;
  address: string;
  agreedAmount: number;
  paymentStatus: PaymentStatus;
  hasReview?: boolean;
  reviewId?: string | null;
  reviewRating?: number | null;
  createdAt: string;
  updatedAt: string;
}

export type PaymentRecordStatus =
  | "initialized"
  | "escrowed"
  | "settling"
  | "settled"
  | "failed"
  | "refunded";

export type EscrowStatus = "pending" | "held" | "released" | "refunded";

export interface ApiPayment {
  id: string;
  reference: string;
  bachsTransactionId: string | null;
  bookingId: string | null;
  clientName: string;
  clientEmail: string;
  artisanId: string | null;
  artisanName: string;
  amount: number;
  platformFee: number;
  artisanPayout: number;
  currency: "NGN" | "USD" | "GHS" | "KES" | "USDT";
  paymentMethod: "card" | "bank_transfer" | "mobile_money" | "usdt";
  status: PaymentRecordStatus;
  escrowStatus: EscrowStatus;
  checkoutUrl: string | null;
  paidAt: string | null;
  releasedAt: string | null;
  createdAt: string;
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
