/**
 * Client WebSocket temps réel : reconnexion avec backoff exponentiel + jitter, battement de cœur,
 * ré-abonnement automatique, détection de connexion « zombie ». Le téléphone n'interroge jamais
 * les fournisseurs : il reçoit les mises à jour poussées par notre backend.
 */
import type { LiveTopic, ServerMessage } from '@pf/domain';

export type ConnectionState = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed';

export interface LiveClientOptions {
  url: string;
  onMessage: (m: ServerMessage) => void;
  onState: (s: ConnectionState) => void;
  WebSocketImpl?: typeof WebSocket;
  random?: () => number;
}

export class LiveClient {
  private ws: WebSocket | null = null;
  private readonly topics = new Map<LiveTopic, number>();
  private attempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private lastSeen = 0;
  private wanted = false;
  state: ConnectionState = 'idle';

  constructor(private readonly opts: LiveClientOptions) {}

  private setState(s: ConnectionState): void {
    this.state = s;
    this.opts.onState(s);
  }

  start(): void {
    if (this.wanted) return;
    this.wanted = true;
    this.connect();
  }

  stop(): void {
    this.wanted = false;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.retryTimer = null;
    this.pingTimer = null;
    this.ws?.close();
    this.ws = null;
    this.setState('closed');
  }

  /** Abonnement à compteur de références (plusieurs écrans peuvent suivre le même sujet). */
  subscribe(topic: LiveTopic): () => void {
    const n = this.topics.get(topic) ?? 0;
    this.topics.set(topic, n + 1);
    if (n === 0) this.send({ type: 'subscribe', topics: [topic] });
    return () => {
      const c = (this.topics.get(topic) ?? 1) - 1;
      if (c <= 0) {
        this.topics.delete(topic);
        this.send({ type: 'unsubscribe', topics: [topic] });
      } else this.topics.set(topic, c);
    };
  }

  private send(m: object): void {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m));
  }

  private connect(): void {
    if (!this.wanted) return;
    this.setState(this.attempt === 0 ? 'connecting' : 'reconnecting');
    const Impl = this.opts.WebSocketImpl ?? WebSocket;
    let ws: WebSocket;
    try {
      ws = new Impl(this.opts.url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      this.attempt = 0;
      this.lastSeen = Date.now();
      this.setState('open');
      if (this.topics.size) this.send({ type: 'subscribe', topics: [...this.topics.keys()] });
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        // Aucune nouvelle depuis 60 s : connexion considérée morte.
        if (Date.now() - this.lastSeen > 60_000) {
          ws.close();
          return;
        }
        this.send({ type: 'ping', at: Date.now() });
      }, 20_000);
    };
    ws.onmessage = (ev) => {
      this.lastSeen = Date.now();
      try {
        this.opts.onMessage(JSON.parse(String(ev.data)) as ServerMessage);
      } catch {
        // message illisible ignoré
      }
    };
    ws.onclose = () => {
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = null;
      if (this.ws === ws) this.ws = null;
      if (this.wanted) this.scheduleReconnect();
    };
    ws.onerror = () => ws.close();
  }

  /** Délai de reconnexion : 0,5 s, 1 s, 2 s… plafonné à 30 s, avec jitter. */
  static delay(attempt: number, random: () => number = Math.random): number {
    const max = Math.min(30_000, 500 * 2 ** attempt);
    return Math.round(max / 2 + (random() * max) / 2);
  }

  private scheduleReconnect(): void {
    if (!this.wanted) return;
    this.setState('reconnecting');
    const d = LiveClient.delay(this.attempt++, this.opts.random);
    this.retryTimer = setTimeout(() => this.connect(), d);
  }
}
