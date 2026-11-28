import type { App } from "supertest/types";
import request from "supertest";

import { ValidationPipe } from "@nestjs/common";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { TestingModule } from "@nestjs/testing";

import { AppModule } from "../src/app.module";
import { testPrisma } from "./clean-database";

describe("Auth (e2e)", () => {
  let app: INestApplication<App>;
  const prefix = `e2e-auth-${Date.now().toString()}`;
  const email = `${prefix}@example.com`;
  const password = "Haslo123!";

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await testPrisma.user.deleteMany({
      where: { email: { startsWith: "e2e-auth-" } },
    });
    await app.close();
  });

  it("rejects unauthenticated access to a protected route", async () => {
    await request(app.getHttpServer()).get("/users/me").expect(401);
  });

  it("registers without issuing a token and blocks login until verified", async () => {
    const register = await request(app.getHttpServer())
      .post("/auth/register")
      .send({ email, password, username: "e2e" })
      .expect(201);
    expect(register.body.token).toBeUndefined();
    expect(register.body.message).toBeDefined();

    await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email, password })
      .expect(401);

    await testPrisma.user.update({
      where: { email },
      data: { emailVerified: true },
    });
  });

  it("rejects a wrong password with 401", async () => {
    await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email, password: "definitely-wrong" })
      .expect(401);
  });

  it("logs in with the correct password once verified", async () => {
    const login = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email, password })
      .expect(200);
    expect(login.body.token).toBeDefined();

    const me = await request(app.getHttpServer())
      .get("/users/me")
      .set("Authorization", `Bearer ${login.body.token}`)
      .expect(200);
    expect(me.body.email).toBe(email);
  });
});
