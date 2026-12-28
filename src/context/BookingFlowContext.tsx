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

function getTodayDefaults() {
  const now = new Date();
  return {
    iso: now.toISOString().split("T")[0],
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
  return {
    artisan,
    serviceTitle: opts?.serviceTitle || `${artisan.trade} Service`,
    selectedSubServices: opts?.selectedSubServices ?? [],
    mode: opts?.mode ?? "express",
    dateISO: today.iso,
    dateLabel: today.label,
    timeSlot:
      opts?.mode === "scheduled" ? "10:00 AM" : "Express (Next 15 mins)",
    propertyType: "residence",
    address: opts?.address || defaultAddress || "12 Freedom Street, Wuse 2, Abuja",
    accessNote: "",
    contactPhone: "+234 809 442 1820",
    notes: opts?.notes || "",
    bringMaterials: false,
    notifyBeforeArrival: true,
    paymentMethod: "card",
    promoCode: "FIRSTFIX20",
    escrowAgreed: true,
  };
}

interface BookingFlowContextValue {
  draft: BookingDraft;
  pricing: BookingPricingBreakdown;
  confirmedBooking: LiveBooking | null;
  startBooking: (artisan: Artisan, opts?: StartBookingOptions) => void;
  updateDraft: (patch: Partial<BookingDraft>) => void;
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
    setDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetBooking = useCallback(() => {
    setConfirmedBooking(null);
    setDraft(buildInitialDraft(fallbackArtisan, savedAddress));
  }, [fallbackArtisan, savedAddress]);

  const pricing = useMemo<BookingPricingBreakdown>(() => {
    const baseLabor =
      parseInt(draft.artisan.hourlyRate.replace(/[^0-9]/g, ""), 10) || 15000;
    const diagnosticFee = 1500;
    const platformFee = 500;
    const expressFee = draft.mode === "express" ? 2000 : 0;
    const materialsAllowance = draft.bringMaterials ? 3500 : 0;
    const promoDiscount =
      BOOKING_PROMO_DISCOUNTS[draft.promoCode.toUpperCase()] ?? 0;

    const totalAmount = Math.max(
      5000,
      baseLabor +
        diagnosticFee +
        platformFee +
        expressFee +
        materialsAllowance -
        promoDiscount
    );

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
      setConfirmedBooking,
      resetBooking,
    }),
    [
      confirmedBooking,
      draft,
      pricing,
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
