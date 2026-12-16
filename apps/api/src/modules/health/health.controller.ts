import { Controller, Get } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";

/**
 * Used by deploy/api.Dockerfile's HEALTHCHECK and deploy/deploy.sh's
 * post-deploy check. Keep this cheap and dependency-free so it reflects
 * "the process is up", not "the DB is up".
 */
@ApiExcludeController()
@Controller("health")
export class HealthController {
  @Get()
  check(): { status: "ok" } {
    return { status: "ok" };
  }
}
