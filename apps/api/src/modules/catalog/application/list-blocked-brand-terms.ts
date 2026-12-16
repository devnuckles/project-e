import { Inject, Injectable } from "@nestjs/common";
import { CATALOG_TOKENS } from "../catalog.tokens";
import type { BlockedBrandTerm } from "../domain/blocked-brand-term.entity";
import type { BlockedBrandTermRepository } from "../domain/ports/blocked-brand-term.repository";

@Injectable()
export class ListBlockedBrandTerms {
  constructor(
    @Inject(CATALOG_TOKENS.BlockedBrandTermRepository) private readonly terms: BlockedBrandTermRepository
  ) {}

  async execute(): Promise<readonly BlockedBrandTerm[]> {
    return this.terms.findAll();
  }
}
