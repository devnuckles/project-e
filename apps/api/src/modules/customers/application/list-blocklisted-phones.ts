import { Inject, Injectable } from "@nestjs/common";
import { CUSTOMERS_TOKENS } from "../customers.tokens";
import type { BlocklistedPhoneRepository } from "../domain/ports/blocklisted-phone.repository";
import type { BlocklistedPhone } from "../domain/customers.types";

@Injectable()
export class ListBlocklistedPhones {
  constructor(
    @Inject(CUSTOMERS_TOKENS.BlocklistedPhoneRepository) private readonly blocklist: BlocklistedPhoneRepository
  ) {}

  execute(): Promise<readonly BlocklistedPhone[]> {
    return this.blocklist.list();
  }
}
