export const STORE_SETTINGS_TOKENS = {
  StoreSettingsRepository: Symbol("StoreSettingsRepository"),
  MediaStorage: Symbol("StoreSettingsMediaStorage"),
  CredentialRepository: Symbol("CredentialRepository"),
  CredentialRegistry: Symbol("CredentialRegistry"),
  CredentialEncryption: Symbol("CredentialEncryptionService"),
  MessageTemplateRepository: Symbol("MessageTemplateRepository"),
  MessageTemplateRegistry: Symbol("MessageTemplateRegistry"),
  TrackingSettingsRepository: Symbol("TrackingSettingsRepository"),
} as const;
