import { describe, expect, it } from "bun:test";
import { plainToInstance } from "class-transformer";
import { UpdateStoreSettingsDto } from "../store-settings/interface/dto/update-store-settings.dto";

/**
 * Regression test for a real bug found live: at `target: "ES2022"`,
 * TypeScript's default `useDefineForClassFields: true` makes every declared
 * optional DTO field (`foo?: string;`, no initializer) materialize as an
 * own property set to `undefined` once `plainToInstance` constructs the
 * class — even for fields the caller never sent. Every "partial update"
 * repository in this codebase does `{ ...existing, ...patch }`
 * (store-settings, tracking-settings), so those phantom `undefined`
 * properties silently overwrote every untouched field back to null on any
 * real HTTP PATCH. Unit tests never caught this because they all build the
 * patch as a plain object, never through the real DTO/class-transformer
 * pipeline a live request actually uses. Fixed by setting
 * `useDefineForClassFields: false` in apps/api/tsconfig.json — this test
 * locks that fix in place using one representative DTO, since the fix is a
 * compiler-wide setting, not a per-DTO change.
 */
describe("DTO partial-update shape (tsconfig useDefineForClassFields regression)", () => {
  it("a plainToInstance-constructed DTO only carries the keys the caller actually sent", () => {
    const instance = plainToInstance(UpdateStoreSettingsDto, { whatsappNumber: "+8801711223344" });

    expect(Object.keys(instance)).toEqual(["whatsappNumber"]);
    expect("storeName" in instance).toBe(false);
  });

  it("an empty body produces a DTO with no own keys at all — nothing to spread over existing state", () => {
    const instance = plainToInstance(UpdateStoreSettingsDto, {});

    expect(Object.keys(instance)).toEqual([]);
  });
});
