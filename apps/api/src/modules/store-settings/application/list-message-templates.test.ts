import { describe, expect, it } from "bun:test";
import type { MessageTemplateDefinition } from "../domain/message-template-registry";
import { ListMessageTemplates } from "./list-message-templates";
import { SetMessageTemplate } from "./set-message-template";
import { FakeAuditLogRepository, FakeMessageTemplateRepository } from "./testing/fakes";

const TEST_REGISTRY: readonly MessageTemplateDefinition[] = [
  {
    key: "otp_code",
    label: "Sign-in code (OTP)",
    description: "desc",
    channels: ["sms"],
    variables: ["{{code}}"],
  },
  {
    key: "order_confirmation",
    label: "Order confirmation",
    description: "desc",
    channels: ["sms", "whatsapp"],
    variables: ["{{order_number}}"],
  },
];

describe("ListMessageTemplates", () => {
  it("lists one row per key x allowed-channel x language, defaulting to an inactive empty body", async () => {
    const useCase = new ListMessageTemplates(new FakeMessageTemplateRepository(), TEST_REGISTRY);
    const result = await useCase.execute();

    // otp_code: 1 channel x 2 languages = 2; order_confirmation: 2 channels x 2 languages = 4.
    expect(result).toHaveLength(6);
    expect(result.every((r) => r.body === "" && r.active === false)).toBe(true);
    expect(result.some((r) => r.key === "otp_code" && r.channel === "whatsapp")).toBe(false);
  });

  it("reflects a saved combination without disturbing the others", async () => {
    const repository = new FakeMessageTemplateRepository();
    const auditLog = new FakeAuditLogRepository();
    const setUseCase = new SetMessageTemplate(repository, TEST_REGISTRY, auditLog);
    const listUseCase = new ListMessageTemplates(repository, TEST_REGISTRY);

    await setUseCase.execute({
      key: "order_confirmation",
      channel: "sms",
      language: "bn",
      body: "আপনার অর্ডার {{order_number}} গ্রহণ করা হয়েছে।",
      active: true,
      actorId: "manager-1",
    });

    const result = await listUseCase.execute();
    const saved = result.find((r) => r.key === "order_confirmation" && r.channel === "sms" && r.language === "bn");
    expect(saved?.active).toBe(true);
    expect(saved?.body).toContain("অর্ডার");

    const untouched = result.find((r) => r.key === "order_confirmation" && r.channel === "sms" && r.language === "en");
    expect(untouched?.active).toBe(false);
    expect(untouched?.body).toBe("");
  });
});
