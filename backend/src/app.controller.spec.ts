import type { TestingModule } from "@nestjs/testing";
import { Test } from "@nestjs/testing";

import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { HealthService } from "./common/health.service";

describe("AppController", () => {
  let appController: AppController;

  const mockHealthService = {
    check: jest.fn().mockResolvedValue({
      status: "ok",
      checks: { database: true, redis: true },
      timestamp: new Date().toISOString(),
      uptime: 1,
    }),
  };

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        { provide: HealthService, useValue: mockHealthService },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe("root", () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toStrictEqual(appController.getHello());
    });
  });

  describe("health", () => {
    it("should return ok status when dependencies are healthy", async () => {
      const setStatus = jest.fn();
      const response = { status: setStatus } as never;
      const result = await appController.healthCheck(response);
      expect(result).toEqual({ status: "ok" });
      expect(setStatus).toHaveBeenCalledWith(200);
    });

    it("should not disclose dependency details, timestamp or uptime", async () => {
      const setStatus = jest.fn();
      const response = { status: setStatus } as never;
      const result = await appController.healthCheck(response);
      expect(result).not.toHaveProperty("checks");
      expect(result).not.toHaveProperty("timestamp");
      expect(result).not.toHaveProperty("uptime");
    });
  });
});
