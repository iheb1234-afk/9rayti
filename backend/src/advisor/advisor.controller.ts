import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags, ApiTooManyRequestsResponse } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AdvisorDto } from './advisor.dto';
import { AdvisorService } from './advisor.service';

@ApiTags('Conseiller IA')
@Controller('advisor')
export class AdvisorController {
  constructor(private readonly advisor: AdvisorService) {}

  @Post()
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: () => Number(process.env.ADVISOR_RATE_LIMIT ?? 8), ttl: 60_000 } }) // lu à chaque requête
  @ApiOperation({
    summary: 'Propose trois tuteurs à partir d’une demande écrite librement',
    description:
      'Gemini choisit parmi les tuteurs validés de la base ; la réponse est vérifiée (tuteurs et matières existants). ' +
      'Sans clé GEMINI_API_KEY, ou si Gemini ne répond pas, des règles locales prennent le relais (source « regles »).',
  })
  @ApiOkResponse({ description: 'Résumé et trois tuteurs au plus, chacun avec sa raison' })
  @ApiTooManyRequestsResponse({ description: 'Trop de demandes : réessaie dans une minute' })
  advise(@Body() body: AdvisorDto) {
    return this.advisor.advise(body.need, body.lang ?? 'fr');
  }
}
