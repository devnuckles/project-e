import { Inject, Injectable } from "@nestjs/common";
import type { Pool } from "pg";
import { PG_POOL } from "./pg-pool.provider";
import type { AuditLogEntry, AuditLogRepository } from "../domain/audit-log.entity";

@Injectable()
export class PgAuditLogRepository implements AuditLogRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async record(entry: AuditLogEntry): Promise<void> {
    await this.pool.query(
      `INSERT INTO audit_log (actor_type, actor_id, action, entity_type, entity_id, before, after)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        entry.actorType,
        entry.actorId,
        entry.action,
        entry.entityType,
        entry.entityId,
        entry.before ? JSON.stringify(entry.before) : null,
        entry.after ? JSON.stringify(entry.after) : null,
      ]
    );
  }
}
