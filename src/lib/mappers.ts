import type { ImageSourcePropType } from "react-native";
import { images } from "@/constants/images";
import type { Artisan } from "@/data/artisans";
import type { Category, IconFamilyType } from "@/data/categories";
import { resolveMediaUrl } from "@/lib/apiClient";
import type { ApiArtisan, ApiBooking, ApiCategory, BookingStatus } from "@/types/api";

const FALLBACK_AVATARS: ImageSourcePropType[] = [
  images.artisanEmeka,
  images.artisanAisha,
  images.artisanTunde,
];

const FALLBACK_WORK: ImageSourcePropType[] = [
  images.featuredSinkPipes,
  images.electricianWork1,
  images.acRepairWork,
];

function stableIndex(seed: string, len: number): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % len;
}

export function mapApiCategoryToUi(cat: ApiCategory): Category {
  const validFamily: IconFamilyType =
    cat.iconFamily === "Ionicons" ||
    cat.iconFamily === "MaterialCommunityIcons" ||
    cat.iconFamily === "FontAwesome5"
      ? cat.iconFamily
      : "MaterialCommunityIcons";

  return {
    id: cat.id,
    title: cat.title,
    iconName: cat.iconName || "wrench",
    iconFamily: validFamily,
    subServices: Array.isArray(cat.subServices) ? cat.subServices : [],
  };
}

export function mapApiArtisanToUi(
  row: ApiArtisan,
  userCoords?: { lat: number; lon: number }
): Artisan {
  const fallbackAvatar =
    FALLBACK_AVATARS[stableIndex(row.id, FALLBACK_AVATARS.length)];
  const resolvedProfileUrl = resolveMediaUrl(row.profileImage);
  const isRemotePhoto =
    Boolean(resolvedProfileUrl) &&
    !resolvedProfileUrl!.endsWith(".svg");

  const avatarSource: ImageSourcePropType = isRemotePhoto
    ? { uri: resolvedProfileUrl! }
    : fallbackAvatar;

  const recentWork: ImageSourcePropType[] =
    Array.isArray(row.portfolioImages) && row.portfolioImages.length > 0
      ? row.portfolioImages
          .map((u) => resolveMediaUrl(u))
          .filter((u): u is string => Boolean(u) && !u!.endsWith(".svg"))
          .map((uri) => ({ uri }))
      : [];

  const latOffset =
    userCoords && typeof row.latitude === "number"
      ? row.latitude - userCoords.lat
      : 0.003;
  const lonOffset =
    userCoords && typeof row.longitude === "number"
      ? row.longitude - userCoords.lon
      : -0.003;

  return {
    id: row.id,
    name: row.name,
    trade: row.trade,
    rating: Number(row.rating) || 5.0,
    reviews: row.reviewsCount ?? 0,
    distance: row.distance || row.city || "Nearby",
    categoryId: row.categoryId || "",
    serviceKey: (row.serviceKey || row.trade || "general").toLowerCase(),
    profileImage: resolvedProfileUrl || "",
    avatarSource,
    phone: row.phone || undefined,
    city: row.city || undefined,
    address: row.address || undefined,
    yearsOfExperience: row.yearsOfExperience ?? null,
    isOnline: Boolean(row.isOnline),
    isBusy: Boolean(row.isBusy),
    availabilityStatus:
      row.availabilityStatus ||
      (row.isOnline ? (row.isBusy ? "busy_on_job" : "available_now") : "offline"),
    nextAvailableAt: row.nextAvailableAt ?? null,
    hourlyRate:
      row.hourlyRate ||
      `₦${(row.hourlyRateNumeric || 15000).toLocaleString()}`,
    about:
      row.about || `Verified ${row.trade} serving ${row.city || "your area"}.`,
    skills: Array.isArray(row.skills) ? row.skills : [],
    recentWork: recentWork.length > 0 ? recentWork : FALLBACK_WORK,
    latOffset,
    lonOffset,
  };
}

export function parseHourlyRate(hourlyRate: string, fallback = 15000): number {
  const digits = hourlyRate.replace(/[^\d]/g, "");
  const parsed = Number(digits);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function mapBookingStatusToTab(
  status: BookingStatus
): "Upcoming" | "Completed" | "Cancelled" {
  if (status === "completed") return "Completed";
  if (status === "cancelled" || status === "expired" || status === "disputed") {
    return "Cancelled";
  }
  return "Upcoming";
}

export function formatBookingStatusLabel(
  status: BookingStatus
):
  | "Pending"
  | "Confirmed"
  | "On the Way"
  | "Arrived"
  | "In Progress"
  | "Completed"
  | "Cancelled" {
  switch (status) {
    case "accepted":
      return "Confirmed";
    case "en_route":
      return "On the Way";
    case "arrived":
      return "Arrived";
    case "in_progress":
      return "In Progress";
    case "completed":
      return "Completed";
    case "cancelled":
    case "expired":
    case "disputed":
      return "Cancelled";
    default:
      return "Pending";
  }
}

export function formatNaira(amount: number): string {
  return `₦${Math.round(amount || 0).toLocaleString()}`;
}

export function formatBookingDateTime(booking: ApiBooking): string {
  return `${booking.scheduledDate} • ${booking.scheduledTime}`;
}

export function formatLocalYmd(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
