import { Inject, Injectable } from "@nestjs/common";
import { CONTENT_TOKENS } from "../content.tokens";
import type { BannerProps } from "../domain/banner.entity";
import type { BannerRepository } from "../domain/ports/banner.repository";

/** specs/merchandising.md #9: every banner, any schedule state, ordered by sort_order. */
@Injectable()
export class ListBannersForAdmin {
  constructor(@Inject(CONTENT_TOKENS.BannerRepository) private readonly banners: BannerRepository) {}

  async execute(): Promise<readonly BannerProps[]> {
    const banners = await this.banners.listAll();
    return banners.map((b) => b.toProps());
  }
}
