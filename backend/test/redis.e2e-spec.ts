import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import Redis from 'ioredis';
import { filter, firstValueFrom, timeout } from 'rxjs';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { NotificationsService } from '../src/notifications/notifications.service';

/**
 * Deux instances de l'API, la même base et le même Redis, comme derrière un répartiteur de charge.
 * Sur un vrai Redis : REDIS_TEST_URL (fourni en CI) ; ignoré sinon. Les autres fichiers de test
 * gardent leur compteur en mémoire (REDIS_URL n'est défini que le temps de ce fichier).
 */
const url = process.env.REDIS_TEST_URL;
(url ? describe : describe.skip)('Deux instances de l’API derrière Redis (e2e)', () => {
  let a: NestExpressApplication;
  let b: NestExpressApplication;
  const before = { redis: process.env.REDIS_URL, limit: process.env.AUTH_RATE_LIMIT };

  const start = async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const app = configureApp(mod.createNestApplication<NestExpressApplication>());
    await app.init();
    return app;
  };

  beforeAll(async () => {
    const admin = new Redis(url!);
    const keys = await admin.keys('9rayti:limite:*');
    if (keys.length) await admin.del(...keys);
    await admin.quit();
    process.env.REDIS_URL = url;
    process.env.AUTH_RATE_LIMIT = '4';
    a = await start();
    b = await start();
  });

  afterAll(async () => {
    await a?.close();
    await b?.close();
    if (before.redis === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = before.redis;
    if (before.limit === undefined) delete process.env.AUTH_RATE_LIMIT;
    else process.env.AUTH_RATE_LIMIT = before.limit;
  });

  it('chaque instance voit Redis dans /api/health', async () => {
    for (const app of [a, b]) {
      const r = await request(app.getHttpServer()).get('/api/health').expect(200);
      expect(r.body).toEqual(expect.objectContaining({ status: 'ok', redis: 'ok' }));
    }
  });

  it('la limite de connexions est partagée : les essais faits sur A comptent sur B', async () => {
    const tryLogin = (app: NestExpressApplication) =>
      request(app.getHttpServer()).post('/api/auth/login').send({ email: 'personne@9rayti.tn', password: 'mauvais1' });
    for (let i = 0; i < 4; i++) expect((await tryLogin(a)).status).toBe(401);
    const blocked = await tryLogin(b).expect(429);
    expect(blocked.body.message).toContain('Réessaie dans une minute');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('une notification créée par A arrive dans le flux en direct ouvert sur B', async () => {
    const [{ id }] = await a
      .get(DataSource)
      .query<{ id: string }[]>(`SELECT id FROM compte WHERE email = 'omar@9rayti.tn'`);
    const onB = firstValueFrom(
      b
        .get(NotificationsService)
        .stream(id)
        .pipe(
          filter((e) => e.type === 'notification'),
          timeout(5_000),
        ),
    );
    await new Promise((r) => setTimeout(r, 200)); // le temps que l'abonnement de B soit actif
    const saved = await a.get(NotificationsService).notify(null, id, 'demande_acceptee', { tutor: 'Sarra' }, '/espace');
    const event = await onB;
    expect(event.data).toEqual(expect.objectContaining({ id: saved.id, type: 'demande_acceptee', link: '/espace' }));
  });

  it('un événement n’est pas livré à un autre utilisateur', async () => {
    const [{ id: omar }] = await a
      .get(DataSource)
      .query<{ id: string }[]>(`SELECT id FROM compte WHERE email = 'omar@9rayti.tn'`);
    const [{ id: sarra }] = await a
      .get(DataSource)
      .query<{ id: string }[]>(`SELECT id FROM compte WHERE email = 'sarra@9rayti.tn'`);
    const received: unknown[] = [];
    const sub = b
      .get(NotificationsService)
      .stream(sarra)
      .pipe(filter((e) => e.type === 'notification'))
      .subscribe((e) => received.push(e));
    await a.get(NotificationsService).notify(null, omar, 'demande_refusee', {}, null);
    await new Promise((r) => setTimeout(r, 400));
    sub.unsubscribe();
    expect(received).toEqual([]);
  });
});
