import { Inject, Injectable } from "@nestjs/common";
import { CATALOG_TOKENS } from "../catalog.tokens";
import type { BrandNameCheckResult, BrandNameGuard } from "../domain/ports/brand-name-guard";
import type { BlockedBrandTermRepository } from "../domain/ports/blocked-brand-term.repository";

/** specs/catalog.md #5: one list, one matching function — case-insensitive substring match. */
@Injectable()
export class DbBrandNameGuard implements BrandNameGuard {
  constructor(
    @Inject(CATALOG_TOKENS.BlockedBrandTermRepository) private readonly terms: BlockedBrandTermRepository
  ) {}

  async check(texts: readonly string[]): Promise<BrandNameCheckResult> {
    const blockedTerms = await this.terms.findAll();
    const haystacks = texts.map((t) => t.toLowerCase());

    for (const blocked of blockedTerms) {
      const needle = blocked.term.toLowerCase();
      if (haystacks.some((text) => text.includes(needle))) {
        return { blocked: true, matchedTerm: blocked.term };
      }
    }

    return { blocked: false };
  }
}
