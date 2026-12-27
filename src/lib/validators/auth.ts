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

export type SignInFormValues = z.input<typeof signInSchema>;
export type SignUpFormValues = z.input<typeof signUpSchema>;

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
