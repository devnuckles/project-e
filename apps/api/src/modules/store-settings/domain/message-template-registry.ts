export const MESSAGE_CHANNELS = ["sms", "whatsapp", "email"] as const;
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number];

export const MESSAGE_LANGUAGES = ["bn", "en"] as const;
export type MessageLanguage = (typeof MESSAGE_LANGUAGES)[number];

export interface MessageTemplateDefinition {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly channels: readonly MessageChannel[];
  readonly variables: readonly string[];
}

/**
 * specs/store-settings.md #12. Seeded from the codebase's actual (and
 * PRD-named) notification touchpoints: `otp_code` is the only one with a
 * real caller today (identity/application/request-customer-otp.ts →
 * LoggingSmsGateway.sendOtp) hence sms-only; the order-lifecycle keys match
 * ordering/domain/ordering.types.ts's ORDER_STATUSES and the PRD's "SMS or
 * WhatsApp order confirmation" line, built ahead of their real sender the
 * same way specs/feature-flags.md built its mechanism ahead of its first
 * consumer. None of these are read by a send path yet — storage + CRUD only.
 */
export const MESSAGE_TEMPLATE_REGISTRY: readonly MessageTemplateDefinition[] = [
  {
    key: "otp_code",
    label: "Sign-in code (OTP)",
    description: "Sent when a customer requests a phone sign-in code.",
    channels: ["sms"],
    variables: ["{{code}}", "{{ttl_minutes}}", "{{store_name}}"],
  },
  {
    key: "order_confirmation",
    label: "Order confirmation",
    description: "Sent after an order is placed, before staff confirm it.",
    channels: ["sms", "whatsapp", "email"],
    variables: ["{{customer_name}}", "{{order_number}}", "{{total_amount}}", "{{tracking_url}}", "{{store_name}}"],
  },
  {
    key: "order_dispatched",
    label: "Order dispatched",
    description: "Sent once a courier booking succeeds and the order is dispatched.",
    channels: ["sms", "whatsapp", "email"],
    variables: ["{{customer_name}}", "{{order_number}}", "{{courier_name}}", "{{tracking_code}}", "{{tracking_url}}"],
  },
  {
    key: "order_delivered",
    label: "Order delivered",
    description: "Sent once the courier reports successful delivery.",
    channels: ["sms", "whatsapp", "email"],
    variables: ["{{customer_name}}", "{{order_number}}", "{{store_name}}"],
  },
  {
    key: "order_cancelled",
    label: "Order cancelled",
    description: "Sent when an order is cancelled before dispatch.",
    channels: ["sms", "whatsapp", "email"],
    variables: ["{{customer_name}}", "{{order_number}}", "{{reason}}"],
  },
];
