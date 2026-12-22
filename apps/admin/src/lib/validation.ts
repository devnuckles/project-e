// zod is for fast client-side feedback only — the API's actual response is
// always the source of truth (see every call site in app/login).
import { z } from "zod";
import { STAFF_ROLES } from "./api-client";

export const credentialsSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your email or phone number."),
  password: z.string().min(1, "Enter your password."),
});
export type CredentialsInput = z.infer<typeof credentialsSchema>;

export const captchaAnswerSchema = z
  .string()
  .trim()
  .regex(/^\d{4}$/, "Enter the 4 digits shown above.");

// The login/totp endpoint accepts either a 6-digit TOTP code or a 10-char
// single-use backup code in the same field (see the API contract).
const SIX_DIGIT_CODE = /^\d{6}$/;
const BACKUP_CODE = /^[A-Za-z0-9]{10}$/;

export const totpLoginCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .refine((value) => SIX_DIGIT_CODE.test(value) || BACKUP_CODE.test(value), {
      message: "Enter the 6-digit code from your authenticator app, or a 10-character backup code.",
    }),
});
export type TotpLoginCodeInput = z.infer<typeof totpLoginCodeSchema>;

// Enrollment confirm steps only ever take a freshly-generated 6-digit code.
export const totpConfirmCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(SIX_DIGIT_CODE, "Enter the 6-digit code from your authenticator app."),
});
export type TotpConfirmCodeInput = z.infer<typeof totpConfirmCodeSchema>;

// --- Staff management (specs/staff-management.md) --------------------------
// Mirrors the server's MIN_PASSWORD_LENGTH (apps/api .../staff-management.dto.ts)
// — the server's own validation is still the source of truth, this is just
// fast client-side feedback.
export const MIN_PASSWORD_LENGTH = 12;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Loose E.164-ish check: optional leading +, 7-15 digits — the server itself
// does no format validation beyond "is a string", so this is deliberately
// permissive rather than guessing a stricter rule it doesn't enforce.
const PHONE_PATTERN = /^\+?[0-9]{7,15}$/;

function optionalIdentifier(pattern: RegExp, message: string) {
  return z
    .string()
    .trim()
    .refine((value) => value === "" || pattern.test(value), { message });
}

// Cross-field "at least one of email/phone" mirrors the server's
// staff_accounts_identifier_chk (enforced there as the source of truth —
// this is only for immediate form feedback).
export const createStaffAccountSchema = z
  .object({
    email: optionalIdentifier(EMAIL_PATTERN, "Enter a valid email address."),
    phone: optionalIdentifier(PHONE_PATTERN, "Enter a valid phone number."),
    role: z.enum(STAFF_ROLES),
    temporaryPassword: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `Temporary password must be at least ${MIN_PASSWORD_LENGTH} characters.`),
  })
  .refine((data) => data.email.trim() !== "" || data.phone.trim() !== "", {
    message: "Enter an email or phone number — at least one is required.",
    path: ["email"],
  });
export type CreateStaffAccountInput = z.infer<typeof createStaffAccountSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `New password must be at least ${MIN_PASSWORD_LENGTH} characters.`),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "Your new password must be different from your current password.",
    path: ["newPassword"],
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

// --- Catalog (specs/catalog.md) ---------------------------------------------
// Slug rule mirrors what a URL path segment should look like; the server's
// own uniqueness/immutability checks (SLUG_ALREADY_EXISTS, SLUG_IMMUTABLE)
// are still the real source of truth (see ./api-errors).
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const productFormSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "Enter a URL slug.")
    .regex(SLUG_PATTERN, "Use lowercase letters, numbers and hyphens only, e.g. straight-leg-jeans."),
  categoryId: z.string().trim().min(1, "Choose a category."),
  titleBn: z.string().trim().optional(),
  titleEn: z.string().trim().optional(),
  descriptionBn: z.string().trim().optional(),
  descriptionEn: z.string().trim().optional(),
  fit: z.string().trim().optional(),
  fabricComposition: z.string().trim().optional(),
  fabricWeightGsm: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) > 0), {
      message: "Enter a whole number of grams per square metre.",
    })
    .optional(),
  shippingWeightGrams: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) > 0), {
      message: "Enter a whole number of grams.",
    })
    .optional(),
  careNotesBn: z.string().trim().optional(),
  careNotesEn: z.string().trim().optional(),
  qcDate: z.string().trim().optional(),
  qcStitchingNotes: z.string().trim().optional(),
  // specs/merchandising.md #1: admin-curated bestseller flag, never computed.
  // Kept a string ("true"/"") like every other field here (e.g.
  // fabricWeightGsm) since the form state is Record<key, string> — converted
  // to a real boolean at the API boundary, see the two product form pages.
  featured: z.string().optional(),
  // specs/seo.md #1: already round-trip through PATCH /admin/catalog/products/:id —
  // this form just surfaces the fields that already exist end-to-end.
  metaTitleBn: z.string().trim().optional(),
  metaTitleEn: z.string().trim().optional(),
  metaDescriptionBn: z.string().trim().optional(),
  metaDescriptionEn: z.string().trim().optional(),
});
export type ProductFormInput = z.infer<typeof productFormSchema>;

// Variant prices are entered in whole Taka (never floats) and converted to
// integer poisha at the API boundary — see Math.round(taka * 100) at the
// call site. A sane positive amount only; the server still validates
// pricePoisha as an integer independently.
const TAKA_PATTERN = /^\d+(\.\d{1,2})?$/;

function takaFieldSchema(label: string) {
  return z
    .string()
    .trim()
    .refine((v) => TAKA_PATTERN.test(v) && Number(v) > 0, {
      message: `Enter a valid ${label} in Taka, e.g. 1290 or 1290.50.`,
    });
}

export const variantFormSchema = z.object({
  sku: z.string().trim().min(1, "Enter a SKU."),
  size: z.string().trim().min(1, "Enter a size."),
  colour: z.string().trim().min(1, "Enter a colour."),
  priceTaka: takaFieldSchema("price"),
  compareAtPriceTaka: z
    .string()
    .trim()
    .refine((v) => v === "" || (TAKA_PATTERN.test(v) && Number(v) > 0), {
      message: "Enter a valid compare-at price in Taka, or leave it blank.",
    })
    .optional(),
});
export type VariantFormInput = z.infer<typeof variantFormSchema>;

/** Taka (whole or with up to 2 decimal places) → integer poisha, at the API boundary. */
export function takaToPoisha(taka: string): number {
  return Math.round(Number(taka) * 100);
}

// --- Banners (specs/merchandising.md) ---------------------------------------
// mediaUrl is filled in by the (stand-in) upload mechanism, same limitation
// as Catalog's product images — see apps/admin's banner form component.
export const bannerFormSchema = z.object({
  mediaUrl: z.string().trim().min(1, "Upload or paste a media URL."),
  altText: z.string().trim().optional(),
  headline: z.string().trim().min(1, "Enter a headline."),
  linkTarget: z.string().trim().min(1, "Enter a link target, e.g. /products?category=jeans."),
  // datetime-local input value, e.g. "2026-03-01T00:00" — converted to an ISO
  // string at the API boundary; blank means an open-ended schedule bound.
  startsAt: z.string().trim().optional(),
  endsAt: z.string().trim().optional(),
});
export type BannerFormInput = z.infer<typeof bannerFormSchema>;
