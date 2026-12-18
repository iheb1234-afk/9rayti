import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

/**
 * Tests d'intégration : démarrent l'API complète sur la base PostgreSQL locale
 * (npm run db:local). Les comptes de démonstration sont créés au premier démarrage.
 */
describe('API 9rayti (e2e)', () => {
  let app: NestExpressApplication;
  let student: string;
  let tutor: string;

  const login = async (email: string) =>
    (await request(app.getHttpServer()).post('/api/auth/login').send({ email, password: 'demo1234' }).expect(200)).body
      .token as string;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(mod.createNestApplication<NestExpressApplication>());
    await app.init();
    student = await login('omar@9rayti.tn');
    tutor = await login('sarra@9rayti.tn');
  });

  afterAll(() => app.close());

  const api = () => request(app.getHttpServer());
  const sarraId = async () =>
    (await api().get('/api/tutors?subject=probabilites').expect(200)).body.find(
      (t: { firstName: string }) => t.firstName === 'Sarra',
    ).id as string;

  it('GET /api/health répond avec la base de données', () =>
    request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect((r) => expect(r.body.status).toBe('ok')));

  it('refuse un mauvais mot de passe', () =>
    request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'omar@9rayti.tn', password: 'mauvais1' })
      .expect(401));

  it('la recherche ne renvoie que des tuteurs validés de la matière', async () => {
    const r = await request(app.getHttpServer()).get('/api/tutors?subject=probabilites').expect(200);
    expect(r.body.length).toBeGreaterThan(0);
    for (const t of r.body) expect(t.subjects.map((s: { code: string }) => s.code)).toContain('probabilites');
  });

  it('protège les routes réservées', async () => {
    await request(app.getHttpServer()).get('/api/requests/mine').expect(401);
    await request(app.getHttpServer())
      .get('/api/tutor/dashboard')
      .set('authorization', `Bearer ${student}`)
      .expect(403);
  });

  it('parcours complet : demande → acceptation → salle de cours → fin', async () => {
    const tutors = await request(app.getHttpServer()).get('/api/tutors?subject=statistique').expect(200);
    const sarra = tutors.body.find((t: { firstName: string }) => t.firstName === 'Sarra');
    const detail = await request(app.getHttpServer()).get(`/api/tutors/${sarra.id}`).expect(200);
    const slot = detail.body.slots.filter((s: { booked: boolean }) => !s.booked).pop();

    const created = await request(app.getHttpServer())
      .post('/api/requests')
      .set('authorization', `Bearer ${student}`)
      .send({ tutorId: sarra.id, subjectCode: 'statistique', slotId: slot.id, payWith: 'carte' })
      .expect(201);
    expect(created.body.state).toBe('en_attente');
    expect(created.body.totalMillimes).toBe(created.body.amountMillimes + 3000);

    // Le même créneau ne peut pas être réservé deux fois.
    await request(app.getHttpServer())
      .post('/api/requests')
      .set('authorization', `Bearer ${student}`)
      .send({ tutorId: sarra.id, subjectCode: 'statistique', slotId: slot.id, payWith: 'carte' })
      .expect(409);

    // La salle reste fermée tant que le tuteur n'a pas accepté.
    await request(app.getHttpServer())
      .get(`/api/classroom/${created.body.id}`)
      .set('authorization', `Bearer ${student}`)
      .expect(403);

    const accepted = await request(app.getHttpServer())
      .post(`/api/requests/${created.body.id}/accept`)
      .set('authorization', `Bearer ${tutor}`)
      .expect(200);
    expect(accepted.body.state).toBe('acceptee');

    const room = await request(app.getHttpServer())
      .get(`/api/classroom/${created.body.id}`)
      .set('authorization', `Bearer ${student}`)
      .expect(200);
    expect(room.body.jitsiUrl).toMatch(/^https:\/\/meet\.jit\.si\/9rayti-/);

    // Une fois acceptée, l'étudiant ne peut plus annuler.
    await request(app.getHttpServer())
      .post(`/api/requests/${created.body.id}/cancel`)
      .set('authorization', `Bearer ${student}`)
      .expect(400);

    const done = await request(app.getHttpServer())
      .post(`/api/requests/${created.body.id}/complete`)
      .set('authorization', `Bearer ${tutor}`)
      .expect(200);
    expect(done.body.state).toBe('faite');
    expect(done.body.canReport).toBe(true);
  });

  describe('Objectif 4', () => {
    it('masque les coordonnées dans les messages (règle anti-fuite)', async () => {
      const id = await sarraId();
      const sent = await api()
        .post(`/api/messages/${id}`)
        .set('authorization', `Bearer ${student}`)
        .send({ body: 'écris-moi sur WhatsApp au 22 345 678' })
        .expect(201);
      expect(sent.body.masked).toBe(true);
      expect(sent.body.body).not.toContain('345');
      const thread = await api().get(`/api/messages/${id}`).set('authorization', `Bearer ${student}`).expect(200);
      expect(thread.body.messages.at(-1).body).toBe(sent.body.body);
    });

    it('le tuteur est notifié du message, et le reçoit dans sa liste de conversations', async () => {
      const notifs = await api().get('/api/notifications').set('authorization', `Bearer ${tutor}`).expect(200);
      expect(notifs.body.items.some((n: { type: string }) => n.type === 'message')).toBe(true);
      const threads = await api().get('/api/messages').set('authorization', `Bearer ${tutor}`).expect(200);
      expect(threads.body.some((t: { partner: { name: string } }) => t.partner.name === 'Omar')).toBe(true);
    });

    it('ajoute puis retire un tuteur des favoris', async () => {
      const id = await sarraId();
      const added = await api().put(`/api/favorites/${id}`).set('authorization', `Bearer ${student}`).expect(200);
      expect(added.body).toContain(id);
      const removed = await api().delete(`/api/favorites/${id}`).set('authorization', `Bearer ${student}`).expect(200);
      expect(removed.body).not.toContain(id);
    });

    it('l’admin tranche un signalement : l’étudiant est remboursé en crédits', async () => {
      const admin = await login('admin@9rayti.tn');
      const reports = await api().get('/api/admin/reports').set('authorization', `Bearer ${admin}`).expect(200);
      if (!reports.body.length) return; // déjà tranché lors d'un passage précédent sur la même base
      const r = reports.body[0];
      const owner = r.student.firstName === 'Omar' ? student : null;
      const before = owner
        ? (await api().get('/api/credits/me').set('authorization', `Bearer ${owner}`)).body.balanceMillimes
        : 0;
      const resolved = await api()
        .post(`/api/admin/reports/${r.id}/resolve`)
        .set('authorization', `Bearer ${admin}`)
        .send({ decision: 'rembourser', note: 'Retard confirmé' })
        .expect(200);
      expect(resolved.body.state).toBe('remboursee');
      if (owner) {
        const after = (await api().get('/api/credits/me').set('authorization', `Bearer ${owner}`)).body.balanceMillimes;
        expect(after - before).toBe(r.totalMillimes);
      }
    });

    it('chiffres publics, avis récents et revenus du tuteur', async () => {
      const stats = await api().get('/api/stats').expect(200);
      expect(stats.body.tutors).toBeGreaterThan(0);
      await api().get('/api/reviews/latest').expect(200);
      const revenue = await api().get('/api/tutor/revenue').set('authorization', `Bearer ${tutor}`).expect(200);
      expect(revenue.body.weeks).toHaveLength(12);
    });

    it('formulaire de contact public, avec validation', async () => {
      await api()
        .post('/api/contact')
        .send({ name: 'A', email: 'pas-un-email', topic: 'question', message: 'court' })
        .expect(400);
      await api()
        .post('/api/contact')
        .send({
          name: 'Visiteur',
          email: 'visiteur@exemple.tn',
          topic: 'question',
          message: 'Comment devenir tuteur sur 9rayti ?',
        })
        .expect(201);
    });
  });
  // En dernier : après ce test, la limite bloque les connexions depuis cette adresse pendant une minute.
  describe('sécurité', () => {
    it('envoie les en-têtes de sécurité HTTP', async () => {
      const res = await api().get('/api/health').expect(200);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    });

    it('limite les tentatives de connexion (10 par minute et par adresse)', async () => {
      const statuses: number[] = [];
      let last: request.Response | undefined;
      for (let i = 0; i < 12; i++) {
        last = await api().post('/api/auth/login').send({ email: 'omar@9rayti.tn', password: 'mauvais-mot' });
        statuses.push(last.status);
      }
      expect(statuses).toContain(401);
      expect(last?.status).toBe(429);
      expect(last?.body.message).toBe('Trop de tentatives. Réessaie dans une minute.');
    });
  });
});
