import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';

/** Réglages communs de l'API, partagés par main.ts et les tests d'intégration. */
export function configureApp(app: NestExpressApplication): NestExpressApplication {
  // Photos de profil envoyées en JSON (data URL, 300 ko au plus).
  app.useBodyParser('json', { limit: '600kb' });
  app.setGlobalPrefix('api');
  // En-têtes de sécurité HTTP (nosniff, anti-iframe, referrer-policy…). L'API ne sert que du JSON
  // et la page Swagger : pas de CSP ici, et les réponses restent lisibles depuis l'interface Angular.
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.enableCors({ origin: (process.env.CORS_ORIGIN ?? 'http://localhost:4200').split(',') });
  // Refuse tout champ inconnu et convertit les types : les DTO sont la seule porte d'entrée.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  return app;
}
