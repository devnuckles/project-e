import type { MessageChannel, MessageLanguage } from "./message-template-registry";

export interface MessageTemplateOverrideProps {
  readonly key: string;
  readonly channel: MessageChannel;
  readonly language: MessageLanguage;
  readonly body: string;
  readonly active: boolean;
  readonly updatedAt: Date;
  readonly updatedBy: string | null;
}

/** A stored template override — only exists once an Owner/Manager has saved that key/channel/language combination. */
export class MessageTemplateOverride {
  constructor(private readonly props: MessageTemplateOverrideProps) {}

  toProps(): MessageTemplateOverrideProps {
    return { ...this.props };
  }
}
