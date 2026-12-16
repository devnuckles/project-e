import type { SizeMeasurementRow } from "./catalog.types";

export interface SizeChartProps {
  readonly id: string;
  readonly name: string;
  readonly measurements: readonly SizeMeasurementRow[];
  readonly modelHeightCm: number;
  readonly modelSizeWorn: string;
}

/** specs/catalog.md #7: reusable across many products — edit once, every linked product sees it. */
export class SizeChart {
  constructor(private readonly props: SizeChartProps) {}

  get id(): string {
    return this.props.id;
  }

  toProps(): SizeChartProps {
    return { ...this.props };
  }
}
