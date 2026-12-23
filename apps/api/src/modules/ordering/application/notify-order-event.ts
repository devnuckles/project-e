import { Inject, Injectable, Logger } from "@nestjs/common";
import type { SmsGateway } from "../../identity/domain/ports/sms-gateway";
import { IDENTITY_TOKENS } from "../../identity/identity.tokens";
import { GetStoreSettings } from "../../store-settings/application/get-store-settings";
import { renderMessageTemplate } from "../../store-settings/domain/render-message-template";
import type { MessageTemplateRepository } from "../../store-settings/domain/ports/message-template.repository";
import { STORE_SETTINGS_TOKENS } from "../../store-settings/store-settings.tokens";

/**
 * The order-lifecycle keys store-settings' message-template registry
 * already names (message-template-registry.ts's docblock: "the
 * order-lifecycle keys match ordering/domain/ordering.types.ts's
 * ORDER_STATUSES"). `otp_code` is deliberately not here — that's
 * Identity's own RequestCustomerOtp → SmsGateway.sendOtp path, unchanged.
 */
export type OrderNotificationKey = "order_confirmation" | "order_dispatched" | "order_delivered" | "order_cancelled";

export interface NotifyOrderEventInput {
  readonly templateKey: OrderNotificationKey;
  readonly phone: string;
  /** Values for this template's `{{variable}}` placeholders (message-template-registry.ts's `variables` array) — e.g. `{ customer_name: ..., order_number: ... }`. Any placeholder with no entry renders empty rather than leaking literal `{{...}}` to the customer. */
  readonly variables: Readonly<Record<string, string>>;
}

/**
 * specs/store-settings.md #12/#14's message templates sat in the database
 * unused until this: the one place every order-lifecycle use case
 * (PlaceOrder, CancelOrder, and a future DispatchOrder/MarkDelivered once
 * courier/tracking data is available to fill their templates' variables)
 * calls to actually notify a customer, instead of scattering ad-hoc
 * SmsGateway calls through the Ordering module.
 *
 * Channel is hard-coded to `"sms"` and language to `"en"` for this first
 * build — WhatsApp/email sends and a real per-customer/store language
 * choice both need a sender that doesn't exist yet (WhatsApp/email) or a
 * language preference that isn't stored anywhere yet (customers, store
 * settings); a human should pick the real default before this grows beyond
 * one channel/language.
 *
 * Best-effort by design (this task's hard rule 3): every failure — no
 * active template, a render error, the gateway throwing — is caught and
 * logged here, never rethrown, so a notification problem can never roll
 * back or block the order-status transition that triggered it.
 */
@Injectable()
export class NotifyOrderEvent {
  private readonly logger = new Logger(NotifyOrderEvent.name);

  constructor(
    @Inject(STORE_SETTINGS_TOKENS.MessageTemplateRepository) private readonly templates: MessageTemplateRepository,
    @Inject(IDENTITY_TOKENS.SmsGateway) private readonly smsGateway: SmsGateway,
    private readonly getStoreSettings: GetStoreSettings
  ) {}

  async execute(input: NotifyOrderEventInput): Promise<void> {
    try {
      const template = await this.templates.findOne(input.templateKey, "sms", "en");
      if (!template) return;
      const props = template.toProps();
      if (!props.active || props.body.trim().length === 0) return;

      // `{{store_name}}` is filled in here, once, for every template/caller
      // — see this class's docblock — rather than making each call site
      // fetch store settings itself.
      const storeSettings = await this.getStoreSettings.execute();
      const variables = { store_name: storeSettings.storeName, ...input.variables };

      const message = renderMessageTemplate(props.body, variables);
      await this.smsGateway.send(input.phone, message);
    } catch (err) {
      this.logger.error(
        `Order notification "${input.templateKey}" failed to send: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
}
