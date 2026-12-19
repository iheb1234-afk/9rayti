import { AppNotification } from '../api/models';
import { NOTIFICATION_ICON, notificationParams } from './notification-text';

describe('Texte des notifications', () => {
  const n = {
    id: 'n1',
    type: 'demande_acceptee',
    params: {
      subjectFr: 'Probabilités',
      subjectAr: 'احتمالات',
      subjectEn: 'Probability',
      amount: 20_000,
      tutor: 'Sarra',
    },
    link: '/mon-espace',
    readAt: null,
    createdAt: '2026-12-19T12:00:00Z',
  } as unknown as AppNotification;
  const money = (m: number) => `${m / 1000} DT`;

  for (const [lang, subject] of [
    ['fr', 'Probabilités'],
    ['ar', 'احتمالات'],
    ['en', 'Probability'],
  ] as const) {
    it(`met la matière dans la langue active (${lang})`, () => {
      expect(notificationParams(n, lang, money)['subject']).toBe(subject);
    });
  }

  it('formate le montant avec la fonction de la langue', () => {
    expect(notificationParams(n, 'fr', money)['amount']).toBe('20 DT');
  });

  it('garde les autres paramètres', () => {
    expect(notificationParams(n, 'fr', money)['tutor']).toBe('Sarra');
  });

  it('sans montant ni matière, renvoie des chaînes vides', () => {
    const vide = { ...n, params: {} } as unknown as AppNotification;
    expect(notificationParams(vide, 'fr', money)).toEqual({ subject: '', amount: '' });
  });

  it('chaque type de notification a une icône', () => {
    expect(Object.keys(NOTIFICATION_ICON).length).toBe(15);
    expect(Object.values(NOTIFICATION_ICON).every((i) => i.length > 0)).toBeTrue();
  });
});
