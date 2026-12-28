import { z } from "zod";

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required")
    .email("Please enter a valid email address")
    .transform((val) => val.toLowerCase()),
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password is too long"),
});

export const signUpSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120, "Full name is too long"),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required")
    .email("Please enter a valid email address")
    .transform((val) => val.toLowerCase()),
  phoneNumber: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || /^[\d\s\-()]{7,15}$/.test(val),
      "Enter a valid phone number (7–15 digits)"
    ),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

export const artisanKycSchema = z.object({
  ninNumber: z
    .string()
    .trim()
    .regex(/^\d{11}$/, "NIN must be exactly 11 digits"),
  kycIdType: z.enum([
    "nin_slip",
    "national_id",
    "drivers_license",
    "voters_card",
    "passport",
  ]),
  bankName: z
    .string()
    .trim()
    .min(2, "Please select or enter your settlement bank"),
  bankAccountNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Bank account number (NUBAN) must be exactly 10 digits"),
  bankAccountName: z
    .string()
    .trim()
    .min(2, "Account holder name must be at least 2 characters")
    .max(120, "Account holder name is too long"),
  kycSelfieUrl: z
    .string()
    .trim()
    .min(10, "Please capture or upload a live KYC selfie photo"),
  kycIdDocumentUrl: z
    .string()
    .trim()
    .min(10, "Please upload a clear photo of your government ID"),
  guarantorName: z
    .string()
    .trim()
    .min(2, "Emergency contact / guarantor full name is required")
    .max(120, "Guarantor name is too long"),
  guarantorPhone: z
    .string()
    .trim()
    .regex(/^[\d\s+\-()]{7,20}$/, "Enter a valid guarantor phone number"),
  guarantorRelationship: z
    .string()
    .trim()
    .min(2, "Select your relationship to the emergency contact")
    .max(60),
  termsAccepted: z
    .boolean()
    .refine(
      (val) => val === true,
      "Please accept the Skilled4U Partner Terms & 90/10 Escrow Policy"
    ),
});

export const artisanProfileUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120, "Full name is too long"),
  trade: z
    .string()
    .trim()
    .min(2, "Trade title must be at least 2 characters")
    .max(80, "Trade title is too long"),
  hourlyRateNumeric: z.coerce
    .number()
    .int("Rate must be a whole number")
    .min(500, "Minimum rate is ₦500")
    .max(5_000_000, "Rate exceeds maximum allowed limit"),
  about: z
    .string()
    .trim()
    .min(5, "Bio must be at least 5 characters")
    .max(2000, "Bio is too long"),
  bankName: z
    .string()
    .trim()
    .refine((v) => v === "" || v.length >= 2, "Enter a valid bank name"),
  bankAccountNumber: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^\d{10}$/.test(v),
      "NUBAN account number must be 10 digits"
    ),
  bankAccountName: z.string().trim().max(120),
});

export const supportTicketSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(3, "Please describe your issue (at least 3 characters)")
    .max(600, "Description is too long"),
  city: z
    .string()
    .trim()
    .min(2, "City must be at least 2 characters")
    .max(100, "City is too long"),
  priority: z.enum(["Normal", "High"]),
});

export const disputeSchema = z.object({
  bookingId: z.string().trim().min(1, "Please select a booking to dispute"),
  reason: z
    .string()
    .trim()
    .min(5, "Please explain the dispute reason (at least 5 characters)")
    .max(1000, "Reason is too long"),
});

export type SignInFormValues = z.input<typeof signInSchema>;
export type SignUpFormValues = z.input<typeof signUpSchema>;
export type ArtisanKycFormValues = z.input<typeof artisanKycSchema>;
export type ArtisanProfileFormValues = z.input<typeof artisanProfileUpdateSchema>;
export type SupportTicketFormValues = z.input<typeof supportTicketSchema>;
export type DisputeFormValues = z.input<typeof disputeSchema>;

export function extractZodErrors<T extends string>(
  error: z.ZodError
): { fieldErrors: Partial<Record<T, string>>; firstMessage: string } {
  const fieldErrors: Partial<Record<T, string>> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as T | undefined;
    if (key && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  const firstMessage =
    error.issues[0]?.message || "Please check the highlighted fields.";
  return { fieldErrors, firstMessage };
}
