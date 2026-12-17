import { describe, expect, it } from "bun:test";
import { RateLimitedError, UnsupportedDeliveryZoneError } from "../domain/ordering.errors";
import { GetCheckoutQuote } from "./get-checkout-quote";
import { FakeDeliveryZoneRepository, buildOrderingConfig } from "./testing/fakes";

describe("GetCheckoutQuote", () => {
  function setup(rateLimiterAllows = true) {
    const deliveryZones = new FakeDeliveryZoneRepository();
    deliveryZones.seed({
      district: "Dhaka",
      thana: "Dhanmondi",
      zoneName: "Dhaka Metro",
      deliveryChargePoisha: 7000,
      codEnabled: true,
      advanceRequired: false,
    });
    const config = buildOrderingConfig();
    const getCheckoutQuote = new GetCheckoutQuote(
      deliveryZones,
      { consume: async () => rateLimiterAllows, reset: async () => {} },
      config
    );
    return { getCheckoutQuote };
  }

  it("returns delivery charge, COD availability and advance-required flag for a known zone (test case for #5)", async () => {
    const { getCheckoutQuote } = setup();
    const quote = await getCheckoutQuote.execute({ district: "Dhaka", thana: "Dhanmondi", ip: "1.2.3.4", now: new Date() });
    expect(quote).toEqual({
      district: "Dhaka",
      thana: "Dhanmondi",
      zoneName: "Dhaka Metro",
      deliveryChargePoisha: 7000,
      codEnabled: true,
      advanceRequired: false,
    });
  });

  it("matches district/thana case-insensitively", async () => {
    const { getCheckoutQuote } = setup();
    const quote = await getCheckoutQuote.execute({ district: "dhaka", thana: "DHANMONDI", ip: "1.2.3.4", now: new Date() });
    expect(quote.zoneName).toBe("Dhaka Metro");
  });

  it("test case 10: an unknown district/thana is rejected", async () => {
    const { getCheckoutQuote } = setup();
    await expect(
      getCheckoutQuote.execute({ district: "Nowhere", thana: "Nowhere Sadar", ip: "1.2.3.4", now: new Date() })
    ).rejects.toThrow(UnsupportedDeliveryZoneError);
  });

  it("is rate limited per IP", async () => {
    const { getCheckoutQuote } = setup(false);
    await expect(
      getCheckoutQuote.execute({ district: "Dhaka", thana: "Dhanmondi", ip: "1.2.3.4", now: new Date() })
    ).rejects.toThrow(RateLimitedError);
  });
});
