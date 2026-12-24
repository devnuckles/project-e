import type { AdminOrderDetail, RiskFlag } from "@/lib/api-client";

export const SOURCE_LABEL: Record<AdminOrderDetail["source"], string> = {
  website: "Website",
  messenger: "Messenger",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  ai_agent: "AI agent",
  staff: "Staff",
};

export const PAYMENT_METHOD_LABEL: Record<AdminOrderDetail["paymentMethod"], string> = {
  cod: "Cash on delivery",
  online: "Online payment",
  advance_cod: "Advance + cash on delivery",
};

export const PAYMENT_METHOD_SHORT: Record<AdminOrderDetail["paymentMethod"], string> = {
  cod: "COD",
  online: "Online",
  advance_cod: "Advance + COD",
};

export const PAYMENT_STATUS_LABEL: Record<AdminOrderDetail["paymentStatus"], string> = {
  unpaid: "Unpaid",
  advance_paid: "Advance paid",
  paid: "Paid",
  failed: "Failed",
};

export const RISK_FLAG_LABEL: Record<RiskFlag, string> = {
  duplicate_order: "Duplicate order",
  blocklisted_phone: "Blocklisted phone",
  incomplete_address: "Incomplete address",
  first_time_high_value_order_outside_dhaka: "First-time high-value order outside Dhaka",
};

export const RISK_FLAG_SHORT: Record<RiskFlag, string> = {
  duplicate_order: "Duplicate",
  blocklisted_phone: "Blocklisted",
  incomplete_address: "Bad address",
  first_time_high_value_order_outside_dhaka: "High-value, new",
};
