import { ParticipantRole, ParticipantSex, TripCategory } from "@prisma/client";
import type { App } from "supertest/types";
import request from "supertest";

import { ValidationPipe } from "@nestjs/common";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { TestingModule } from "@nestjs/testing";

import { AppModule } from "../src/app.module";
import { testPrisma } from "./clean-database";

describe("Trip authorization (e2e)", () => {
  let app: INestApplication<App>;
  const run = Date.now().toString();
  const ownerEmail = `e2e-trip-owner-${run}@example.com`;
  const otherEmail = `e2e-trip-other-${run}@example.com`;
  const password = "Haslo123!";
  let ownerToken = "";
  let otherToken = "";
  let tripId = 0;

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

    const registerAndLogin = async (userEmail: string): Promise<string> => {
      await request(app.getHttpServer())
        .post("/auth/register")
        .send({ email: userEmail, password })
        .expect(201);
      await testPrisma.user.update({
        where: { email: userEmail },
        data: { emailVerified: true },
      });
      const login = await request(app.getHttpServer())
        .post("/auth/login")
        .send({ email: userEmail, password })
        .expect(200);
      return login.body.token as string;
    };

    ownerToken = await registerAndLogin(ownerEmail);
    otherToken = await registerAndLogin(otherEmail);

    const participant = await testPrisma.participant.create({
      data: {
        name: "Owner",
        surname: "User",
        email: ownerEmail,
        role: ParticipantRole.ORGANIZER,
        sex: ParticipantSex.OTHER,
        isAdult: true,
      },
    });
    const trip = await testPrisma.trip.create({
      data: {
        title: `E2E Trip ${run}`,
        category: TripCategory.VACATION,
        participants: { connect: { id: participant.id } },
      },
    });
    tripId = trip.id;
  });

  afterAll(async () => {
    await testPrisma.trip.deleteMany({
      where: { title: { startsWith: "E2E Trip" } },
    });
    await testPrisma.user.deleteMany({
      where: { email: { startsWith: "e2e-trip-" } },
    });
    await testPrisma.participant.deleteMany({
      where: { email: { startsWith: "e2e-trip-" } },
    });
    await app.close();
  });

  it("lets a participant read their own trip", async () => {
    await request(app.getHttpServer())
      .get(`/trip/${tripId.toString()}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .expect(200);
  });

  it("forbids a non-member from reading the trip", async () => {
    await request(app.getHttpServer())
      .get(`/trip/${tripId.toString()}`)
      .set("Authorization", `Bearer ${otherToken}`)
      .expect(403);
  });

  it("omits other people's trips from the list", async () => {
    const list = await request(app.getHttpServer())
      .get("/trip")
      .set("Authorization", `Bearer ${otherToken}`)
      .expect(200);
    const ids = (list.body as { id: number }[]).map((trip) => trip.id);
    expect(ids).not.toContain(tripId);
  });
});
