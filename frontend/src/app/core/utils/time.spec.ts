import { remaining } from './time';

describe('Temps restant avant une échéance', () => {
  const now = Date.parse('2026-12-19T12:00:00Z');
  const cases: [string, string, { h: number; m: number } | null][] = [
    ['dans 12 h pile', '2026-12-20T00:00:00Z', { h: 12, m: 0 }],
    ['dans 2 h 57', '2026-12-19T14:57:30Z', { h: 2, m: 57 }],
    ['dans moins d’une minute', '2026-12-19T12:00:30Z', { h: 0, m: 0 }],
    ['échéance atteinte', '2026-12-19T12:00:00Z', null],
    ['échéance passée', '2026-12-19T11:00:00Z', null],
  ];
  for (const [label, iso, expected] of cases) {
    it(label, () => expect(remaining(iso, now)).toEqual(expected));
  }
});
