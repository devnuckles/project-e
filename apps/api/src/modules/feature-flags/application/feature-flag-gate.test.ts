import { describe, expect, it } from "bun:test";
import type { FeatureFlagDefinition } from "../domain/feature-flag-registry";
import { FakeFeatureFlagRepository } from "./testing/fakes";
import { FeatureFlagGate } from "./feature-flag-gate";

const TEST_REGISTRY: readonly FeatureFlagDefinition[] = [
  {
    key: "courier.steadfast",
    label: "Steadfast courier",
    description: "Use Steadfast for delivery booking.",
    defaultEnabled: false,
  },
];

describe("FeatureFlagGate", () => {
  it("throws for a key that was never registered (specs/feature-flags.md #4 — a code bug, not a runtime condition)", async () => {
    const gate = new FeatureFlagGate(new FakeFeatureFlagRepository(), TEST_REGISTRY);
    await expect(gate.isEnabled("courier.unknown")).rejects.toThrow(/Unregistered feature flag/);
  });

  it("returns the registry default for a registered key with no stored override", async () => {
    const gate = new FeatureFlagGate(new FakeFeatureFlagRepository(), TEST_REGISTRY);
    expect(await gate.isEnabled("courier.steadfast")).toBe(false);
  });

  it("returns the stored override once one exists", async () => {
    const repository = new FakeFeatureFlagRepository();
    await repository.upsert("courier.steadfast", true, "staff-1");

    const gate = new FeatureFlagGate(repository, TEST_REGISTRY);
    expect(await gate.isEnabled("courier.steadfast")).toBe(true);
  });
});
