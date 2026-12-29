import * as Crypto from "expo-crypto";
import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { Artisan, ARTISANS } from "../data/artisans";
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

function createIdempotencyKey(): string {
  try {
    return `bk_idem_${Crypto.randomUUID()}`;
  } catch {
    return `bk_idem_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

function getTodayDefaults() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return {
    iso: `${y}-${m}-${d}`,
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
    contactPhone: "+234 809 442 1820",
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
  const { artisans, savedAddress } = useMarketplace();
  const fallbackArtisan = artisans[0] ?? ARTISANS[0];

  const [draft, setDraft] = useState<BookingDraft>(() =>
    buildInitialDraft(fallbackArtisan, savedAddress)
  );
  const [confirmedBooking, setConfirmedBooking] = useState<LiveBooking | null>(
    null
  );

  const startBooking = useCallback(
    (artisan: Artisan, opts?: StartBookingOptions) => {
      setConfirmedBooking(null);
      setDraft(buildInitialDraft(artisan, savedAddress, opts));
    },
    [savedAddress]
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
    setDraft(buildInitialDraft(fallbackArtisan, savedAddress));
  }, [fallbackArtisan, savedAddress]);

  const pricing = useMemo<BookingPricingBreakdown>(() => {
    const rawBase =
      parseInt(draft.artisan.hourlyRate.replace(/[^0-9]/g, ""), 10) || 15000;
    const baseLabor = Math.max(5000, rawBase);
    const diagnosticFee = 1500;
    const expressFee = draft.mode === "express" ? 2000 : 0;
    const materialsAllowance = draft.bringMaterials ? 3500 : 0;
    const promoDiscount =
      BOOKING_PROMO_DISCOUNTS[draft.promoCode.toUpperCase()] ?? 0;

    // Matches server-authoritative computeAuthoritativeBookingPrice()
    const totalAmount = Math.max(
      5000,
      baseLabor +
        diagnosticFee +
        expressFee +
        materialsAllowance -
        promoDiscount
    );
    // 10% platform commission included in total (no hidden customer surcharge)
    const platformFee = Math.round(totalAmount * 0.1);

    return {
      baseLabor,
      diagnosticFee,
      platformFee,
      expressFee,
      materialsAllowance,
      promoDiscount,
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
