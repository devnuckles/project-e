import { Pool } from "pg";
import { ConfigService } from "@nestjs/config";
import type { Provider } from "@nestjs/common";

export const PG_POOL = Symbol("PG_POOL");

export const pgPoolProvider: Provider = {
  provide: PG_POOL,
  inject: [ConfigService],
  useFactory: (config: ConfigService): Pool =>
    new Pool({ connectionString: config.getOrThrow<string>("DATABASE_URL") }),
};
