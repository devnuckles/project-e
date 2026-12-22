import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter";

/** docs/security.md: comfortably covers a 5MB upload base64-encoded (~6.7MB) plus JSON overhead. */
const MAX_REQUEST_BODY_SIZE = "8mb";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  app.use(
    helmet({
      // CSP is set per-route below: Swagger UI at /docs needs its own, looser policy.
      contentSecurityPolicy: false,
      hsts: { maxAge: 15552000, includeSubDomains: true, preload: true },
      referrerPolicy: { policy: "no-referrer" },
    })
  );
  app.use((req: Request, res: Response, next: NextFunction) => {
    // Every route here returns JSON except /docs (Swagger UI), which renders its own HTML/JS.
    if (!req.path.startsWith("/docs")) {
      res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    }
    next();
  });
  app.useBodyParser("json", { limit: MAX_REQUEST_BODY_SIZE });
  app.useBodyParser("urlencoded", { extended: true, limit: MAX_REQUEST_BODY_SIZE });
  app.use(cookieParser());
  app.enableCors({
    origin: (config.get<string>("CORS_ALLOWED_ORIGINS") ?? "").split(",").map((origin: string) => origin.trim()),
    credentials: true,
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  app.useGlobalFilters(new AllExceptionsFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle("Queen's Export API")
    .setDescription("Backend API for the Queen's Export storefront, admin panel and AI sales agent.")
    .setVersion("0.1.0")
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("docs", app, document);

  const port = config.get<number>("PORT") ?? 4000;
  await app.listen(port, "0.0.0.0");
}

void bootstrap();
