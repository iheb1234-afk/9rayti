import {
  CLASSROOM_STATES,
  REFUND_STATES,
  RequestAction,
  RequestState,
  TransitionError,
  canApply,
  isExpired,
  isPayoutDue,
  nextState,
  publicRating,
  responseRate,
} from './request-state';

const STATES: RequestState[] = [
  'en_attente',
  'acceptee',
  'faite',
  'versee',
  'signalee',
  'remboursee',
  'refusee',
  'expiree',
  'annulee',
  'annulee_tuteur',
];

/** Le cycle de vie complet d'une demande, vérifié transition par transition. */
const ALLOWED: [RequestAction, RequestState, RequestState][] = [
  ['accepter', 'en_attente', 'acceptee'],
  ['refuser', 'en_attente', 'refusee'],
  ['expirer', 'en_attente', 'expiree'],
  ['annuler', 'en_attente', 'annulee'],
  ['annuler_tuteur', 'acceptee', 'annulee_tuteur'],
  ['terminer', 'acceptee', 'faite'],
  ['signaler', 'faite', 'signalee'],
  ['verser', 'faite', 'versee'],
  ['verser', 'signalee', 'versee'],
  ['rembourser', 'signalee', 'remboursee'],
];

describe('Cycle de vie d’une demande : transitions autorisées', () => {
  it.each(ALLOWED)('« %s » depuis « %s » mène à « %s »', (action, from, to) => {
    expect(canApply(action, from)).toBe(true);
    expect(nextState(action, from)).toBe(to);
  });
});

describe('Cycle de vie d’une demande : transitions interdites', () => {
  const actions = [...new Set(ALLOWED.map(([a]) => a))];
  it.each(actions)('« %s » est refusée depuis tous les autres états', (action) => {
    const ok = ALLOWED.filter(([a]) => a === action).map(([, from]) => from);
    for (const from of STATES.filter((s) => !ok.includes(s))) {
      expect(canApply(action, from)).toBe(false);
      expect(() => nextState(action, from)).toThrow(TransitionError);
    }
  });

  it('explique l’erreur avec l’action et l’état', () => {
    expect(() => nextState('accepter', 'versee')).toThrow("Action « accepter » impossible depuis l'état « versee »");
  });

  it('une fois l’étudiant remboursé, plus rien ne bouge', () => {
    for (const action of actions) expect(canApply(action, 'remboursee')).toBe(false);
  });

  it('une fois le tuteur payé, plus rien ne bouge', () => {
    for (const action of actions) expect(canApply(action, 'versee')).toBe(false);
  });
});

describe('Argent et salle de cours selon l’état', () => {
  it.each([
    ['en_attente', false, false],
    ['acceptee', false, true],
    ['faite', false, true],
    ['versee', false, true],
    ['signalee', false, true],
    ['remboursee', true, true],
    ['refusee', true, false],
    ['expiree', true, false],
    ['annulee', true, false],
    ['annulee_tuteur', true, false],
  ] as [RequestState, boolean, boolean][])(
    '« %s » : remboursé en crédits = %s, salle ouverte = %s',
    (state, refund, classroom) => {
      expect(REFUND_STATES.has(state)).toBe(refund);
      expect(CLASSROOM_STATES.has(state)).toBe(classroom);
    },
  );
});

describe('Délais : 12 h pour répondre, 24 h avant le versement', () => {
  const t = new Date('2026-12-19T12:00:00Z');
  const ms = (d: number) => new Date(t.getTime() + d);
  it.each([
    ['avant l’échéance', 'en_attente', -1, false],
    ['pile à l’échéance', 'en_attente', 0, true],
    ['après l’échéance', 'en_attente', 1, true],
    ['déjà acceptée', 'acceptee', 1, false],
    ['déjà refusée', 'refusee', 1, false],
  ] as [string, RequestState, number, boolean][])('expiration %s (%s)', (_l, state, delta, expected) => {
    expect(isExpired(state, t, ms(delta))).toBe(expected);
  });

  it.each([
    ['avant 24 h', 'faite', -1, false],
    ['pile à 24 h', 'faite', 0, true],
    ['après 24 h', 'faite', 60_000, true],
    ['signalée : l’admin décide', 'signalee', 60_000, false],
    ['déjà versée', 'versee', 60_000, false],
  ] as [string, RequestState, number, boolean][])('versement %s (%s)', (_l, state, delta, expected) => {
    expect(isPayoutDue(state, t, ms(delta))).toBe(expected);
  });

  it('sans date de versement, rien n’est dû', () => {
    expect(isPayoutDue('faite', null, t)).toBe(false);
  });
});

describe('Taux de réponse et note publique', () => {
  it.each([
    [0, 0, null],
    [1, 1, 100],
    [3, 2, 67],
    [10, 9, 90],
    [7, 0, 0],
  ])('%i demandes reçues, %i traitées → %s %', (received, answered, expected) => {
    expect(responseRate(received, answered)).toBe(expected);
  });

  it.each([
    [0, 0, null],
    [20, 4, null],
    [25, 5, 5],
    [22, 5, 4.4],
    [47, 12, 3.9],
    [59, 12, 4.9],
  ])('somme %i sur %i avis → %s', (sum, count, expected) => {
    expect(publicRating(sum, count)).toBe(expected);
  });
});
