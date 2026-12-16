import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { BlockedBrandTerm } from "../domain/blocked-brand-term.entity";
import type { BlockedBrandTermRepository } from "../domain/ports/blocked-brand-term.repository";

export interface AddBlockedBrandTermInput {
  readonly term: string;
  readonly addedBy: string;
}

/** specs/catalog.md #5. Owner/Manager only — enforced by the controller's role guard, not here. */
@Injectable()
export class AddBlockedBrandTerm {
  constructor(@Inject(CATALOG_TOKENS.BlockedBrandTermRepository) private readonly terms: BlockedBrandTermRepository) {}

  async execute(input: AddBlockedBrandTermInput): Promise<BlockedBrandTerm> {
    const term = new BlockedBrandTerm({
      id: randomUUID(),
      term: input.term,
      addedBy: input.addedBy,
      createdAt: new Date(),
    });

    await this.terms.create(term);
    return term;
  }
}
