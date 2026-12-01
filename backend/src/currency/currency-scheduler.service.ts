import { Injectable, Logger, OnApplicationBootstrap } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";

import { CurrencyService } from "./currency.service";
import { CurrencyScraperService } from "./currency-scraper.service";

@Injectable()
export class CurrencySchedulerService implements OnApplicationBootstrap {
  private readonly logger = new Logger(CurrencySchedulerService.name);

  constructor(
    private readonly currencyScraperService: CurrencyScraperService,
    private readonly currencyService: CurrencyService,
  ) {}

  onApplicationBootstrap(): void {
    void this.fillMissingRates();
  }

  private async fillMissingRates(): Promise<void> {
    try {
      const status = await this.currencyService.getRatesStatus();
      if (status.updatedAt === null) {
        await this.currencyScraperService.updateAllCurrencies();
      }
    } catch (error) {
      this.logger.error("Failed to fill missing exchange rates", error);
    }
  }

  @Cron("0 6 * * 1-6")
  async handleCurrencyUpdate() {
    try {
      await this.currencyScraperService.updateAllCurrencies();
    } catch (error) {
      this.logger.error("Failed scheduled currency update", error);
    }
  }

  async triggerManualUpdate(): Promise<void> {
    try {
      await this.currencyScraperService.updateAllCurrencies();
    } catch (error) {
      this.logger.error("Failed manual currency update", error);
    }
  }
}
