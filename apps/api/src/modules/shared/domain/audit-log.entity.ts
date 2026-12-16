export type AuditActorType = "staff" | "customer" | "system";

export interface AuditLogEntry {
  readonly actorType: AuditActorType;
  readonly actorId: string | null;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly before: Record<string, unknown> | null;
  readonly after: Record<string, unknown> | null;
}

/**
 * Append-only audit trail. Every admin mutation and every auth state change
 * (specs/auth.md #13) writes one of these through the same mechanism — no
 * feature gets its own ad hoc logging. The store this is persisted to must
 * revoke UPDATE/DELETE at the database-grant level (see the migration).
 */
export interface AuditLogRepository {
  record(entry: AuditLogEntry): Promise<void>;
}
