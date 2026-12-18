import { Inject, Injectable } from "@nestjs/common";
import { COURIER_TOKENS } from "../courier.tokens";
import type { CourierDistrictDefault, CourierDistrictDefaultRepository } from "../domain/ports/courier-district-default.repository";

/** specs/courier-booking.md #2 settings surface — GET side. */
@Injectable()
export class ListCourierDistrictDefaults {
  constructor(
    @Inject(COURIER_TOKENS.DistrictDefaultRepository) private readonly districtDefaults: CourierDistrictDefaultRepository
  ) {}

  async execute(): Promise<readonly CourierDistrictDefault[]> {
    return this.districtDefaults.findAll();
  }
}
