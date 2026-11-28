import { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {});

  app.enableCors({
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Cache-Control",
      "Accept",
      "Accept-Encoding",
      "Accept-Language",
      "Connection",
    ],
    exposedHeaders: ["Cache-Control", "Connection", "Content-Type"],
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) => {
      if (origin == null) {
        callback(null, true);
        return;
      }

      const envOrigins = (process.env.CORS_ORIGIN ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter((value) => value !== "");

      const localhostPattern =
        /^https?:\/\/(localhost|127\.0\.0\.1):(50\d{2}|5[1-5]\d{2})$/;
      const allowedDomains = [
        "http://budzetownik-dev.local",
        "http://budzetownik-prod.local",
        ...envOrigins,
      ];

      if (localhostPattern.test(origin) || allowedDomains.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Not allowed by CORS"), false);
    },
    preflightContinue: false,
    credentials: true,
  });

  // Swagger is served at /api; keep it off in production unless asked for.
  const enableSwagger =
    process.env.ENABLE_SWAGGER === "true" ||
    (process.env.ENABLE_SWAGGER === undefined &&
      process.env.NODE_ENV !== "production");

  if (enableSwagger) {
    setupSwagger(app);
  }

  await app.listen(process.env.PORT ?? 5001, "0.0.0.0");
}

function setupSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle("Wakacyjne API")
    .setDescription("Budżetownik API")
    .setVersion("1.0")
    .addTag("API")
    .addBearerAuth(
      { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      "access-token",
    )
    .build();
  const document = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api", app, document);
}
bootstrap();
