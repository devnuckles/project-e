import type { Pool } from "pg";
import { MessageTemplateOverride } from "../domain/message-template.entity";
import type { MessageChannel, MessageLanguage } from "../domain/message-template-registry";
import type { MessageTemplateRepository } from "../domain/ports/message-template.repository";

interface MessageTemplateRow {
  key: string;
  channel: MessageChannel;
  language: MessageLanguage;
  body: string;
  active: boolean;
  updated_at: Date;
  updated_by: string | null;
}

export class PgMessageTemplateRepository implements MessageTemplateRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<readonly MessageTemplateOverride[]> {
    const result = await this.pool.query<MessageTemplateRow>("SELECT * FROM message_templates");
    return result.rows.map(toEntity);
  }

  async findOne(
    key: string,
    channel: MessageChannel,
    language: MessageLanguage
  ): Promise<MessageTemplateOverride | null> {
    const result = await this.pool.query<MessageTemplateRow>(
      "SELECT * FROM message_templates WHERE key = $1 AND channel = $2 AND language = $3",
      [key, channel, language]
    );
    const row = result.rows[0];
    return row ? toEntity(row) : null;
  }

  async upsert(
    key: string,
    channel: MessageChannel,
    language: MessageLanguage,
    body: string,
    active: boolean,
    updatedBy: string | null
  ): Promise<MessageTemplateOverride> {
    const result = await this.pool.query<MessageTemplateRow>(
      `INSERT INTO message_templates (key, channel, language, body, active, updated_at, updated_by)
       VALUES ($1, $2, $3, $4, $5, now(), $6)
       ON CONFLICT (key, channel, language) DO UPDATE SET
         body = $4, active = $5, updated_at = now(), updated_by = $6
       RETURNING *`,
      [key, channel, language, body, active, updatedBy]
    );
    // INSERT ... ON CONFLICT ... RETURNING always returns exactly one row.
    return toEntity(result.rows[0]!);
  }
}

function toEntity(row: MessageTemplateRow): MessageTemplateOverride {
  return new MessageTemplateOverride({
    key: row.key,
    channel: row.channel,
    language: row.language,
    body: row.body,
    active: row.active,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  });
}
