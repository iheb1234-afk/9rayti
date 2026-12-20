import { Controller, Get, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import type Redis from 'ioredis';
import { DataSource } from 'typeorm';
import { REDIS } from './redis/redis.module';

@ApiTags('Santé')
@Controller('health')
export class AppController {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    @Inject(REDIS) private readonly redis: Redis | null,
  ) {}

  /** État de l'API, de PostgreSQL et de Redis (« absent » : une seule instance, tout en mémoire). */
  @Get()
  async health() {
    await this.db.query('SELECT 1');
    const redis = this.redis
      ? await this.redis.ping().then(
          () => 'ok',
          () => 'injoignable',
        )
      : 'absent';
    return { status: 'ok', database: 'postgres', redis, time: new Date().toISOString() };
  }
}
