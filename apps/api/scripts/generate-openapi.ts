import "reflect-metadata";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "../src/app.module";

/**
 * Builds the Nest app context headlessly (no listening port) just to
 * extract the OpenAPI document, then converts it to a Postman v2.1
 * collection. Run via `bun run docs:generate`; see apps/api/README.md.
 */
async function main(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: false });
  await app.init();

  const config = new DocumentBuilder()
    .setTitle("Queen's Export API")
    .setDescription("Backend API for the Queen's Export storefront, admin panel and AI sales agent.")
    .setVersion("0.1.0")
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);

  const openapiPath = resolve(__dirname, "../openapi.json");
  writeFileSync(openapiPath, JSON.stringify(document, null, 2));
  console.log(`Wrote ${openapiPath}`);

  const { default: converter } = await import("openapi-to-postmanv2");
  await new Promise<void>((resolvePromise, reject) => {
    converter.convert(
      { type: "json", data: document },
      { folderStrategy: "Tags" },
      (error: Error | null, result: { result: boolean; output: Array<{ data: unknown }> }) => {
        if (error || !result.result) {
          reject(error ?? new Error("openapi-to-postmanv2 conversion failed"));
          return;
        }
        const postmanPath = resolve(__dirname, "../postman_collection.json");
        writeFileSync(postmanPath, JSON.stringify(result.output[0]?.data, null, 2));
        console.log(`Wrote ${postmanPath}`);
        resolvePromise();
      }
    );
  });

  await app.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
