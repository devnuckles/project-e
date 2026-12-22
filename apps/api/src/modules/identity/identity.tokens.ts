export const IDENTITY_TOKENS = {
  StaffAccountRepository: Symbol("StaffAccountRepository"),
  RefreshTokenRepository: Symbol("RefreshTokenRepository"),
  OtpCodeRepository: Symbol("OtpCodeRepository"),
  CaptchaChallengeRepository: Symbol("CaptchaChallengeRepository"),
  PasswordHasher: Symbol("PasswordHasher"),
  SecretHasher: Symbol("SecretHasher"),
  TotpService: Symbol("TotpService"),
  TokenService: Symbol("TokenService"),
  SmsGateway: Symbol("SmsGateway"),
  Config: Symbol("IdentityConfig"),
} as const;
