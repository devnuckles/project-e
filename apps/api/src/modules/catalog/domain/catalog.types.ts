export type ProductStatus = "draft" | "published" | "scheduled";

export interface Category {
  readonly id: string;
  readonly slug: string;
  readonly nameBn: string;
  readonly nameEn: string;
}

export interface SizeMeasurementRow {
  readonly size: string;
  readonly waistCm: number;
  readonly hipCm: number;
  readonly riseCm: number;
  readonly inseamCm: number;
  readonly thighCm: number;
  readonly lengthCm: number;
}
