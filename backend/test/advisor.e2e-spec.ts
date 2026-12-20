import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

/**
 * Conseiller IA de bout en bout, sur la vraie base. Sans clé Gemini (comme en CI), ce sont les
 * règles locales qui répondent : la réponse est la même forme, avec source « regles ».
 */
describe('Conseiller IA (e2e)', () => {
  let app: NestExpressApplication;
  const ask = (body: object) => request(app.getHttpServer()).post('/api/advisor').send(body);

  beforeAll(async () => {
    delete process.env.GEMINI_API_KEY;
    process.env.ADVISOR_RATE_LIMIT = '100'; // la limite est lue à chaque requête : large ici, stricte dans le dernier test
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(mod.createNestApplication<NestExpressApplication>());
    await app.init();
  });

  afterAll(() => app.close());

  it('propose des tuteurs de la base pour un besoin écrit librement', async () => {
    const r = await ask({
      need: 'J’ai un DS de probabilités jeudi, moins de 25 DT, en arabe si possible',
      lang: 'fr',
    }).expect(200);
    expect(r.body.source).toBe('regles');
    expect(r.body.summary).toContain('Probabilités');
    expect(r.body.picks.length).toBeGreaterThan(0);
    for (const p of r.body.picks) {
      expect(p.subjectCode).toBe('probabilites');
      expect(p.tutor.id).toBe(p.tutorId);
      expect(p.tutor.languages).toContain('ar');
      expect(
        p.tutor.subjects.find((s: { code: string }) => s.code === 'probabilites').pricePerHourMillimes,
      ).toBeLessThanOrEqual(25_000);
      expect(typeof p.why).toBe('string');
    }
  });

  it('répond en arabe et en anglais', async () => {
    const ar = await ask({ need: 'عندي امتحان في الشبكات غدوة', lang: 'ar' }).expect(200);
    expect(ar.body.summary).toContain('الشبكات');
    expect(ar.body.picks[0].subjectCode).toBe('reseaux');
    const en = await ask({ need: 'help with signal processing', lang: 'en' }).expect(200);
    expect(en.body.summary).toMatch(/^For Signal processing/);
  });

  it('langue par défaut : français', async () => {
    const r = await ask({ need: 'algèbre linéaire' }).expect(200);
    expect(r.body.summary).toMatch(/^Pour Algèbre/);
  });

  const invalid: [object, string][] = [
    [{}, 'besoin absent'],
    [{ need: 'abc' }, 'besoin trop court'],
    [{ need: 'x'.repeat(501) }, 'besoin trop long'],
    [{ need: 'probabilités', lang: 'de' }, 'langue inconnue'],
    [{ need: 'probabilités', admin: true }, 'champ en trop'],
  ];
  it.each(invalid)('refuse un corps invalide (%j : %s)', (body) => ask(body).expect(400));

  it('limite le nombre de demandes par minute', async () => {
    process.env.ADVISOR_RATE_LIMIT = '12';
    const statuses: number[] = [];
    for (let i = 0; i < 14; i++) statuses.push((await ask({ need: 'probabilités' })).status);
    expect(statuses).toContain(429);
    expect(statuses.slice(statuses.indexOf(429))).toEqual(statuses.slice(statuses.indexOf(429)).map(() => 429));
    const r = await ask({ need: 'probabilités' }).expect(429);
    expect(r.body.message).toContain('Réessaie dans une minute');
  });
});
