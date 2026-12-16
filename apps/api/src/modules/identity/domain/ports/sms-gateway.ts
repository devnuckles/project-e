/**
 * Sends the OTP SMS. No real gateway is wired yet — confirm the provider
 * (e.g. an aggregator covering Bangladeshi carriers) against the TRD before
 * launch; LoggingSmsGateway is a deliberate stand-in, not a mistake.
 */
export interface SmsGateway {
  sendOtp(phone: string, code: string): Promise<void>;
}
