import { EventEmitter } from 'node:events';
import type Redis from 'ioredis';
import { firstValueFrom, take, toArray } from 'rxjs';
import { LiveBus, LiveEvent } from './live-bus';

/** Faux Redis : publish() remet le message à toutes les connexions abonnées au canal. */
class FakeRedis extends EventEmitter {
  static subscribers: FakeRedis[] = [];
  status = 'ready';
  channels = new Set<string>();
  published: [string, string][] = [];
  failPublish = false;
  duplicate() {
    return new FakeRedis();
  }
  subscribe(channel: string) {
    this.channels.add(channel);
    FakeRedis.subscribers.push(this);
    return Promise.resolve(1);
  }
  publish(channel: string, message: string) {
    if (this.failPublish) return Promise.reject(new Error('connexion perdue'));
    this.published.push([channel, message]);
    for (const s of FakeRedis.subscribers) if (s.channels.has(channel)) s.emit('message', channel, message);
    return Promise.resolve(1);
  }
  quit() {
    this.status = 'end';
    return Promise.resolve('OK');
  }
}

const event: LiveEvent = { userId: 'u1', type: 'notification', data: { id: 'n1' } };

describe('LiveBus', () => {
  afterEach(() => (FakeRedis.subscribers = []));

  it('sans Redis : l’événement passe par la mémoire', async () => {
    const bus = new LiveBus(null);
    await bus.onModuleInit();
    const got = firstValueFrom(bus.events$);
    bus.publish(event);
    await expect(got).resolves.toEqual(event);
  });

  it('avec Redis : publié sur le canal, reçu par chaque instance abonnée', async () => {
    const [a, b] = [new LiveBus(new FakeRedis() as unknown as Redis), new LiveBus(new FakeRedis() as unknown as Redis)];
    await a.onModuleInit();
    await b.onModuleInit();
    const onA = firstValueFrom(a.events$);
    const onB = firstValueFrom(b.events$);
    a.publish(event);
    await expect(onA).resolves.toEqual(event);
    await expect(onB).resolves.toEqual(event); // l'instance B reçoit ce que l'instance A a créé
  });

  it('chaque événement n’est livré qu’une fois par instance', async () => {
    const redis = new FakeRedis();
    const bus = new LiveBus(redis as unknown as Redis);
    await bus.onModuleInit();
    const got = firstValueFrom(bus.events$.pipe(take(2), toArray()));
    bus.publish(event);
    bus.publish({ ...event, type: 'message' });
    await expect(got).resolves.toEqual([event, { ...event, type: 'message' }]);
    expect(redis.published.map(([c]) => c)).toEqual(['9rayti:direct', '9rayti:direct']);
  });

  it('un message illisible sur le canal est ignoré', async () => {
    const redis = new FakeRedis();
    const bus = new LiveBus(redis as unknown as Redis);
    await bus.onModuleInit();
    const got = firstValueFrom(bus.events$);
    FakeRedis.subscribers[0].emit('message', '9rayti:direct', 'pas du JSON');
    bus.publish(event);
    await expect(got).resolves.toEqual(event);
  });

  it('publication impossible : l’événement est quand même envoyé aux flux de cette instance', async () => {
    const redis = new FakeRedis();
    redis.failPublish = true;
    const bus = new LiveBus(redis as unknown as Redis);
    await bus.onModuleInit();
    const got = firstValueFrom(bus.events$);
    bus.publish(event);
    await expect(got).resolves.toEqual(event);
  });

  it('ferme sa connexion d’abonnement à l’arrêt', async () => {
    const bus = new LiveBus(new FakeRedis() as unknown as Redis);
    await bus.onModuleInit();
    await bus.onApplicationShutdown();
    expect(FakeRedis.subscribers[0].status).toBe('end');
  });
});
