import { describe, expect, it } from "bun:test";
import { ReleasesService } from "./releases.service";
import { NotFoundDomainError } from "../shared/domain/domain-error";

// Reads the real docs/releases/ off disk (process.cwd() is apps/api when
// `bun test` runs here, same as in dev and in the Docker image) — a thin
// file-read wrapper like this is more honestly tested against the real
// directory than an in-memory fake of the filesystem.
describe("ReleasesService", () => {
  it("lists v0.1.0, parsed from its own header", async () => {
    const service = new ReleasesService();
    const list = await service.list();
    const v010 = list.find((r) => r.version === "0.1.0");
    expect(v010).toBeDefined();
    expect(v010?.date).toBe("2026-12-18");
    expect(v010?.stage).toContain("R1 MVP");
  });

  it("reads v0.1.0's full markdown", async () => {
    const service = new ReleasesService();
    const detail = await service.get("0.1.0");
    expect(detail.version).toBe("0.1.0");
    expect(detail.markdown).toContain("## What is new for customers");
  });

  it("rejects an unknown version", async () => {
    const service = new ReleasesService();
    await expect(service.get("9.9.9")).rejects.toBeInstanceOf(NotFoundDomainError);
  });

  it("rejects a path-traversal attempt instead of reading outside docs/releases", async () => {
    const service = new ReleasesService();
    await expect(service.get("../../../etc/passwd")).rejects.toBeInstanceOf(NotFoundDomainError);
  });
});
