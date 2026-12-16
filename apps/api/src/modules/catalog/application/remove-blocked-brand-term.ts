import { Inject, Injectable } from "@nestjs/common";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { CATALOG_TOKENS } from "../catalog.tokens";
import type { BlockedBrandTermRepository } from "../domain/ports/blocked-brand-term.repository";

export interface RemoveBlockedBrandTermInput {
  readonly termId: string;
}

/** specs/catalog.md Edge cases: removing a term never auto-publishes anything already blocked. */
@Injectable()
export class RemoveBlockedBrandTerm {
  constructor(@Inject(CATALOG_TOKENS.BlockedBrandTermRepository) private readonly terms: BlockedBrandTermRepository) {}

  async execute(input: RemoveBlockedBrandTermInput): Promise<void> {
    const existing = await this.terms.findAll();
    if (!existing.some((term) => term.id === input.termId)) {
      throw new NotFoundDomainError("Blocked brand term not found.");
    }

    await this.terms.delete(input.termId);
  }
}
