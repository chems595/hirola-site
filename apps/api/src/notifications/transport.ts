/**
 * Transports push. `ExpoPushTransport` utilise le service Expo Push (relais vers APNs et FCM) ;
 * aucune clé APNs/FCM n'est stockée dans notre backend. `LogTransport` sert au développement.
 */
import type { PushMessage } from './messages';

export interface PushTicket {
  token: string;
  ok: boolean;
  ticketId?: string;
  error?: string;
  /** Jeton invalide (appli désinstallée) : à supprimer. */
  tokenInvalid?: boolean;
}

export interface PushTransport {
  send(batch: readonly { token: string; message: PushMessage }[]): Promise<PushTicket[]>;
}

export class LogTransport implements PushTransport {
  readonly sent: { token: string; message: PushMessage }[] = [];
  constructor(private readonly log?: (o: object, m: string) => void) {}
  async send(batch: readonly { token: string; message: PushMessage }[]): Promise<PushTicket[]> {
    this.sent.push(...batch);
    for (const b of batch)
      this.log?.(
        { token: `${b.token.slice(0, 12)}…`, title: b.message.title },
        'push (log transport)',
      );
    return batch.map((b) => ({ token: b.token, ok: true, ticketId: `log-${this.sent.length}` }));
  }
}

const EXPO_ENDPOINT = 'https://exp.host/--/api/v2/push/send';
const EXPO_BATCH = 100;

interface ExpoTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

export class ExpoPushTransport implements PushTransport {
  constructor(
    private readonly accessToken: string | undefined,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async send(batch: readonly { token: string; message: PushMessage }[]): Promise<PushTicket[]> {
    const out: PushTicket[] = [];
    for (let i = 0; i < batch.length; i += EXPO_BATCH) {
      const chunk = batch.slice(i, i + EXPO_BATCH);
      const body = chunk.map(({ token, message }) => ({
        to: token,
        title: message.title,
        body: message.body,
        data: message.data,
        sound: 'default',
        priority: 'high',
        threadId: message.threadId,
        channelId: 'match-events',
      }));
      try {
        const res = await this.fetchImpl(EXPO_ENDPOINT, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            accept: 'application/json',
            ...(this.accessToken ? { authorization: `Bearer ${this.accessToken}` } : {}),
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { data: ExpoTicket[] };
        json.data.forEach((t, idx) => {
          const token = chunk[idx]?.token;
          if (!token) return;
          out.push(
            t.status === 'ok'
              ? { token, ok: true, ...(t.id ? { ticketId: t.id } : {}) }
              : {
                  token,
                  ok: false,
                  error: t.details?.error ?? t.message ?? 'unknown',
                  tokenInvalid: t.details?.error === 'DeviceNotRegistered',
                },
          );
        });
      } catch (err) {
        for (const c of chunk)
          out.push({
            token: c.token,
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          });
      }
    }
    return out;
  }
}
