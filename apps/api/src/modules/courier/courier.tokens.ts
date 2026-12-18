export const COURIER_TOKENS = {
  Config: Symbol("CourierConfig"),
  BookingRepository: Symbol("CourierBookingRepository"),
  WebhookEventRepository: Symbol("CourierWebhookEventRepository"),
  DistrictDefaultRepository: Symbol("CourierDistrictDefaultRepository"),
  PathaoGateway: Symbol("PathaoGateway"),
  SteadfastGateway: Symbol("SteadfastGateway"),
  LabelGenerator: Symbol("CourierLabelGenerator"),
  SteadfastWebhookToken: Symbol("SteadfastWebhookToken"),
} as const;
