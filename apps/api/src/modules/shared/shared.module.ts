import { Global, Module } from "@nestjs/common";
import { PG_POOL, pgPoolProvider } from "./infrastructure/pg-pool.provider";
import { PgAuditLogRepository } from "./infrastructure/pg-audit-log.repository";
import { InMemoryRateLimiter } from "./infrastructure/in-memory-rate-limiter";
import { AUDIT_LOG_REPOSITORY } from "./audit-log.tokens";
import { RATE_LIMITER } from "./rate-limiter.tokens";

/**
 * Cross-cutting infrastructure (the Postgres pool, the audit log, rate
 * limiting) every bounded-context module depends on. @Global so other
 * modules only need SharedModule imported once, in AppModule.
 */
@Global()
@Module({
  providers: [
    pgPoolProvider,
    { provide: AUDIT_LOG_REPOSITORY, useClass: PgAuditLogRepository },
    { provide: RATE_LIMITER, useClass: InMemoryRateLimiter },
  ],
  exports: [PG_POOL, AUDIT_LOG_REPOSITORY, RATE_LIMITER],
})
export class SharedModule {}
