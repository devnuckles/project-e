import type { SizeChart } from "../size-chart.entity";

export interface SizeChartRepository {
  findById(id: string): Promise<SizeChart | null>;
  create(chart: SizeChart): Promise<void>;
  save(chart: SizeChart): Promise<void>;
  delete(id: string): Promise<void>;
}
