import type { Pool, QueryResultRow } from "pg";
import type { Courier } from "../domain/courier.types";
import type {
  CourierDistrictDefault,
  CourierDistrictDefaultRepository,
} from "../domain/ports/courier-district-default.repository";

interface CourierDistrictDefaultRow extends QueryResultRow {
  district: string;
  courier: Courier;
  updated_at: Date;
  updated_by: string | null;
}

/** specs/courier-booking.md #2 settings surface: courier_district_defaults. */
export class PgCourierDistrictDefaultRepository implements CourierDistrictDefaultRepository {
  constructor(private readonly db: Pool) {}

  async findAll(): Promise<readonly CourierDistrictDefault[]> {
    const result = await this.db.query<CourierDistrictDefaultRow>("SELECT * FROM courier_district_defaults ORDER BY district ASC");
    return result.rows.map(toProps);
  }

  async findByDistrict(district: string): Promise<CourierDistrictDefault | null> {
    const result = await this.db.query<CourierDistrictDefaultRow>(
      "SELECT * FROM courier_district_defaults WHERE district = $1",
      [district]
    );
    const row = result.rows[0];
    return row ? toProps(row) : null;
  }

  async upsert(district: string, courier: Courier, updatedBy: string | null): Promise<CourierDistrictDefault> {
    const result = await this.db.query<CourierDistrictDefaultRow>(
      `INSERT INTO courier_district_defaults (district, courier, updated_at, updated_by)
       VALUES ($1, $2, now(), $3)
       ON CONFLICT (district) DO UPDATE SET courier = $2, updated_at = now(), updated_by = $3
       RETURNING *`,
      [district, courier, updatedBy]
    );
    return toProps(result.rows[0]!);
  }
}

function toProps(row: CourierDistrictDefaultRow): CourierDistrictDefault {
  return { district: row.district, courier: row.courier, updatedAt: row.updated_at, updatedBy: row.updated_by };
}
