import { Inject, Injectable } from "@nestjs/common";
import { CONTENT_TOKENS } from "../content.tokens";
import { DEFAULT_HOME_LAYOUT, type HomeLayoutProps } from "../domain/home-layout.entity";
import type { HomeLayoutRepository } from "../domain/ports/home-layout.repository";

/** specs/home-layout.md #2: never 404s — falls back to the full registry default before anything is ever saved. */
@Injectable()
export class GetHomeLayout {
  constructor(@Inject(CONTENT_TOKENS.HomeLayoutRepository) private readonly repository: HomeLayoutRepository) {}

  async execute(): Promise<HomeLayoutProps> {
    const saved = await this.repository.get();
    return saved ?? DEFAULT_HOME_LAYOUT;
  }
}
