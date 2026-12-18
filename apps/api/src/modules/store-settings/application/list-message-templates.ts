import { Inject, Injectable } from "@nestjs/common";
import type {
  MessageChannel,
  MessageLanguage,
  MessageTemplateDefinition,
} from "../domain/message-template-registry";
import { MESSAGE_LANGUAGES } from "../domain/message-template-registry";
import type { MessageTemplateRepository } from "../domain/ports/message-template.repository";
import { STORE_SETTINGS_TOKENS } from "../store-settings.tokens";

export interface MessageTemplateView {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly channel: MessageChannel;
  readonly language: MessageLanguage;
  readonly variables: readonly string[];
  readonly body: string;
  readonly active: boolean;
  readonly updatedAt: string | null;
  readonly updatedBy: string | null;
}

function overrideKey(key: string, channel: string, language: string): string {
  return `${key}::${channel}::${language}`;
}

/** specs/store-settings.md #13: one row per registry key x allowed-channel x language. */
@Injectable()
export class ListMessageTemplates {
  constructor(
    @Inject(STORE_SETTINGS_TOKENS.MessageTemplateRepository) private readonly repository: MessageTemplateRepository,
    @Inject(STORE_SETTINGS_TOKENS.MessageTemplateRegistry)
    private readonly registry: readonly MessageTemplateDefinition[]
  ) {}

  async execute(): Promise<readonly MessageTemplateView[]> {
    const overrides = await this.repository.findAll();
    const overrideByCombo = new Map(
      overrides.map((override) => {
        const props = override.toProps();
        return [overrideKey(props.key, props.channel, props.language), props];
      })
    );

    const views: MessageTemplateView[] = [];
    for (const definition of this.registry) {
      for (const channel of definition.channels) {
        for (const language of MESSAGE_LANGUAGES) {
          const override = overrideByCombo.get(overrideKey(definition.key, channel, language));
          views.push({
            key: definition.key,
            label: definition.label,
            description: definition.description,
            channel,
            language,
            variables: definition.variables,
            body: override?.body ?? "",
            active: override?.active ?? false,
            updatedAt: override?.updatedAt.toISOString() ?? null,
            updatedBy: override?.updatedBy ?? null,
          });
        }
      }
    }
    return views;
  }
}
