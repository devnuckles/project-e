import type { AuditLogEntry, AuditLogRepository } from "../../../shared/domain/audit-log.entity";
import { CredentialOverride } from "../../domain/credential.entity";
import type { CredentialEncryptionService } from "../../domain/ports/credential-encryption.service";
import type { CredentialRepository } from "../../domain/ports/credential.repository";
import { MessageTemplateOverride } from "../../domain/message-template.entity";
import type { MessageChannel, MessageLanguage } from "../../domain/message-template-registry";
import type { MessageTemplateRepository } from "../../domain/ports/message-template.repository";
import { DEFAULT_STORE_SETTINGS, type StoreSettingsProps } from "../../domain/store-settings.entity";
import type { StoreSettingsPatch, StoreSettingsRepository } from "../../domain/ports/store-settings.repository";
import { DEFAULT_TRACKING_SETTINGS, type TrackingSettingsProps } from "../../domain/tracking-settings.entity";
import type {
  TrackingSettingsPatch,
  TrackingSettingsRepository,
} from "../../domain/ports/tracking-settings.repository";

const FIXED_NOW = new Date("2026-01-01T00:00:00Z");

export class FakeAuditLogRepository implements AuditLogRepository {
  readonly entries: AuditLogEntry[] = [];

  async record(entry: AuditLogEntry): Promise<void> {
    this.entries.push(entry);
  }
}

export class FakeStoreSettingsRepository implements StoreSettingsRepository {
  private row: StoreSettingsProps | null = null;

  async get(): Promise<StoreSettingsProps | null> {
    return this.row;
  }

  async upsert(patch: StoreSettingsPatch, updatedBy: string | null): Promise<StoreSettingsProps> {
    const existing = this.row ?? DEFAULT_STORE_SETTINGS;
    this.row = { ...existing, ...patch, updatedAt: FIXED_NOW, updatedBy };
    return this.row;
  }
}

export class FakeTrackingSettingsRepository implements TrackingSettingsRepository {
  private row: TrackingSettingsProps | null = null;

  async get(): Promise<TrackingSettingsProps | null> {
    return this.row;
  }

  async upsert(patch: TrackingSettingsPatch, updatedBy: string | null): Promise<TrackingSettingsProps> {
    const existing = this.row ?? DEFAULT_TRACKING_SETTINGS;
    this.row = { ...existing, ...patch, updatedAt: FIXED_NOW, updatedBy };
    return this.row;
  }
}

export class FakeCredentialRepository implements CredentialRepository {
  private readonly byKey = new Map<string, CredentialOverride>();

  async findAll(): Promise<readonly CredentialOverride[]> {
    return [...this.byKey.values()];
  }

  async findByKey(key: string): Promise<CredentialOverride | null> {
    return this.byKey.get(key) ?? null;
  }

  async upsert(key: string, valueEncrypted: string, updatedBy: string | null): Promise<CredentialOverride> {
    const override = new CredentialOverride({ key, valueEncrypted, updatedAt: FIXED_NOW, updatedBy });
    this.byKey.set(key, override);
    return override;
  }

  async clear(key: string): Promise<void> {
    this.byKey.delete(key);
  }
}

/** Reversible but obviously-not-real-crypto stand-in, fast and deterministic for tests. */
export class FakeCredentialEncryptionService implements CredentialEncryptionService {
  encrypt(plaintext: string): string {
    return `enc:${plaintext}`;
  }

  decrypt(payload: string): string {
    if (!payload.startsWith("enc:")) {
      throw new Error("Invalid payload");
    }
    return payload.slice("enc:".length);
  }
}

export class FakeMessageTemplateRepository implements MessageTemplateRepository {
  private readonly byCombo = new Map<string, MessageTemplateOverride>();

  private comboKey(key: string, channel: string, language: string): string {
    return `${key}::${channel}::${language}`;
  }

  async findAll(): Promise<readonly MessageTemplateOverride[]> {
    return [...this.byCombo.values()];
  }

  async findOne(key: string, channel: MessageChannel, language: MessageLanguage): Promise<MessageTemplateOverride | null> {
    return this.byCombo.get(this.comboKey(key, channel, language)) ?? null;
  }

  async upsert(
    key: string,
    channel: MessageChannel,
    language: MessageLanguage,
    body: string,
    active: boolean,
    updatedBy: string | null
  ): Promise<MessageTemplateOverride> {
    const override = new MessageTemplateOverride({ key, channel, language, body, active, updatedAt: FIXED_NOW, updatedBy });
    this.byCombo.set(this.comboKey(key, channel, language), override);
    return override;
  }
}
