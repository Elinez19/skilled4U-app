import * as Crypto from "expo-crypto";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Artisan, ARTISANS } from "../data/artisans";
import { formatLocalYmd } from "../lib/mappers";
import { LiveBooking, useMarketplace } from "./MarketplaceContext";

export type BookingMode = "express" | "scheduled";
export type BookingPaymentMethod = "card" | "bank_transfer" | "wallet";

export interface BookingPricingBreakdown {
  baseLabor: number;
  diagnosticFee: number;
  platformFee: number;
  expressFee: number;
  materialsAllowance: number;
  promoDiscount: number;
  promoIneligibleReason: string | null;
  totalAmount: number;
}

export interface BookingDraft {
  artisan: Artisan;
  serviceTitle: string;
  selectedSubServices: string[];
  mode: BookingMode;
  dateISO: string;
  dateLabel: string;
  timeSlot: string;
  propertyType: string;
  address: string;
  accessNote: string;
  contactPhone: string;
  notes: string;
  bringMaterials: boolean;
  notifyBeforeArrival: boolean;
  paymentMethod: BookingPaymentMethod;
  promoCode: string;
  escrowAgreed: boolean;
  idempotencyKey: string;
}

export interface StartBookingOptions {
  serviceTitle?: string;
  selectedSubServices?: string[];
  mode?: BookingMode;
  address?: string;
  notes?: string;
}

export const BOOKING_PROMO_DISCOUNTS: Record<string, number> = {
  NONE: 0,
  FIRSTFIX20: 2500,
  WEEKEND10: 1500,
  LOYALTY5K: 5000,
  SKILLED25: 3000,
};

export const BOOKING_PROMO_MIN_SUBTOTALS: Record<string, number> = {
  NONE: 0,
  FIRSTFIX20: 8000,
  WEEKEND10: 8000,
  LOYALTY5K: 15000,
  SKILLED25: 10000,
};

