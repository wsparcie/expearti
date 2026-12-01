import { Injectable, Logger } from "@nestjs/common";

import { CurrencyService } from "./currency.service";

export interface ScrapedCurrencyRate {
  code: string;
  name: string;
  rate: number;
}

interface NbpTable {
  effectiveDate: string;
  rates: { currency: string; code: string; mid: number }[];
}

const NBP_TABLE_A_URL =
  "https://api.nbp.pl/api/exchangerates/tables/A?format=json";
const RATE_SOURCE = "NBP";

const CURRENCY_NAMES: Record<string, string> = {
  EUR: "Euro",
  USD: "United States Dollar",
  GBP: "British Pound",
  CHF: "Swiss Franc",
  CZK: "Czech Koruna",
  SEK: "Swedish Krona",
  NOK: "Norwegian Krone",
  DKK: "Danish Krone",
  JPY: "Japanese Yen",
  CAD: "Canadian Dollar",
  AUD: "Australian Dollar",
  NZD: "New Zealand Dollar",
  HUF: "Hungarian Forint",
  MXN: "Mexican Peso",
  RON: "Romanian Leu",
  THB: "Thai Baht",
  TRY: "Turkish Lira",
  ZAR: "South African Rand",
  CNY: "Chinese Yuan",
  CNH: "Chinese Yuan",
  HKD: "Hong Kong Dollar",
};

@Injectable()
export class CurrencyScraperService {
  private readonly logger = new Logger(CurrencyScraperService.name);

  constructor(private readonly currencyService: CurrencyService) {}

  async fetchFromNbp(): Promise<ScrapedCurrencyRate[]> {
    try {
      const response = await fetch(NBP_TABLE_A_URL, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        this.logger.error(`NBP responded with HTTP ${response.status}`);
        return [];
      }
      const tables = (await response.json()) as NbpTable[];
      const rates = (tables[0]?.rates ?? [])
        .filter(
          (entry) =>
            this.hasKnownName(entry.code) &&
            Number.isFinite(entry.mid) &&
            entry.mid > 0,
        )
        .map((entry) => ({
          code: entry.code,
          name: this.getCurrencyName(entry.code),
          rate: entry.mid,
        }));
      if (rates.length === 0) {
        this.logger.error("NBP returned no usable rates");
      }
      return rates;
    } catch (error) {
      this.logger.error("Failed to fetch exchange rates from NBP", error);
      return [];
    }
  }

  async updateAllCurrencies(): Promise<void> {
    const rates = await this.fetchFromNbp();
    for (const rate of rates) {
      try {
        await this.currencyService.updateExchangeRate(
          rate.code,
          rate.rate,
          RATE_SOURCE,
        );
      } catch {
        try {
          await this.currencyService.create({
            code: rate.code,
            name: rate.name,
            currentRate: rate.rate,
            isActive: true,
          });
          await this.currencyService.updateExchangeRate(
            rate.code,
            rate.rate,
            RATE_SOURCE,
          );
        } catch (error) {
          this.logger.error(`Failed to store the rate for ${rate.code}`, error);
        }
      }
    }
  }

  private hasKnownName(code: string): boolean {
    return code in CURRENCY_NAMES;
  }

  private getCurrencyName(code: string): string {
    return CURRENCY_NAMES[code] ?? `${code} Currency`;
  }
}
