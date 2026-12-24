import { describe, expect, it } from "bun:test";
import { GetPublicStoreSettings } from "./get-public-store-settings";
import { GetStoreSettings } from "./get-store-settings";
import { FakeStoreSettingsRepository } from "./testing/fakes";

describe("GetPublicStoreSettings", () => {
  it("returns only the public-safe subset before anything is ever saved", async () => {
    const useCase = new GetPublicStoreSettings(new GetStoreSettings(new FakeStoreSettingsRepository()));

    const result = await useCase.execute();

    expect(result).toEqual({
      storeName: "",
      whatsappNumber: null,
      facebookPageUsername: null,
      storefrontTheme: "queens-classic",
    });
  });

  it("never leaks contact email/address or policy texts, only the projected fields", async () => {
    const repository = new FakeStoreSettingsRepository();
    await repository.upsert(
      {
        storeName: "Queen's Export",
        contactEmail: "owner@queensexport.local",
        contactAddress: "House 1, Road 1, Dhanmondi, Dhaka",
        policyTermsEn: "Secret-ish legal text",
        whatsappNumber: "+8801711223344",
        facebookPageUsername: "queensexportbd",
      },
      "owner-1"
    );
    const useCase = new GetPublicStoreSettings(new GetStoreSettings(repository));

    const result = await useCase.execute();

    expect(result).toEqual({
      storeName: "Queen's Export",
      whatsappNumber: "+8801711223344",
      facebookPageUsername: "queensexportbd",
      storefrontTheme: "queens-classic",
    });
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("owner@queensexport.local");
    expect(serialized).not.toContain("Dhanmondi");
    expect(serialized).not.toContain("Secret-ish");
  });
});
