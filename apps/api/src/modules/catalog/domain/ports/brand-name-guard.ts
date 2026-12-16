export interface BrandNameCheckResult {
  readonly blocked: boolean;
  readonly matchedTerm?: string;
}

/**
 * specs/catalog.md #5: one list, one matching function, shared with
 * specs/ai-agent-guardrails.md's output screening — not a copy per caller.
 */
export interface BrandNameGuard {
  check(texts: readonly string[]): Promise<BrandNameCheckResult>;
}
