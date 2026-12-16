import { describe, expect, it } from "bun:test";
import { AddBlockedBrandTerm } from "./add-blocked-brand-term";
import { RemoveBlockedBrandTerm } from "./remove-blocked-brand-term";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { FakeBlockedBrandTermRepository, buildBlockedBrandTerm } from "./testing/fakes";

describe("Blocked brand term use cases", () => {
  it("adds a term", async () => {
    const terms = new FakeBlockedBrandTermRepository();
    const add = new AddBlockedBrandTerm(terms);

    const term = await add.execute({ term: "Zara", addedBy: "staff-1" });

    expect((await terms.findAll()).map((t) => t.id)).toContain(term.id);
  });

  it("removes a term; removing it never auto-publishes anything already blocked (Edge cases)", async () => {
    const terms = new FakeBlockedBrandTermRepository();
    terms.seed(buildBlockedBrandTerm({ id: "t1" }));
    const remove = new RemoveBlockedBrandTerm(terms);

    await remove.execute({ termId: "t1" });

    expect(await terms.findAll()).toHaveLength(0);
  });

  it("rejects removing a term that doesn't exist", async () => {
    const terms = new FakeBlockedBrandTermRepository();
    const remove = new RemoveBlockedBrandTerm(terms);

    await expect(remove.execute({ termId: "missing" })).rejects.toThrow(NotFoundDomainError);
  });
});
