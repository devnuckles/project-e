import { Inject, Injectable } from "@nestjs/common";
import type { DeliveryZoneRepository } from "../domain/ports/delivery-zone.repository";
import type { DeliveryZone } from "../domain/ordering.types";
import { ORDERING_TOKENS } from "../ordering.tokens";

/** specs/checkout.md #5a's new admin CRUD: GET /admin/settings/delivery-zones. */
@Injectable()
export class ListDeliveryZones {
  constructor(@Inject(ORDERING_TOKENS.DeliveryZoneRepository) private readonly deliveryZones: DeliveryZoneRepository) {}

  async execute(): Promise<readonly DeliveryZone[]> {
    return this.deliveryZones.list();
  }
}
