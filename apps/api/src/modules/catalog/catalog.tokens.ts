export const CATALOG_TOKENS = {
  ProductRepository: Symbol("ProductRepository"),
  ProductVariantRepository: Symbol("ProductVariantRepository"),
  ProductImageRepository: Symbol("ProductImageRepository"),
  CategoryRepository: Symbol("CategoryRepository"),
  SizeChartRepository: Symbol("SizeChartRepository"),
  BlockedBrandTermRepository: Symbol("BlockedBrandTermRepository"),
  BrandNameGuard: Symbol("BrandNameGuard"),
  MediaStorage: Symbol("MediaStorage"),
  VariantStockReader: Symbol("VariantStockReader"),
} as const;
