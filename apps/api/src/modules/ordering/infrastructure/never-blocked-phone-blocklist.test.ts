import { describe, expect, it } from "bun:test";
import { NeverBlockedPhoneBlocklist } from "./never-blocked-phone-blocklist";

describe("NeverBlockedPhoneBlocklist", () => {
  it("always reports a phone as not blocked (deliberate stand-in — see its docblock)", async () => {
    const blocklist = new NeverBlockedPhoneBlocklist();
    expect(await blocklist.isBlocked()).toBe(false);
  });
});
