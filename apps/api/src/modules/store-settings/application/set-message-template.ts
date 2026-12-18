import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import {
  MESSAGE_LANGUAGES,
  type MessageChannel,
  type MessageLanguage,
  type MessageTemplateDefinition,
} from "../domain/message-template-registry";
import type { MessageTemplateRepository } from "../domain/ports/message-template.repository";
import { STORE_SETTINGS_TOKENS } from "../store-settings.tokens";

export interface SetMessageTemplateInput {
  readonly key: string;
  readonly channel: MessageChannel;
  readonly language: MessageLanguage;
  readonly body: string;
  readonly active: boolean;
  readonly actorId: string;
}

/** specs/store-settings.md #14: :channel must be one this key's registry entry allows. */
@Injectable()
export class SetMessageTemplate {
  constructor(
    @Inject(STORE_SETTINGS_TOKENS.MessageTemplateRepository) private readonly repository: MessageTemplateRepository,
    @Inject(STORE_SETTINGS_TOKENS.MessageTemplateRegistry)
    private readonly registry: readonly MessageTemplateDefinition[],
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: SetMessageTemplateInput): Promise<void> {
    const definition = this.registry.find((candidate) => candidate.key === input.key);
    if (!definition) {
      throw new NotFoundDomainError(`Unknown message template: "${input.key}".`);
    }
    if (!definition.channels.includes(input.channel)) {
      throw new NotFoundDomainError(`"${input.key}" does not support the "${input.channel}" channel.`);
    }
    if (!MESSAGE_LANGUAGES.includes(input.language)) {
      throw new NotFoundDomainError(`Unknown language: "${input.language}".`);
    }

    const before = await this.repository.findOne(input.key, input.channel, input.language);
    const beforeProps = before?.toProps();

    await this.repository.upsert(input.key, input.channel, input.language, input.body, input.active, input.actorId);

    await this.auditLog.record({
      actorType: "staff",
      actorId: input.actorId,
      action: "store_settings.message_template_set",
      entityType: "message_template",
      entityId: `${input.key}:${input.channel}:${input.language}`,
      before: { body: beforeProps?.body ?? "", active: beforeProps?.active ?? false },
      after: { body: input.body, active: input.active },
    });
  }
}
