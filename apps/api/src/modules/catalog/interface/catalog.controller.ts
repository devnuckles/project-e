import { Controller, Get, Param, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { GetProductForStorefront } from "../application/get-product-for-storefront";
import { ListCategories } from "../application/list-categories";
import { ListProductsForStorefront } from "../application/list-products-for-storefront";
import { ListProductsQueryDto } from "./dto/list-products.query.dto";

/** specs/catalog.md "Public/storefront API" — published products only, always live stock (#10, #11). */
@ApiTags("catalog")
@Controller("catalog")
export class CatalogController {
  constructor(
    private readonly listProductsForStorefront: ListProductsForStorefront,
    private readonly getProductForStorefront: GetProductForStorefront,
    private readonly listCategories: ListCategories
  ) {}

  @Get("categories")
  @ApiOperation({ summary: "The six R1 categories" })
  async categories() {
    return this.listCategories.execute();
  }

  @Get("products")
  @ApiOperation({ summary: "Filtered, sorted listing of published products with live stock status" })
  async products(@Query() query: ListProductsQueryDto) {
    return this.listProductsForStorefront.execute(query);
  }

  @Get("products/:slug")
  @ApiOperation({ summary: "Product detail with variants, live stock status, size chart" })
  async product(@Param("slug") slug: string) {
    return this.getProductForStorefront.execute(slug);
  }
}
