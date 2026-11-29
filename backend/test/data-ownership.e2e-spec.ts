import {
  ParticipantRole,
  Role,
  TripCategory,
} from "@prisma/client";
import request from "supertest";
import type { App } from "supertest/types";

import { ValidationPipe } from "@nestjs/common";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { TestingModule } from "@nestjs/testing";

import { AppModule } from "../src/app.module";
import { testPrisma } from "./clean-database";

function idFrom(response: { body: unknown }): number {
  return (response.body as { id: number }).id;
}

function idsFrom(response: { body: unknown }): number[] {
  return (response.body as { id: number }[]).map((item) => item.id);
}

const authHeader = (token: string): Record<string, string> => ({
  Authorization: `Bearer ${token}`,
});

describe("Data ownership (e2e)", () => {
  let app: INestApplication<App>;
  const run = Date.now().toString();
  const ownerEmail = `e2e-owner-${run}@example.com`;
  const otherEmail = `e2e-other-${run}@example.com`;
  const adminEmail = `e2e-admin-${run}@example.com`;
  const password = "Haslo123!";

  let ownerToken = "";
  let otherToken = "";
  let adminToken = "";
  let ownerParticipantId = 0;
  let otherParticipantId = 0;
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
        forbidUnknownValues: true,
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
    adminToken = await registerAndLogin(adminEmail);
    await testPrisma.user.update({
      where: { email: adminEmail },
      data: { role: Role.ADMIN },
    });

    const ownerParticipant = await request(app.getHttpServer())
      .post("/participant")
      .set(authHeader(ownerToken))
      .send({
        name: "Owner",
        role: ParticipantRole.ORGANIZER,
      })
      .expect(201);
    ownerParticipantId = idFrom(ownerParticipant);
    await testPrisma.user.update({
      where: { email: ownerEmail },
      data: { participantId: ownerParticipantId },
    });

    const otherParticipant = await request(app.getHttpServer())
      .post("/participant")
      .set(authHeader(otherToken))
      .send({
        name: "Other",
        role: ParticipantRole.PARTICIPANT,
      })
      .expect(201);
    otherParticipantId = idFrom(otherParticipant);
    await testPrisma.user.update({
      where: { email: otherEmail },
      data: { participantId: otherParticipantId },
    });

    const trip = await request(app.getHttpServer())
      .post("/trip")
      .set(authHeader(ownerToken))
      .send({
        title: `E2E ownership trip ${run}`,
        category: TripCategory.VACATION,
        participantsIds: [ownerParticipantId],
      })
      .expect(201);
    tripId = idFrom(trip);
  });

  afterAll(async () => {
    await app.close();
  });

  it("lists only participants from the caller's trips or creations", async () => {
    const ownerList = await request(app.getHttpServer())
      .get("/participant")
      .set(authHeader(ownerToken))
      .expect(200);
    const ownerIds = idsFrom(ownerList);
    expect(ownerIds).toContain(ownerParticipantId);
    expect(ownerIds).not.toContain(otherParticipantId);

    const otherList = await request(app.getHttpServer())
      .get("/participant")
      .set(authHeader(otherToken))
      .expect(200);
    const otherIds = idsFrom(otherList);
    expect(otherIds).toContain(otherParticipantId);
    expect(otherIds).not.toContain(ownerParticipantId);
  });

  it("does not let another account read, change or delete a participant", async () => {
    await request(app.getHttpServer())
      .get(`/participant/${ownerParticipantId.toString()}`)
      .set(authHeader(otherToken))
      .expect(404);
    await request(app.getHttpServer())
      .patch(`/participant/${ownerParticipantId.toString()}`)
      .set(authHeader(otherToken))
      .send({ name: "Hacked" })
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/participant/${ownerParticipantId.toString()}`)
      .set(authHeader(otherToken))
      .expect(404);
  });

  it("does not let a caller link a participant outside their trips to a trip", async () => {
    await request(app.getHttpServer())
      .post("/trip")
      .set(authHeader(ownerToken))
      .send({
        title: `E2E hijack trip ${run}`,
        category: TripCategory.VACATION,
        participantsIds: [ownerParticipantId, otherParticipantId],
      })
      .expect(403);
  });

  it("shares participants with members of a common trip", async () => {
    await testPrisma.trip.update({
      where: { id: tripId },
      data: {
        participants: { connect: { id: otherParticipantId } },
      },
    });

    const otherList = await request(app.getHttpServer())
      .get("/participant")
      .set(authHeader(otherToken))
      .expect(200);
    const otherIds = idsFrom(otherList);
    expect(otherIds).toContain(ownerParticipantId);
  });

  it("keeps personal notes private and shares trip notes with trip members", async () => {
    const personalNote = await request(app.getHttpServer())
      .post("/note")
      .set(authHeader(ownerToken))
      .send({ title: `Private note ${run}`, content: "secret" })
      .expect(201);
    const personalNoteId = idFrom(personalNote);

    const otherNotes = await request(app.getHttpServer())
      .get("/note")
      .set(authHeader(otherToken))
      .expect(200);
    const otherNoteIds = idsFrom(otherNotes);
    expect(otherNoteIds).not.toContain(personalNoteId);

    await request(app.getHttpServer())
      .get(`/note/${personalNoteId.toString()}`)
      .set(authHeader(otherToken))
      .expect(404);
    await request(app.getHttpServer())
      .patch(`/note/${personalNoteId.toString()}`)
      .set(authHeader(otherToken))
      .send({ content: "changed" })
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/note/${personalNoteId.toString()}`)
      .set(authHeader(otherToken))
      .expect(404);

    const tripNote = await request(app.getHttpServer())
      .post("/note")
      .set(authHeader(ownerToken))
      .send({ title: `Shared note ${run}`, content: "shared", tripId })
      .expect(201);

    const otherTripNotes = await request(app.getHttpServer())
      .get("/note")
      .set(authHeader(otherToken))
      .expect(200);
    const otherTripNoteIds = idsFrom(otherTripNotes);
    expect(otherTripNoteIds).toContain(idFrom(tripNote));
  });

  it("keeps personal calendar events private and shares trip events", async () => {
    const personalEvent = await request(app.getHttpServer())
      .post("/calendar")
      .set(authHeader(ownerToken))
      .send({
        title: `Private event ${run}`,
        startDate: "2026-12-01T10:00:00.000Z",
        endDate: "2026-12-01T11:00:00.000Z",
      })
      .expect(201);

    const otherEvents = await request(app.getHttpServer())
      .get("/calendar")
      .set(authHeader(otherToken))
      .expect(200);
    const otherEventIds = idsFrom(otherEvents);
    expect(otherEventIds).not.toContain(idFrom(personalEvent));

    await request(app.getHttpServer())
      .get(`/calendar/${idFrom(personalEvent).toString()}`)
      .set(authHeader(otherToken))
      .expect(404);

    const tripEvent = await request(app.getHttpServer())
      .post("/calendar")
      .set(authHeader(ownerToken))
      .send({
        title: `Shared event ${run}`,
        startDate: "2026-12-02T10:00:00.000Z",
        endDate: "2026-12-02T11:00:00.000Z",
        tripId,
      })
      .expect(201);

    const otherTripEvents = await request(app.getHttpServer())
      .get("/calendar")
      .set(authHeader(otherToken))
      .expect(200);
    const otherTripEventIds = idsFrom(otherTripEvents);
    expect(otherTripEventIds).toContain(idFrom(tripEvent));
  });

  it("only lets admins write news and recommendations", async () => {
    await request(app.getHttpServer())
      .post("/news")
      .set(authHeader(ownerToken))
      .send({ title: `User news ${run}`, content: "nope" })
      .expect(403);

    const news = await request(app.getHttpServer())
      .post("/news")
      .set(authHeader(adminToken))
      .send({ title: `Admin news ${run}`, content: "hello" })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/news/${idFrom(news).toString()}`)
      .set(authHeader(ownerToken))
      .send({ content: "hacked" })
      .expect(403);
    await request(app.getHttpServer())
      .delete(`/news/${idFrom(news).toString()}`)
      .set(authHeader(ownerToken))
      .expect(403);

    await request(app.getHttpServer())
      .post("/recommendation")
      .set(authHeader(ownerToken))
      .send({ type: "place", name: `User rec ${run}` })
      .expect(403);

    const recommendation = await request(app.getHttpServer())
      .post("/recommendation")
      .set(authHeader(adminToken))
      .send({ type: "place", name: `Admin rec ${run}` })
      .expect(201);

    await request(app.getHttpServer())
      .delete(`/recommendation/${idFrom(recommendation).toString()}`)
      .set(authHeader(ownerToken))
      .expect(403);
  });
});
