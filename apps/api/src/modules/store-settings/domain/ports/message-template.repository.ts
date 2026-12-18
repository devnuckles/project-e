import type { MessageTemplateOverride } from "../message-template.entity";
import type { MessageChannel, MessageLanguage } from "../message-template-registry";

export interface MessageTemplateRepository {
  findAll(): Promise<readonly MessageTemplateOverride[]>;
  findOne(key: string, channel: MessageChannel, language: MessageLanguage): Promise<MessageTemplateOverride | null>;
  upsert(
    key: string,
    channel: MessageChannel,
    language: MessageLanguage,
    body: string,
    active: boolean,
    updatedBy: string | null
  ): Promise<MessageTemplateOverride>;
}
