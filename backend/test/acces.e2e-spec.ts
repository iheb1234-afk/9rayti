import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

type Who = 'anonyme' | 'etudiant' | 'tuteur' | 'admin';
type Verb = 'get' | 'post';

/**
 * Matrice des droits d'accès : chaque route protégée est appelée par un visiteur anonyme,
 * un étudiant, un tuteur et l'administratrice. Les refus doivent être de vrais refus de l'API
 * (401 sans jeton, 403 avec un autre rôle), pas seulement des pages cachées dans Angular.
 */
describe('API 9rayti : droits d’accès route par route (e2e)', () => {
  let app: NestExpressApplication;
  const tokens: Partial<Record<Who, string>> = {};
  const fake = '00000000-0000-4000-8000-000000000000';

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(mod.createNestApplication<NestExpressApplication>());
    await app.init();
    const login = async (email: string) =>
      (await request(app.getHttpServer()).post('/api/auth/login').send({ email, password: 'demo1234' }).expect(200))
        .body.token as string;
    tokens.etudiant = await login('omar@9rayti.tn');
    tokens.tuteur = await login('sarra@9rayti.tn');
    tokens.admin = await login('admin@9rayti.tn');
  });
  afterAll(() => app.close());

  const call = (verb: Verb, url: string, who: Who) => {
    const r = request(app.getHttpServer())[verb](url);
    return who === 'anonyme' ? r : r.set('authorization', `Bearer ${tokens[who]}`);
  };

  const ROUTES: [Verb, string, Who[]][] = [
    ['get', '/api/admin/overview', ['admin']],
    ['get', '/api/admin/tutors/pending', ['admin']],
    ['post', `/api/admin/tutors/${fake}/validate`, ['admin']],
    ['get', '/api/admin/reports', ['admin']],
    ['post', `/api/admin/reports/${fake}/resolve`, ['admin']],
    ['get', '/api/admin/requests', ['admin']],
    ['get', '/api/admin/subjects', ['admin']],
    ['get', '/api/admin/contact', ['admin']],
    ['get', '/api/auth/me', ['etudiant', 'tuteur', 'admin']],
    ['get', '/api/credits/me', ['etudiant']],
    ['post', '/api/requests', ['etudiant']],
    ['get', '/api/requests/mine', ['etudiant']],
    ['post', `/api/requests/${fake}/cancel`, ['etudiant']],
    ['post', `/api/requests/${fake}/report`, ['etudiant']],
    ['post', `/api/requests/${fake}/review`, ['etudiant']],
    ['get', '/api/tutor/requests', ['tuteur']],
    ['get', '/api/tutor/dashboard', ['tuteur']],
    ['get', '/api/tutor/revenue', ['tuteur']],
    ['post', `/api/requests/${fake}/accept`, ['tuteur']],
    ['post', `/api/requests/${fake}/refuse`, ['tuteur']],
    ['post', `/api/requests/${fake}/complete`, ['tuteur']],
    ['get', '/api/tutor/profile', ['tuteur']],
    ['get', '/api/tutor/slots', ['tuteur']],
    ['get', '/api/tutor/rates', ['tuteur']],
    ['post', `/api/classroom/${fake}/documents`, ['tuteur']],
  ];

  it.each(ROUTES)('%s %s : seuls %j y ont accès', async (verb, url, allowed) => {
    for (const who of ['anonyme', 'etudiant', 'tuteur', 'admin'] as Who[]) {
      const { status } = await call(verb, url, who);
      if (who === 'anonyme') expect({ who, status }).toEqual({ who, status: 401 });
      else if (!allowed.includes(who)) expect({ who, status }).toEqual({ who, status: 403 });
      else expect([401, 403]).not.toContain(status);
    }
  });

  it.each([['/api/health'], ['/api/subjects'], ['/api/tutors'], ['/api/stats'], ['/api/reviews/latest']])(
    'GET %s est public',
    async (url) => {
      await request(app.getHttpServer()).get(url).expect(200);
    },
  );

  it('un jeton falsifié est refusé partout', async () => {
    const forged = `${tokens.admin!.split('.').slice(0, 2).join('.')}.signature-inventee`;
    await request(app.getHttpServer()).get('/api/admin/overview').set('authorization', `Bearer ${forged}`).expect(401);
  });

  it('un étudiant ne voit pas la salle de cours d’un autre', async () => {
    const { status } = await call('get', `/api/classroom/${fake}`, 'etudiant');
    expect([403, 404]).toContain(status);
  });

  it.each([
    ['inscription sans corps', '/api/auth/register', {}],
    [
      'inscription en tant qu’admin',
      '/api/auth/register',
      {
        role: 'admin',
        firstName: 'Ma',
        lastName: 'Lin',
        email: 'x@y.tn',
        password: 'motdepasse1',
        school: 'SUP',
        year: '2',
      },
    ],
    ['connexion sans e-mail', '/api/auth/login', { password: 'demo1234' }],
    [
      'contact avec un champ inconnu',
      '/api/contact',
      { name: 'Ali', email: 'ali@9rayti.tn', topic: 'question', message: 'Bonjour, une question', admin: true },
    ],
  ])('refuse les données invalides : %s (400)', async (_l, url, body) => {
    await request(app.getHttpServer()).post(url).send(body).expect(400);
  });
});
