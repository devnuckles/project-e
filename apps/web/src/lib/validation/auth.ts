import { z } from "zod";

// Same Bangladesh mobile format the API validates against
// (apps/api/src/modules/identity/interface/dto/customer-otp.dto.ts). This is
// a fast client-side check only — the server is the real source of truth.
export const BD_PHONE_REGEX = /^(?:\+?880)?1[3-9]\d{8}$/;

export const phoneSchema = z
  .string()
  .trim()
  .regex(BD_PHONE_REGEX, "Enter a valid Bangladeshi mobile number, e.g. 01712345678.");

export const otpCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Enter the 6-digit code we texted you.");

export const captchaAnswerSchema = z
  .string()
  .trim()
  .regex(/^\d{4}$/, "Enter the 4 digits shown above.");
