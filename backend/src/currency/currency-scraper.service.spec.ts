import { CurrencyScraperService } from "./currency-scraper.service";
import { CurrencyService } from "./currency.service";

const nbpResponse = [
  {
    effectiveDate: "2026-12-01",
    rates: [
      { currency: "dolar amerykański", code: "USD", mid: 3.6521 },
      { currency: "euro", code: "EUR", mid: 4.2437 },
      { currency: "SDR (MFW)", code: "XDR", mid: 5.1 },
      { currency: "bad", code: "GBP", mid: 0 },
    ],
  },
];

describe("CurrencyScraperService", () => {
  const updateExchangeRate = jest.fn();
  const create = jest.fn();
  let service: CurrencyScraperService;

  beforeEach(() => {
    updateExchangeRate.mockReset();
    create.mockReset();
    service = new CurrencyScraperService({
      updateExchangeRate,
      create,
    } as unknown as CurrencyService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("keeps known currencies with a positive rate", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => nbpResponse,
    } as Response);
    const rates = await service.fetchFromNbp();
    expect(rates.map((r) => r.code)).toEqual(["USD", "EUR"]);
    expect(rates[0]).toMatchObject({ rate: 3.6521, name: expect.any(String) });
  });

  it("returns nothing when NBP is unavailable", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue({ ok: false, status: 503 } as Response);
    await expect(service.fetchFromNbp()).resolves.toEqual([]);
  });

  it("stores each rate with the NBP source", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => nbpResponse,
    } as Response);
    await service.updateAllCurrencies();
    expect(updateExchangeRate).toHaveBeenCalledWith("USD", 3.6521, "NBP");
    expect(updateExchangeRate).toHaveBeenCalledWith("EUR", 4.2437, "NBP");
  });

  it("creates a missing currency and then records its rate", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [{ rates: [{ currency: "euro", code: "EUR", mid: 4.2 }] }],
    } as Response);
    updateExchangeRate.mockRejectedValueOnce(new Error("not found"));
    await service.updateAllCurrencies();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ code: "EUR", currentRate: 4.2 }),
    );
    expect(updateExchangeRate).toHaveBeenCalledTimes(2);
  });
});