function createIdempotencyKey(): string {
  try {
    return `bk_idem_${Crypto.randomUUID()}`;
  } catch {
    return `bk_idem_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

function getTodayDefaults() {
  const now = new Date();
  return {
    iso: formatLocalYmd(now),
    label: now.toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
    }),
  };
}

function buildInitialDraft(
  artisan: Artisan,
  defaultAddress: string,
  defaultPhone?: string | null,
  opts?: StartBookingOptions
): BookingDraft {
  const today = getTodayDefaults();
  const canExpress =
    artisan.isOnline && artisan.availabilityStatus !== "busy_on_job";
  const initialMode: BookingMode =
    opts?.mode ?? (canExpress ? "express" : "scheduled");
  return {
    artisan,
    serviceTitle: opts?.serviceTitle || `${artisan.trade} Service`,
    selectedSubServices: opts?.selectedSubServices ?? [],
    mode: initialMode,
    dateISO: today.iso,
    dateLabel: today.label,
    timeSlot:
      initialMode === "scheduled" ? "10:00 AM" : "Express (Next 15 mins)",
    propertyType: "residence",
    address: opts?.address || defaultAddress || "12 Freedom Street, Wuse 2, Abuja",
    accessNote: "",
    contactPhone: defaultPhone?.trim() || "",
    notes: opts?.notes || "",
    bringMaterials: false,
    notifyBeforeArrival: true,
    paymentMethod: "card",
    promoCode: "NONE",
    escrowAgreed: true,
    idempotencyKey: createIdempotencyKey(),
  };
}

interface BookingFlowContextValue {
  draft: BookingDraft;
  pricing: BookingPricingBreakdown;
  confirmedBooking: LiveBooking | null;
  startBooking: (artisan: Artisan, opts?: StartBookingOptions) => void;
  updateDraft: (patch: Partial<BookingDraft>) => void;
  regenerateIdempotencyKey: () => void;
  setConfirmedBooking: (booking: LiveBooking | null) => void;
  resetBooking: () => void;
}

const BookingFlowContext = createContext<BookingFlowContextValue | null>(null);

export function BookingFlowProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { artisans, authUser, savedAddress } = useMarketplace();
  const fallbackArtisan = artisans[0] ?? ARTISANS[0];

  const [draft, setDraft] = useState<BookingDraft>(() =>
    buildInitialDraft(fallbackArtisan, savedAddress, authUser?.phone)
  );
  const [confirmedBooking, setConfirmedBooking] = useState<LiveBooking | null>(
    null
  );

  // Hydrate contactPhone from authenticated user once session loads if still blank
  useEffect(() => {
    if (authUser?.phone && !draft.contactPhone) {
      setDraft((prev) =>
        prev.contactPhone ? prev : { ...prev, contactPhone: authUser.phone || "" }
      );
    }
  }, [authUser?.phone, draft.contactPhone]);

  const startBooking = useCallback(
    (artisan: Artisan, opts?: StartBookingOptions) => {
      setConfirmedBooking(null);
      setDraft(buildInitialDraft(artisan, savedAddress, authUser?.phone, opts));
    },
    [authUser?.phone, savedAddress]
  );

  const updateDraft = useCallback((patch: Partial<BookingDraft>) => {
    setDraft((prev) => {
      const materialChange =
        (patch.artisan && patch.artisan.id !== prev.artisan.id) ||
        (patch.mode && patch.mode !== prev.mode) ||
        (patch.dateISO && patch.dateISO !== prev.dateISO) ||
        (patch.timeSlot && patch.timeSlot !== prev.timeSlot) ||
        (patch.promoCode !== undefined && patch.promoCode !== prev.promoCode) ||
        (patch.bringMaterials !== undefined &&
          patch.bringMaterials !== prev.bringMaterials);
      return {
        ...prev,
        ...patch,
        ...(materialChange && !patch.idempotencyKey
          ? { idempotencyKey: createIdempotencyKey() }
          : {}),
      };
    });
  }, []);

  const regenerateIdempotencyKey = useCallback(() => {
    setDraft((prev) => ({ ...prev, idempotencyKey: createIdempotencyKey() }));
  }, []);

  const resetBooking = useCallback(() => {
    setConfirmedBooking(null);
    setDraft(buildInitialDraft(fallbackArtisan, savedAddress, authUser?.phone));
  }, [authUser?.phone, fallbackArtisan, savedAddress]);

  const pricing = useMemo<BookingPricingBreakdown>(() => {
    const rawBase =
      parseInt(draft.artisan.hourlyRate.replace(/[^0-9]/g, ""), 10) || 15000;
    const baseLabor = Math.max(5000, rawBase);
    const diagnosticFee = 1500;
    const expressFee = draft.mode === "express" ? 2000 : 0;
    const materialsAllowance = draft.bringMaterials ? 3500 : 0;
    const subtotal = baseLabor + diagnosticFee + expressFee + materialsAllowance;

    const normalizedPromo = draft.promoCode.trim().toUpperCase();
    const rawPromoDiscount = BOOKING_PROMO_DISCOUNTS[normalizedPromo] ?? 0;
    const minSubtotal = BOOKING_PROMO_MIN_SUBTOTALS[normalizedPromo] ?? 0;
    const promoEligible =
      normalizedPromo === "NONE" ||
      normalizedPromo === "" ||
      subtotal >= minSubtotal;
    const promoDiscount = promoEligible ? rawPromoDiscount : 0;
    const promoIneligibleReason =
      !promoEligible && rawPromoDiscount > 0
        ? `${normalizedPromo} requires a minimum subtotal of ₦${minSubtotal.toLocaleString()}.`
        : null;

    // Matches server-authoritative computeAuthoritativeBookingPrice()
    const totalAmount = Math.max(5000, subtotal - promoDiscount);
    // 10% platform commission included in total (no hidden customer surcharge)
    const platformFee = Math.round(totalAmount * 0.1);

    return {
      baseLabor,
      diagnosticFee,
      platformFee,
      expressFee,
      materialsAllowance,
      promoDiscount,
      promoIneligibleReason,
      totalAmount,
    };
  }, [
    draft.artisan.hourlyRate,
    draft.bringMaterials,
    draft.mode,
    draft.promoCode,
  ]);

  const value = useMemo<BookingFlowContextValue>(
    () => ({
      draft,
      pricing,
      confirmedBooking,
      startBooking,
      updateDraft,
      regenerateIdempotencyKey,
      setConfirmedBooking,
      resetBooking,
    }),
    [
      confirmedBooking,
      draft,
      pricing,
      regenerateIdempotencyKey,
      resetBooking,
      startBooking,
      updateDraft,
    ]
  );

  return (
    <BookingFlowContext.Provider value={value}>
      {children}
    </BookingFlowContext.Provider>
  );
}

export function useBookingFlow() {
  const ctx = useContext(BookingFlowContext);
  if (!ctx) {
    throw new Error("useBookingFlow must be used inside BookingFlowProvider");
  }
  return ctx;
}
