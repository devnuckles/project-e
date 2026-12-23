import { z } from "zod";

// specs/checkout.md #2/#4: name, address and district/thana are required
// free-text fields. district/thana aren't validated against a fixed list
// client-side (no public delivery-zone list endpoint exists yet — see
// checkout/page.tsx's docblock); the server's own `/checkout/quote` lookup
// is the real source of truth and rejects an unsupported area with a clear
// message.
export const customerNameSchema = z.string().trim().min(1, "Enter your full name.");
export const addressLineSchema = z.string().trim().min(1, "Enter your full delivery address.");
export const districtSchema = z.string().trim().min(1, "Enter your district.");
export const thanaSchema = z.string().trim().min(1, "Enter your thana/area.");
