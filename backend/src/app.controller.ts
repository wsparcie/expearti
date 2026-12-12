import type { Response } from "express";

import { Controller, Get, HttpCode, HttpStatus, Res } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

import { AppService } from "./app.service";
import { Public } from "./auth/public.decorator";
import { HealthService } from "./common/health.service";

@Controller("wakacyjne")
@ApiTags("wakacyjne")
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly healthService: HealthService,
  ) {}

  @Public()
  @HttpCode(418)
  @Get("backend")
  @ApiOperation({
    summary: "Jak to jest być skrybą, dobrze?",
    description: `A, wie pan, moim zdaniem to nie ma tak, że dobrze, albo że niedobrze.
Gdybym miał powiedzieć, co cenię w życiu najbardziej, powiedziałbym, że ludzi.
Ludzi, którzy podali mi pomocną dłoń, kiedy sobie nie radziłem, kiedy byłem sam,
i co ciekawe, to właśnie przypadkowe spotkania wpływają na nasze życie.
Chodzi o to, że kiedy wyznaje się pewne wartości, nawet pozornie uniwersalne,
bywa, że nie znajduje się zrozumienia, które by tak rzec, które pomaga się nam rozwijać.
Ja miałem szczęście, by tak rzec, ponieważ je znalazłem, i dziękuję życiu!
Dziękuję mu; życie to śpiew, życie to taniec, życie to miłość!
Wielu ludzi pyta mnie o to samo: ale jak ty to robisz, skąd czerpiesz tę radość? A ja odpowiadam, że to proste!
To umiłowanie życia. To właśnie ono sprawia, że dzisiaj na przykład buduję maszyny, a jutro – kto wie? Dlaczego by nie – oddam się pracy społecznej i będę, ot, choćby, sadzić... doć— m-marchew...`,
  })
  @ApiResponse({
    status: 418,
    description: `I'm a teapot and I don't support coffee; anyway the quote had been retrieved successfully`,
  })
  getHello(): { title: string; quote: string } {
    return this.appService.getHello();
  }

  @Public()
  @Get("health")
  @ApiOperation({ summary: "Liveness/readiness probe (database + redis)" })
  @ApiResponse({
    status: 200,
    description: "All dependencies reachable",
  })
  @ApiResponse({
    status: 503,
    description: "One or more dependencies are unreachable",
  })
  async healthCheck(
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ status: "ok" | "error" }> {
    const result = await this.healthService.check();
    response.status(
      result.status === "ok" ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE,
    );
    // Only expose a bare status so this public endpoint does not disclose the
    // dependency stack, per-check results, server time or process uptime.
    return { status: result.status };
  }
}
