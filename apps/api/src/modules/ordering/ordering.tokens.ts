export const ORDERING_TOKENS = {
  OrderRepository: Symbol("OrderRepository"),
  DeliveryZoneRepository: Symbol("DeliveryZoneRepository"),
  OrderNumberSequenceRepository: Symbol("OrderNumberSequenceRepository"),
  OrderingUnitOfWork: Symbol("OrderingUnitOfWork"),
  PhoneBlocklist: Symbol("PhoneBlocklist"),
  PaymentGateway: Symbol("PaymentGateway"),
  Config: Symbol("Config"),
} as const;
