import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ResolveDto, SubjectDto, ContactPatchDto } from '../admin/admin.dto';
import { ContactDto } from './contact.dto';

const fields = (cls: new () => object, body: object) => validateSync(plainToInstance(cls, body)).map((e) => e.property);
const contact = { name: 'Yasmine', email: 'yasmine@9rayti.tn', topic: 'question', message: 'Comment devenir tuteur ?' };

describe('Validation du formulaire de contact et des routes d’administration', () => {
  it.each([
    ['message de contact valide', ContactDto, contact, []],
    ['sujet inconnu', ContactDto, { ...contact, topic: 'pub' }, ['topic']],
    ['message trop court', ContactDto, { ...contact, message: 'Salut' }, ['message']],
    ['e-mail invalide', ContactDto, { ...contact, email: 'yasmine.tn' }, ['email']],
    ['décision « rembourser »', ResolveDto, { decision: 'rembourser', note: 'Cours non tenu' }, []],
    ['décision inconnue', ResolveDto, { decision: 'annuler' }, ['decision']],
    [
      'code de matière valide',
      SubjectDto,
      { code: 'analyse-2', nameFr: 'Analyse 2', nameAr: 'تحليل 2', nameEn: 'Analysis 2' },
      [],
    ],
    [
      'code de matière avec majuscules et espace',
      SubjectDto,
      { code: 'Analyse 2', nameFr: 'Analyse 2', nameAr: 'تحليل 2', nameEn: 'Analysis 2' },
      ['code'],
    ],
    ['statut de message valide', ContactPatchDto, { status: 'traite' }, []],
    ['statut de message inconnu', ContactPatchDto, { status: 'supprime' }, ['status']],
  ] as [string, new () => object, object, string[]][])('%s', (_l, cls, body, expected) => {
    expect(fields(cls, body)).toEqual(expected);
  });
});
