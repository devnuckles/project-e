import { Inject, Injectable } from "@nestjs/common";
import { CONTENT_TOKENS } from "../content.tokens";
import type { BannerProps } from "../domain/banner.entity";
import type { BannerRepository } from "../domain/ports/banner.repository";

/** specs/merchandising.md #7: public read — only currently-live banners, sort_order ascending. */
@Injectable()
export class ListActiveBanners {
  constructor(@Inject(CONTENT_TOKENS.BannerRepository) private readonly banners: BannerRepository) {}

  async execute(): Promise<readonly BannerProps[]> {
    const banners = await this.banners.listActive(new Date());
    return banners.map((b) => b.toProps());
  }
}
