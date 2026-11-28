import { ValidationPipe  } from "@nestjs/common";
import type {INestApplication} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";

import { AllExceptionsFilter } from "./common/all-exceptions.filter";
import { AppModule } from "./app.module";

/**
 * Fail fast (before listening) when production is misconfigured. In particular
 * never run with the built-in development JWT secret.
 */
function validateEnvironment(): void {
  if (process.env.NODE_ENV !== "production") {
    return;
  }
  const missing: string[] = [];
  if (!process.env.DATABASE_URL) {
    missing.push("DATABASE_URL");
  }
  const jwt = process.env.JWT_SECRET;
  if (
    jwt === undefined ||
    jwt === "" ||
    jwt === "dev-secret-do-not-use-in-production"
  ) {
    missing.push("JWT_SECRET (non-default)");
  }
  if (!process.env.CORS_ORIGIN) {
    missing.push("CORS_ORIGIN");
  }
  if (!process.env.APP_URL) {
    missing.push("APP_URL");
  }
  if (missing.length > 0) {
    throw new Error(
      `Refusing to start in production without: ${missing.join(", ")}`,
    );
  }
}

async function bootstrap() {
  validateEnvironment();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {});

  // Behind Cloudflare/Coolify: trust the proxy so req.ip is the real client,
  // and so the throttler can key on CF-Connecting-IP / X-Forwarded-For.
  app.set("trust proxy", 1);

  app.use(
    helmet({
      // The API only serves JSON (and Swagger in dev); the frontend owns the CSP.
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
      hsts: { maxAge: 31_536_000, includeSubDomains: true, preload: true },
    }),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());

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

      // Production only trusts CORS_ORIGIN; dev also allows localhost/dev hosts.
      if (process.env.NODE_ENV === "production") {
        if (envOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error("Not allowed by CORS"), false);
        return;
      }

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

  // Swagger is served at /api (and /api-json); it is a development aid and must
  // never be exposed in production. ENABLE_SWAGGER can only turn it off earlier.
  const enableSwagger =
    process.env.NODE_ENV !== "production" &&
    process.env.ENABLE_SWAGGER !== "false";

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
