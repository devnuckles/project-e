import { describe, expect, it } from "bun:test";
import { IsPhoneBlocked } from "./is-phone-blocked";
import { FakeBlocklistedPhoneRepository, buildBlocklistedPhone } from "./testing/fakes";

describe("IsPhoneBlocked", () => {
  it("reports true for a blocklisted phone and false otherwise", async () => {
    const blocklist = new FakeBlocklistedPhoneRepository();
    blocklist.seed(buildBlocklistedPhone({ phone: "+8801812345678" }));
    const useCase = new IsPhoneBlocked(blocklist);

    expect(await useCase.execute("+8801812345678")).toBe(true);
    expect(await useCase.execute("+8801912345678")).toBe(false);
  });
});
