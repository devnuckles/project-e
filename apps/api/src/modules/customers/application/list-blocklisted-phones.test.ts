import { describe, expect, it } from "bun:test";
import { ListBlocklistedPhones } from "./list-blocklisted-phones";
import { FakeBlocklistedPhoneRepository, buildBlocklistedPhone } from "./testing/fakes";

describe("ListBlocklistedPhones", () => {
  it("returns every blocklisted entry", async () => {
    const blocklist = new FakeBlocklistedPhoneRepository();
    blocklist.seed(buildBlocklistedPhone({ id: "a", phone: "+8801812345678" }));
    blocklist.seed(buildBlocklistedPhone({ id: "b", phone: "+8801912345678" }));

    const result = await new ListBlocklistedPhones(blocklist).execute();
    expect(result).toHaveLength(2);
  });
});
