// zod is for fast client-side feedback only — the API's actual response is
// always the source of truth (see every call site in app/login).
import { z } from "zod";

export const credentialsSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your email or phone number."),
  password: z.string().min(1, "Enter your password."),
});
export type CredentialsInput = z.infer<typeof credentialsSchema>;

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
