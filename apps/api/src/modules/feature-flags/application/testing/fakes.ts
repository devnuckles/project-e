import { FeatureFlagOverride } from "../../domain/feature-flag.entity";
import type { FeatureFlagRepository } from "../../domain/ports/feature-flag.repository";
import type { AuditLogEntry, AuditLogRepository } from "../../../shared/domain/audit-log.entity";

export class FakeFeatureFlagRepository implements FeatureFlagRepository {
  private readonly byKey = new Map<string, FeatureFlagOverride>();

  async findAll(): Promise<readonly FeatureFlagOverride[]> {
    return [...this.byKey.values()];
  }

  async findByKey(key: string): Promise<FeatureFlagOverride | null> {
    return this.byKey.get(key) ?? null;
  }

  async upsert(key: string, enabled: boolean, updatedBy: string | null): Promise<FeatureFlagOverride> {
    const override = new FeatureFlagOverride({ key, enabled, updatedAt: new Date("2026-01-01T00:00:00Z"), updatedBy });
    this.byKey.set(key, override);
    return override;
  }
}

export class FakeAuditLogRepository implements AuditLogRepository {
  readonly entries: AuditLogEntry[] = [];

  async record(entry: AuditLogEntry): Promise<void> {
    this.entries.push(entry);
  }
}
