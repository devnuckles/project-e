import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import { SizeChart, type SizeChartProps } from "../domain/size-chart.entity";
import type { SizeChartRepository } from "../domain/ports/size-chart.repository";

interface SizeChartRow extends QueryResultRow {
  id: string;
  name: string;
  measurements: SizeChartProps["measurements"];
  model_height_cm: number;
  model_size_worn: string;
}

@Injectable()
export class PgSizeChartRepository implements SizeChartRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async findById(id: string): Promise<SizeChart | null> {
    const result = await this.pool.query<SizeChartRow>("SELECT * FROM size_charts WHERE id = $1", [id]);
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async create(chart: SizeChart): Promise<void> {
    const props = chart.toProps();
    await this.pool.query(
      `INSERT INTO size_charts (id, name, measurements, model_height_cm, model_size_worn)
       VALUES ($1, $2, $3, $4, $5)`,
      [props.id, props.name, JSON.stringify(props.measurements), props.modelHeightCm, props.modelSizeWorn]
    );
  }

  async save(chart: SizeChart): Promise<void> {
    const props = chart.toProps();
    await this.pool.query(
      `UPDATE size_charts SET name = $2, measurements = $3, model_height_cm = $4, model_size_worn = $5 WHERE id = $1`,
      [props.id, props.name, JSON.stringify(props.measurements), props.modelHeightCm, props.modelSizeWorn]
    );
  }

  async delete(id: string): Promise<void> {
    await this.pool.query("DELETE FROM size_charts WHERE id = $1", [id]);
  }
}

function toEntity(row: SizeChartRow): SizeChart {
  const props: SizeChartProps = {
    id: row.id,
    name: row.name,
    measurements: row.measurements,
    modelHeightCm: row.model_height_cm,
    modelSizeWorn: row.model_size_worn,
  };
  return new SizeChart(props);
}
