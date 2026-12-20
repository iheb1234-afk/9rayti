import { Global, Inject, Logger, Module, OnApplicationShutdown } from '@nestjs/common';
import Redis from 'ioredis';

/** Client Redis partagé, ou null quand REDIS_URL n'est pas défini (une seule instance : tout reste en mémoire). */
export const REDIS = Symbol('REDIS');

export function createRedis(url = process.env.REDIS_URL): Redis | null {
  if (!url) return null;
  const log = new Logger('Redis');
  const client = new Redis(url, { lazyConnect: false, maxRetriesPerRequest: 2 });
  client.on('error', (e: Error) => log.warn(`Redis : ${e.message}`));
  return client;
}

/**
 * Redis est facultatif. Avec REDIS_URL, plusieurs instances de l'API partagent la limite de
 * requêtes (redis-throttler.storage.ts) et les notifications en direct (live-bus.ts) : un étudiant
 * connecté à l'instance A reçoit l'événement créé par l'instance B. Sans REDIS_URL, rien ne change.
 */
@Global()
@Module({
  providers: [{ provide: REDIS, useFactory: () => createRedis() }],
  exports: [REDIS],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS) private readonly redis: Redis | null) {}

  async onApplicationShutdown() {
    if (this.redis && this.redis.status !== 'end') await this.redis.quit().catch(() => this.redis?.disconnect());
  }
}
