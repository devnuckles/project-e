import { describe, expect, it } from "bun:test";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { UpdateStoreSettingsDto } from "../interface/dto/update-store-settings.dto";
import { GetStoreSettings } from "./get-store-settings";
import { UpdateStoreSettings } from "./update-store-settings";
import { FakeAuditLogRepository, FakeStoreSettingsRepository } from "./testing/fakes";

describe("storefront theme setting (docs/ui-improvement-plan.md decision 6)", () => {
  it("defaults to queens-classic before anything is ever saved", async () => {
    const result = await new GetStoreSettings(new FakeStoreSettingsRepository()).execute();

    expect(result.storefrontTheme).toBe("queens-classic");
  });

  it("a real-DTO partial PATCH of only storefrontTheme leaves every other field untouched, and is audit logged", async () => {
    const repository = new FakeStoreSettingsRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new UpdateStoreSettings(repository, auditLog);
    await useCase.execute({
      patch: { storeName: "Queen's Export", contactPhone: "+8801000000000", whatsappNumber: "+8801711223344" },
      actorId: "staff-1",
    });

    const dto = plainToInstance(UpdateStoreSettingsDto, { storefrontTheme: "eid-festive" });
    expect(await validate(dto)).toHaveLength(0);
    await useCase.execute({ patch: dto, actorId: "staff-2" });

    const after = await repository.get();
    expect(after?.storefrontTheme).toBe("eid-festive");
    expect(after?.storeName).toBe("Queen's Export");
    expect(after?.contactPhone).toBe("+8801000000000");
    expect(after?.whatsappNumber).toBe("+8801711223344");
    expect(auditLog.entries[1]).toMatchObject({
      action: "store_settings.updated",
      before: { storefrontTheme: "queens-classic" },
      after: { storefrontTheme: "eid-festive" },
    });
  });

  it("rejects an unknown theme key at DTO validation", async () => {
    const dto = plainToInstance(UpdateStoreSettingsDto, { storefrontTheme: "neon-rave" });

    const errors = await validate(dto);

    expect(errors).toHaveLength(1);
    expect(errors[0]?.property).toBe("storefrontTheme");
  });
});
