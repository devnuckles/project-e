import { describe, expect, it } from "bun:test";
import type { FeatureFlagDefinition } from "../domain/feature-flag-registry";
import { FakeFeatureFlagRepository } from "./testing/fakes";
import { ListFeatureFlags } from "./list-feature-flags";

const TEST_REGISTRY: readonly FeatureFlagDefinition[] = [
  {
    key: "courier.steadfast",
    label: "Steadfast courier",
    description: "Use Steadfast for delivery booking.",
    defaultEnabled: false,
  },
];

describe("ListFeatureFlags", () => {
  it("returns an empty list when the registry is empty (specs/feature-flags.md #2)", async () => {
    const useCase = new ListFeatureFlags(new FakeFeatureFlagRepository(), []);
    expect(await useCase.execute()).toEqual([]);
  });

  it("returns the registry default when no override has ever been stored", async () => {
    const useCase = new ListFeatureFlags(new FakeFeatureFlagRepository(), TEST_REGISTRY);
    const flags = await useCase.execute();
    expect(flags).toEqual([
      {
        key: "courier.steadfast",
        label: "Steadfast courier",
        description: "Use Steadfast for delivery booking.",
        enabled: false,
        updatedAt: null,
        updatedBy: null,
      },
    ]);
  });

  it("returns the stored override once an Owner has toggled it", async () => {
    const repository = new FakeFeatureFlagRepository();
    await repository.upsert("courier.steadfast", true, "staff-1");

    const useCase = new ListFeatureFlags(repository, TEST_REGISTRY);
    const [flag] = await useCase.execute();

    expect(flag?.enabled).toBe(true);
    expect(flag?.updatedBy).toBe("staff-1");
    expect(flag?.updatedAt).not.toBeNull();
  });
});
