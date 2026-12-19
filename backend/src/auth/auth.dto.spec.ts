import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AvatarDto, ChangePasswordDto, LoginDto, RegisterDto, UpdateProfileDto } from './auth.dto';

const errors = (cls: new () => object, body: object) =>
  validateSync(plainToInstance(cls, body), { whitelist: true, forbidNonWhitelisted: true }).flatMap((e) => [
    e.property,
    ...(e.children ?? []).flatMap((c) => (c.children ?? []).map((g) => `${e.property}.${g.property}`)),
  ]);

const etudiant = {
  role: 'etudiant',
  firstName: 'Yasmine',
  lastName: 'Ben Ali',
  email: 'yasmine@9rayti.tn',
  password: 'demo1234',
  school: 'ESPRIT',
  year: '2e année',
};
const tuteur = {
  ...etudiant,
  role: 'tuteur',
  email: 'sarra@9rayti.tn',
  declaredAverage: 16.5,
  bio: 'Probabilités et statistique',
  subjects: [{ code: 'probabilites', pricePerHourDt: 20 }],
};

describe('Validation de l’inscription (RegisterDto)', () => {
  it.each([
    ['un étudiant complet', etudiant],
    ['un tuteur avec ses matières', tuteur],
    ['une langue choisie', { ...etudiant, lang: 'ar' }],
    [
      'un tuteur à 6 matières',
      { ...tuteur, subjects: Array.from({ length: 6 }, (_, i) => ({ code: `m${i}`, pricePerHourDt: 5 + i })) },
    ],
  ])('accepte %s', (_l, body) => {
    expect(errors(RegisterDto, body)).toEqual([]);
  });

  it.each([
    ['on ne peut pas s’inscrire admin', { ...etudiant, role: 'admin' }, 'role'],
    ['prénom d’une lettre', { ...etudiant, firstName: 'Y' }, 'firstName'],
    ['nom trop long', { ...etudiant, lastName: 'x'.repeat(41) }, 'lastName'],
    ['e-mail invalide', { ...etudiant, email: 'yasmine@' }, 'email'],
    ['mot de passe trop court', { ...etudiant, password: 'abc123' }, 'password'],
    ['mot de passe sans chiffre', { ...etudiant, password: 'motdepasse' }, 'password'],
    ['école trop courte', { ...etudiant, school: 'E' }, 'school'],
    ['année vide', { ...etudiant, year: '' }, 'year'],
    ['langue inconnue', { ...etudiant, lang: 'de' }, 'lang'],
    ['moyenne sous 10', { ...tuteur, declaredAverage: 9.5 }, 'declaredAverage'],
    ['moyenne au-dessus de 20', { ...tuteur, declaredAverage: 21 }, 'declaredAverage'],
    ['présentation trop longue', { ...tuteur, bio: 'x'.repeat(601) }, 'bio'],
    [
      'plus de 6 matières',
      { ...tuteur, subjects: Array.from({ length: 7 }, (_, i) => ({ code: `m${i}`, pricePerHourDt: 10 })) },
      'subjects',
    ],
    ['tarif sous 5 DT', { ...tuteur, subjects: [{ code: 'proba', pricePerHourDt: 4 }] }, 'subjects.pricePerHourDt'],
    [
      'tarif au-dessus de 100 DT',
      { ...tuteur, subjects: [{ code: 'proba', pricePerHourDt: 101 }] },
      'subjects.pricePerHourDt',
    ],
    ['champ inconnu (rôle forcé par un autre nom)', { ...etudiant, isAdmin: true }, 'isAdmin'],
  ])('refuse : %s', (_l, body, field) => {
    expect(errors(RegisterDto, body)).toContain(field);
  });
});

describe('Validation des autres formulaires de compte', () => {
  it.each([
    ['connexion valide', LoginDto, { email: 'admin@9rayti.tn', password: 'x' }, []],
    ['connexion avec e-mail invalide', LoginDto, { email: 'admin', password: 'x' }, ['email']],
    ['profil vide (rien à changer)', UpdateProfileDto, {}, []],
    ['profil avec école trop courte', UpdateProfileDto, { school: 'E' }, ['school']],
    ['nouveau mot de passe valide', ChangePasswordDto, { currentPassword: 'demo1234', newPassword: 'nouveau2026' }, []],
    [
      'nouveau mot de passe sans chiffre',
      ChangePasswordDto,
      { currentPassword: 'demo1234', newPassword: 'nouveaumotdepasse' },
      ['newPassword'],
    ],
    [
      'nouveau mot de passe de plus de 72 caractères (limite de bcrypt)',
      ChangePasswordDto,
      { currentPassword: 'demo1234', newPassword: `1${'a'.repeat(72)}` },
      ['newPassword'],
    ],
    ['photo PNG en data URL', AvatarDto, { dataUrl: `data:image/png;base64,${'A'.repeat(40)}` }, []],
    ['photo SVG refusée', AvatarDto, { dataUrl: `data:image/svg+xml;base64,${'A'.repeat(40)}` }, ['dataUrl']],
    ['photo trop lourde', AvatarDto, { dataUrl: `data:image/jpeg;base64,${'A'.repeat(420_001)}` }, ['dataUrl']],
  ] as [string, new () => object, object, string[]][])('%s', (_l, cls, body, expected) => {
    expect(errors(cls, body)).toEqual(expected);
  });
});
