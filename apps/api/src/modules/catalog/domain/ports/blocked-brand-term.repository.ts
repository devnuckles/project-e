import type { BlockedBrandTerm } from "../blocked-brand-term.entity";

export interface BlockedBrandTermRepository {
  findAll(): Promise<readonly BlockedBrandTerm[]>;
  create(term: BlockedBrandTerm): Promise<void>;
  delete(id: string): Promise<void>;
}
