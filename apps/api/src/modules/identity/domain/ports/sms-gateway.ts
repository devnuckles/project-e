/**
 * Sends an SMS. No real gateway is wired yet — confirm the provider (e.g.
 * an aggregator covering Bangladeshi carriers) against the TRD before
 * launch; LoggingSmsGateway is a deliberate stand-in, not a mistake.
 */
export interface SmsGateway {
  sendOtp(phone: string, code: string): Promise<void>;
  /**
   * Sends an already-rendered message body — ordering's order-lifecycle
   * notifications (specs/store-settings.md #12's message templates) reuse
   * this same transport rather than inventing a second SMS port, per
   * NotifyOrderEvent's docblock.
   */
  send(phone: string, message: string): Promise<void>;
}
