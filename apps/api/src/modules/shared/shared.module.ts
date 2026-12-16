import { Global, Module } from "@nestjs/common";
import { PG_POOL, pgPoolProvider } from "./infrastructure/pg-pool.provider";
import { PgAuditLogRepository } from "./infrastructure/pg-audit-log.repository";
import { AUDIT_LOG_REPOSITORY } from "./audit-log.tokens";

/**
 * Cross-cutting infrastructure (the Postgres pool, the audit log) every
 * bounded-context module depends on. @Global so other modules only need
 * SharedModule imported once, in AppModule.
 */
@Global()
@Module({
  providers: [
    pgPoolProvider,
    { provide: AUDIT_LOG_REPOSITORY, useClass: PgAuditLogRepository },
  ],
  exports: [PG_POOL, AUDIT_LOG_REPOSITORY],
})
export class SharedModule {}
