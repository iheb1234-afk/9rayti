import { PRIOR_MEAN, PRIOR_WEIGHT, bayesianRating, relevanceScore } from './ranking';

describe('Moyenne bayésienne des avis', () => {
  it('sans avis, on part de la moyenne a priori', () => {
    expect(bayesianRating(0, 0)).toBe(PRIOR_MEAN);
  });

  it.each([
    ['un seul 5/5', 5, 1],
    ['deux 5/5', 10, 2],
    ['trente 5/5', 150, 30],
  ])('%s reste sous 5 et au-dessus de l’a priori', (_l, sum, count) => {
    const r = bayesianRating(sum, count);
    expect(r).toBeLessThan(5);
    expect(r).toBeGreaterThan(PRIOR_MEAN);
  });

  it('plus il y a d’avis, plus la note se rapproche de la vraie moyenne', () => {
    expect(bayesianRating(150, 30)).toBeGreaterThan(bayesianRating(10, 2));
  });

  it('un 5/5 sur 2 avis ne passe pas devant un 4,9 sur 12 avis', () => {
    expect(bayesianRating(10, 2)).toBeLessThan(bayesianRating(58.8, 12));
  });

  it('accepte un a priori et un poids personnalisés', () => {
    expect(bayesianRating(0, 0, 3, 10)).toBe(3);
    expect(bayesianRating(50, 10, 3, 10)).toBe(4);
    expect(PRIOR_WEIGHT).toBe(5);
  });
});

describe('Score de pertinence', () => {
  const base = { ratingSum: 46, ratingCount: 10, responseRate: 90, hoursTaught: 20 };

  it('un tuteur qui répond moins descend', () => {
    expect(relevanceScore({ ...base, responseRate: 40 })).toBeLessThan(relevanceScore(base));
  });

  it('un nouveau tuteur (aucune demande reçue) n’est pas pénalisé', () => {
    expect(relevanceScore({ ...base, responseRate: null })).toBe(relevanceScore({ ...base, responseRate: 100 }));
  });

  it('l’expérience compte, avec un effet plafonné', () => {
    expect(relevanceScore({ ...base, hoursTaught: 50 })).toBeGreaterThan(relevanceScore(base));
    expect(relevanceScore({ ...base, hoursTaught: 5_000 })).toBe(relevanceScore({ ...base, hoursTaught: 100_000 }));
  });

  it('reste dans des bornes connues', () => {
    expect(relevanceScore({ ratingSum: 0, ratingCount: 0, responseRate: 0, hoursTaught: 0 })).toBeCloseTo(PRIOR_MEAN);
    expect(
      relevanceScore({ ratingSum: 500, ratingCount: 100, responseRate: 100, hoursTaught: 1e6 }),
    ).toBeLessThanOrEqual(7);
  });
});
