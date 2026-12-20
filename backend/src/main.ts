import './load-env'; // doit rester le premier import
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = configureApp(await NestFactory.create<NestExpressApplication>(AppModule));

  const doc = new DocumentBuilder()
    .setTitle('API 9rayti')
    .setDescription('Tutorat entre étudiants : comptes, catalogue, demandes de cours, crédits, sessions d’examen.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, doc));

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`API 9rayti : http://localhost:${port}/api  ·  documentation : http://localhost:${port}/api/docs`);
}
void bootstrap();
