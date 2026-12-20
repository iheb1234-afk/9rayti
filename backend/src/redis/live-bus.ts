import { Inject, Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import type Redis from 'ioredis';
import { Observable, Subject } from 'rxjs';
import { REDIS } from './redis.module';

export interface LiveEvent {
  userId: string;
  type: 'notification' | 'message' | 'ping';
  data: unknown;
}

const CHANNEL = '9rayti:direct';

/**
 * Bus des événements en direct (notifications, messages) lus par les flux SSE. Sans Redis : un
 * simple Subject en mémoire. Avec Redis : chaque événement est publié sur un canal, et chaque
 * instance de l'API le reçoit et le pousse à ses propres flux SSE ; un étudiant reçoit donc sa
 * notification quelle que soit l'instance qui l'a créée.
 */
@Injectable()
export class LiveBus implements OnModuleInit, OnApplicationShutdown {
  private readonly log = new Logger('Direct');
  private readonly local = new Subject<LiveEvent>();
  private sub: Redis | null = null;
  readonly events$: Observable<LiveEvent> = this.local.asObservable();

  constructor(@Inject(REDIS) private readonly redis: Redis | null) {}

  async onModuleInit() {
    if (!this.redis) return;
    this.sub = this.redis.duplicate(); // une connexion abonnée ne sert qu'à recevoir
    this.sub.on('message', (_channel: string, raw: string) => {
      try {
        this.local.next(JSON.parse(raw) as LiveEvent);
      } catch {
        this.log.warn('Événement illisible ignoré');
      }
    });
    await this.sub.subscribe(CHANNEL);
  }

  publish(event: LiveEvent): void {
    if (!this.redis) return this.local.next(event);
    this.redis.publish(CHANNEL, JSON.stringify(event)).catch((e: Error) => {
      this.log.warn(`Publication impossible, envoi local seulement : ${e.message}`);
      this.local.next(event);
    });
  }

  async onApplicationShutdown() {
    if (this.sub && this.sub.status !== 'end') await this.sub.quit().catch(() => this.sub?.disconnect());
  }
}
