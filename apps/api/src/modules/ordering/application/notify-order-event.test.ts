import { describe, expect, it } from "bun:test";
import { FakeSmsGateway } from "../../identity/application/testing/fakes";
import { GetStoreSettings } from "../../store-settings/application/get-store-settings";
import { FakeMessageTemplateRepository, FakeStoreSettingsRepository } from "../../store-settings/application/testing/fakes";
import { NotifyOrderEvent } from "./notify-order-event";

describe("NotifyOrderEvent", () => {
  function setup() {
    const templates = new FakeMessageTemplateRepository();
    const smsGateway = new FakeSmsGateway();
    const storeSettings = new FakeStoreSettingsRepository();
    const getStoreSettings = new GetStoreSettings(storeSettings);
    const notify = new NotifyOrderEvent(templates, smsGateway, getStoreSettings);
    return { templates, smsGateway, storeSettings, getStoreSettings, notify };
  }

  it("renders the active template and sends it", async () => {
    const { templates, smsGateway, notify } = setup();
    await templates.upsert(
      "order_confirmation",
      "sms",
      "en",
      "Hi {{customer_name}}, order {{order_number}} for {{total_amount}} is confirmed.",
      true,
      "staff-1"
    );

    await notify.execute({
      templateKey: "order_confirmation",
      phone: "+8801712345678",
      variables: { customer_name: "Nusrat", order_number: "QE-2026-000001", total_amount: "৳1,570" },
    });

    expect(smsGateway.sentMessages).toHaveLength(1);
    expect(smsGateway.sentMessages[0]).toEqual({
      phone: "+8801712345678",
      message: "Hi Nusrat, order QE-2026-000001 for ৳1,570 is confirmed.",
    });
  });

  it("is a safe no-op when no template override exists yet", async () => {
    const { smsGateway, notify } = setup();
    await notify.execute({ templateKey: "order_confirmation", phone: "+8801712345678", variables: {} });
    expect(smsGateway.sentMessages).toHaveLength(0);
  });

  it("is a safe no-op when the saved template is inactive", async () => {
    const { templates, smsGateway, notify } = setup();
    await templates.upsert("order_cancelled", "sms", "en", "Your order was cancelled.", false, "staff-1");

    await notify.execute({ templateKey: "order_cancelled", phone: "+8801712345678", variables: {} });

    expect(smsGateway.sentMessages).toHaveLength(0);
  });

  it("is a safe no-op when the saved template body is blank", async () => {
    const { templates, smsGateway, notify } = setup();
    await templates.upsert("order_cancelled", "sms", "en", "   ", true, "staff-1");

    await notify.execute({ templateKey: "order_cancelled", phone: "+8801712345678", variables: {} });

    expect(smsGateway.sentMessages).toHaveLength(0);
  });

  it("never throws when the gateway itself fails — notifications are best-effort", async () => {
    const { templates, getStoreSettings } = setup();
    await templates.upsert("order_cancelled", "sms", "en", "Your order was cancelled.", true, "staff-1");

    const throwingGateway = {
      sendOtp: async () => {},
      send: async () => {
        throw new Error("gateway down");
      },
    };
    const notifyWithThrowingGateway = new NotifyOrderEvent(templates, throwingGateway, getStoreSettings);

    await expect(
      notifyWithThrowingGateway.execute({ templateKey: "order_cancelled", phone: "+8801712345678", variables: {} })
    ).resolves.toBeUndefined();
  });
});
