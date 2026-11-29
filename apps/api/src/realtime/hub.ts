/**
 * Hub WebSocket : abonnements par sujet (`match:<id>`, `live`), battements de cœur,
 * protection contre les clients lents (backpressure) et limites anti-abus.
 */
import type { ClientMessage, DataEnvironment, ServerMessage } from '@pf/domain';
import type { WebSocket } from 'ws';
import { z } from 'zod';
import type { Bus, BusMessage } from './bus';

const MAX_TOPICS = 400;
const MAX_BUFFERED = 1_000_000;
/** Anti-abus : messages client autorisés par fenêtre de 10 s. */
const MAX_MESSAGES_PER_WINDOW = 60;
const TOPIC_RE = /^(live|match:[A-Za-z0-9_\-:.]{1,120})$/;

const clientMessage = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('subscribe'),
    topics: z.array(z.string().regex(TOPIC_RE)).max(MAX_TOPICS),
  }),
  z.object({
    type: z.literal('unsubscribe'),
    topics: z.array(z.string().regex(TOPIC_RE)).max(MAX_TOPICS),
  }),
  z.object({ type: z.literal('ping'), at: z.number() }),
]);

interface Client {
  socket: WebSocket;
  topics: Set<string>;
  alive: boolean;
  windowStart: number;
  messages: number;
}

export class LiveHub {
  private readonly clients = new Set<Client>();
  private readonly byTopic = new Map<string, Set<Client>>();
  private heartbeat: NodeJS.Timeout | undefined;
  private unsubscribe: (() => Promise<void>) | undefined;
  readonly heartbeatMs = 25_000;
  stats = { delivered: 0, droppedSlow: 0, droppedAbuse: 0 };

  constructor(
    private readonly bus: Bus,
    private readonly environment: DataEnvironment,
  ) {}

  async start(): Promise<void> {
    this.unsubscribe = await this.bus.subscribe((m) => this.fanOut(m));
    this.heartbeat = setInterval(() => {
      for (const c of this.clients) {
        if (!c.alive) {
          c.socket.terminate();
          continue;
        }
        c.alive = false;
        c.socket.ping();
      }
    }, this.heartbeatMs);
    this.heartbeat.unref();
  }

  async stop(): Promise<void> {
    if (this.heartbeat) clearInterval(this.heartbeat);
    await this.unsubscribe?.();
    for (const c of this.clients) c.socket.close(1001, 'server shutdown');
  }

  get connectionCount(): number {
    return this.clients.size;
  }

  private send(c: Client, msg: ServerMessage): void {
    if (c.socket.readyState !== c.socket.OPEN) return;
    if (c.socket.bufferedAmount > MAX_BUFFERED) {
      // Client trop lent : on coupe proprement, il se reconnectera et rechargera l'état.
      this.stats.droppedSlow++;
      c.socket.close(1013, 'too slow');
      return;
    }
    c.socket.send(JSON.stringify(msg));
    this.stats.delivered++;
  }

  private fanOut(m: BusMessage): void {
    const targets = new Set<Client>();
    for (const t of m.topics) for (const c of this.byTopic.get(t) ?? []) targets.add(c);
    for (const c of targets) this.send(c, m.message);
  }

  handle(socket: WebSocket): void {
    const client: Client = {
      socket,
      topics: new Set(),
      alive: true,
      windowStart: Date.now(),
      messages: 0,
    };
    this.clients.add(client);
    socket.on('pong', () => {
      client.alive = true;
    });
    socket.on('message', (raw) => {
      const nowMs = Date.now();
      if (nowMs - client.windowStart > 10_000) {
        client.windowStart = nowMs;
        client.messages = 0;
      }
      if (++client.messages > MAX_MESSAGES_PER_WINDOW) {
        this.stats.droppedAbuse++;
        socket.close(1008, 'rate limited');
        return;
      }
      let parsed: ClientMessage;
      try {
        const res = clientMessage.safeParse(JSON.parse(String(raw)));
        if (!res.success) throw new Error('invalid');
        parsed = res.data as ClientMessage;
      } catch {
        this.send(client, { type: 'error', message: 'invalid message' });
        return;
      }
      client.alive = true;
      if (parsed.type === 'ping') {
        this.send(client, { type: 'pong', at: parsed.at });
      } else if (parsed.type === 'subscribe') {
        for (const t of parsed.topics) {
          if (client.topics.size >= MAX_TOPICS) break;
          client.topics.add(t);
          let set = this.byTopic.get(t);
          if (!set) this.byTopic.set(t, (set = new Set()));
          set.add(client);
        }
      } else {
        for (const t of parsed.topics) this.removeTopic(client, t);
      }
    });
    socket.on('close', () => {
      for (const t of client.topics) this.removeTopic(client, t);
      this.clients.delete(client);
    });
    this.send(client, {
      type: 'hello',
      environment: this.environment,
      serverTime: new Date().toISOString(),
      heartbeatMs: this.heartbeatMs,
    });
  }

  private removeTopic(c: Client, t: string): void {
    c.topics.delete(t);
    const set = this.byTopic.get(t);
    set?.delete(c);
    if (set && set.size === 0) this.byTopic.delete(t);
  }
}
