import { describe, expect, it } from "bun:test";
import type { MessageTemplateDefinition } from "../domain/message-template-registry";
import { SetMessageTemplate } from "./set-message-template";
import { FakeAuditLogRepository, FakeMessageTemplateRepository } from "./testing/fakes";

const TEST_REGISTRY: readonly MessageTemplateDefinition[] = [
  { key: "otp_code", label: "OTP", description: "desc", channels: ["sms"], variables: ["{{code}}"] },
];

describe("SetMessageTemplate", () => {
  it("rejects an unknown key", async () => {
    const repository = new FakeMessageTemplateRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new SetMessageTemplate(repository, TEST_REGISTRY, auditLog);

    await expect(
      useCase.execute({ key: "unknown", channel: "sms", language: "en", body: "x", active: true, actorId: "owner-1" })
    ).rejects.toThrow('Unknown message template: "unknown".');
    expect(auditLog.entries).toEqual([]);
  });

  it("rejects a channel the key doesn't support", async () => {
    const repository = new FakeMessageTemplateRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new SetMessageTemplate(repository, TEST_REGISTRY, auditLog);

    await expect(
      useCase.execute({ key: "otp_code", channel: "whatsapp", language: "en", body: "x", active: true, actorId: "owner-1" })
    ).rejects.toThrow('"otp_code" does not support the "whatsapp" channel.');
    expect(auditLog.entries).toEqual([]);
  });

  it("saves a valid combination and audit logs before/after", async () => {
    const repository = new FakeMessageTemplateRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new SetMessageTemplate(repository, TEST_REGISTRY, auditLog);

    await useCase.execute({
      key: "otp_code",
      channel: "sms",
      language: "en",
      body: "Your code is {{code}}",
      active: true,
      actorId: "owner-1",
    });

    const stored = await repository.findOne("otp_code", "sms", "en");
    expect(stored?.toProps().body).toBe("Your code is {{code}}");
    expect(auditLog.entries).toEqual([
      {
        actorType: "staff",
        actorId: "owner-1",
        action: "store_settings.message_template_set",
        entityType: "message_template",
        entityId: "otp_code:sms:en",
        before: { body: "", active: false },
        after: { body: "Your code is {{code}}", active: true },
      },
    ]);
  });
});
