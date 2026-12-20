import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

/**
 * Deux étudiants envoient leur demande pour la même heure au même instant : la transaction et le
 * verrou SELECT … FOR UPDATE ne laissent passer qu'une réservation ; l'autre reçoit une erreur 409.
 */
describe('Réservation concurrente (e2e)', () => {
  let app: NestExpressApplication;
  const http = () => request(app.getHttpServer());
  const login = async (email: string) =>
    (await http().post('/api/auth/login').send({ email, password: 'demo1234' }).expect(200)).body.token as string;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(mod.createNestApplication<NestExpressApplication>());
    await app.init();
  });

  afterAll(() => app.close());

  it('deux demandes simultanées sur la même heure : une seule passe, l’autre reçoit 409', async () => {
    const [omar, yasmine] = await Promise.all([login('omar@9rayti.tn'), login('yasmine@9rayti.tn')]);
    const tutors = (await http().get('/api/tutors?subject=probabilites').expect(200)).body as {
      id: string;
      firstName: string;
    }[];
    const sarra = tutors.find((t) => t.firstName === 'Sarra')!;
    const detail = (await http().get(`/api/tutors/${sarra.id}`).expect(200)).body as {
      slots: { id: number; booked?: boolean }[];
    };
    const slot = detail.slots.find((s) => !s.booked)!;
    const body = { tutorId: sarra.id, subjectCode: 'probabilites', slotId: slot.id, payWith: 'carte' };

    const results = await Promise.all(
      [omar, yasmine].map((token) => http().post('/api/requests').set('authorization', `Bearer ${token}`).send(body)),
    );

    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(results.find((r) => r.status === 409)!.body.message).toBe(
      'Cette heure vient d’être prise : choisis-en une autre',
    );
    const rows = await app
      .get(DataSource)
      .query<{ n: string }[]>(`SELECT count(*) AS n FROM demande WHERE "slotId" = $1`, [slot.id]);
    expect(Number(rows[0].n)).toBe(1);
    const [creneau] = await app
      .get(DataSource)
      .query<{ booked: boolean }[]>(`SELECT booked FROM creneau WHERE id = $1`, [slot.id]);
    expect(creneau.booked).toBe(true);
  });

  it('dix demandes simultanées sur une autre heure : toujours une seule réservation', async () => {
    const tokens = await Promise.all(['omar@9rayti.tn', 'yasmine@9rayti.tn'].map(login));
    const tutors = (await http().get('/api/tutors?subject=probabilites').expect(200)).body as {
      id: string;
      firstName: string;
    }[];
    const sarra = tutors.find((t) => t.firstName === 'Sarra')!;
    const detail = (await http().get(`/api/tutors/${sarra.id}`).expect(200)).body as {
      slots: { id: number; booked?: boolean }[];
    };
    const slot = detail.slots.find((s) => !s.booked)!;
    const body = { tutorId: sarra.id, subjectCode: 'probabilites', slotId: slot.id, payWith: 'carte' };
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        http()
          .post('/api/requests')
          .set('authorization', `Bearer ${tokens[i % 2]}`)
          .send(body),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(9);
  });
});
