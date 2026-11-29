/**
 * Bus de diffusion entre processus (worker de synchro → instances API → WebSocket).
 * Mémoire en dev ; Redis Pub/Sub en production (plusieurs instances API derrière un LB).
 */
import type { ServerMessage } from '@pf/domain';
import type { Redis } from 'ioredis';

export interface BusMessage {
  topics: string[];
  message: ServerMessage;
}

export interface Bus {
  publish(msg: BusMessage): Promise<void>;
  subscribe(handler: (msg: BusMessage) => void): Promise<() => Promise<void>>;
}

export class MemoryBus implements Bus {
  private readonly handlers = new Set<(msg: BusMessage) => void>();

  async publish(msg: BusMessage) {
    for (const h of this.handlers) h(msg);
  }

  async subscribe(handler: (msg: BusMessage) => void) {
    this.handlers.add(handler);
    return async () => {
      this.handlers.delete(handler);
    };
  }
}

const CHANNEL = 'pf:live';

export class RedisBus implements Bus {
  constructor(
    private readonly pub: Redis,
    private readonly sub: Redis,
  ) {}

  async publish(msg: BusMessage) {
    await this.pub.publish(CHANNEL, JSON.stringify(msg));
  }

  async subscribe(handler: (msg: BusMessage) => void) {
    const listener = (channel: string, payload: string): void => {
      if (channel !== CHANNEL) return;
      try {
        handler(JSON.parse(payload) as BusMessage);
      } catch {
        // Message illisible : ignoré (journalisé par l'appelant via métriques).
      }
    };
    this.sub.on('message', listener);
    await this.sub.subscribe(CHANNEL);
    return async () => {
      this.sub.off('message', listener);
      await this.sub.unsubscribe(CHANNEL);
    };
  }
}
