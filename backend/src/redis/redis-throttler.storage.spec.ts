import Redis from 'ioredis';
import { RedisThrottlerStorage } from './redis-throttler.storage';

/** Sur un vrai Redis (REDIS_URL, fourni en CI) ; ignoré sinon. */
const url = process.env.REDIS_URL;
(url ? describe : describe.skip)('RedisThrottlerStorage (vrai Redis)', () => {
  let redis: Redis;
  let storage: RedisThrottlerStorage;
  const prefix = `9rayti:test:${process.pid}:${Date.now()}`;

  beforeAll(() => {
    redis = new Redis(url!);
    storage = new RedisThrottlerStorage(redis, prefix);
  });

  afterAll(async () => {
    const keys = await redis.keys(`${prefix}:*`);
    if (keys.length) await redis.del(...keys);
    await redis.quit();
  });

  it('compte les essais et donne le temps restant de la fenêtre', async () => {
    const first = await storage.increment('ip-a', 60_000, 3, 60_000, 'default');
    const second = await storage.increment('ip-a', 60_000, 3, 60_000, 'default');
    expect(first).toEqual({ totalHits: 1, timeToExpire: 60, isBlocked: false, timeToBlockExpire: 0 });
    expect(second.totalHits).toBe(2);
    expect(second.timeToExpire).toBeGreaterThan(58);
  });

  it('bloque au-delà de la limite, pour la durée de blocage', async () => {
    for (let i = 0; i < 3; i++)
      expect((await storage.increment('ip-b', 60_000, 3, 30_000, 'default')).isBlocked).toBe(false);
    const fourth = await storage.increment('ip-b', 60_000, 3, 30_000, 'default');
    expect(fourth).toEqual(expect.objectContaining({ totalHits: 4, isBlocked: true, timeToBlockExpire: 30 }));
    const fifth = await storage.increment('ip-b', 60_000, 3, 30_000, 'default');
    expect(fifth.isBlocked).toBe(true);
    expect(fifth.totalHits).toBe(4); // bloqué : on ne compte plus
  });

  it('deux instances (deux connexions) partagent le même compteur', async () => {
    const other = new RedisThrottlerStorage(new Redis(url!), prefix);
    await storage.increment('ip-c', 60_000, 2, 60_000, 'default');
    await other.increment('ip-c', 60_000, 2, 60_000, 'default');
    expect((await storage.increment('ip-c', 60_000, 2, 60_000, 'default')).isBlocked).toBe(true);
    await (other as unknown as { redis: Redis }).redis.quit();
  });

  it('la fenêtre expire, puis le compte repart de zéro', async () => {
    await storage.increment('ip-d', 300, 1, 300, 'default');
    expect((await storage.increment('ip-d', 300, 1, 300, 'default')).isBlocked).toBe(true);
    await new Promise((r) => setTimeout(r, 450));
    expect(await storage.increment('ip-d', 300, 1, 300, 'default')).toEqual(
      expect.objectContaining({ totalHits: 1, isBlocked: false }),
    );
  });

  it('des limites différentes (noms) ne se mélangent pas', async () => {
    await storage.increment('ip-e', 60_000, 1, 60_000, 'connexion');
    expect((await storage.increment('ip-e', 60_000, 1, 60_000, 'conseiller')).totalHits).toBe(1);
  });
});
