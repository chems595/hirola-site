import { LiveClient } from '../realtime/LiveClient';

class FakeWS {
  static instances: FakeWS[] = [];
  readyState = 0;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public url: string) {
    FakeWS.instances.push(this);
  }
  send(s: string) {
    this.sent.push(s);
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
}

describe('LiveClient', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    FakeWS.instances = [];
  });
  afterEach(() => jest.useRealTimers());

  it('backoff exponentiel plafonné à 30 s avec jitter', () => {
    expect(LiveClient.delay(0, () => 0)).toBe(250);
    expect(LiveClient.delay(0, () => 1)).toBe(500);
    expect(LiveClient.delay(3, () => 1)).toBe(4000);
    expect(LiveClient.delay(20, () => 1)).toBe(30_000);
  });

  it('ré-abonne les sujets après reconnexion et transmet les messages', () => {
    const messages: unknown[] = [];
    const states: string[] = [];
    const c = new LiveClient({
      url: 'ws://x',
      onMessage: (m) => messages.push(m),
      onState: (s) => states.push(s),
      WebSocketImpl: FakeWS as unknown as typeof WebSocket,
      random: () => 0,
    });
    c.start();
    const unsub = c.subscribe('match:1');
    FakeWS.instances[0]!.open();
    expect(FakeWS.instances[0]!.sent.map((s) => JSON.parse(s))).toContainEqual({
      type: 'subscribe',
      topics: ['match:1'],
    });
    FakeWS.instances[0]!.onmessage?.({ data: JSON.stringify({ type: 'pong', at: 1 }) });
    expect(messages).toEqual([{ type: 'pong', at: 1 }]);

    // Coupure ⇒ reconnexion programmée ⇒ ré-abonnement
    FakeWS.instances[0]!.close();
    expect(states).toContain('reconnecting');
    jest.advanceTimersByTime(300);
    expect(FakeWS.instances).toHaveLength(2);
    FakeWS.instances[1]!.open();
    expect(FakeWS.instances[1]!.sent.map((s) => JSON.parse(s))).toContainEqual({
      type: 'subscribe',
      topics: ['match:1'],
    });

    unsub();
    expect(FakeWS.instances[1]!.sent.map((s) => JSON.parse(s))).toContainEqual({
      type: 'unsubscribe',
      topics: ['match:1'],
    });
    c.stop();
    expect(states.at(-1)).toBe('closed');
  });

  it('compteur de références : deux écrans sur le même sujet', () => {
    const c = new LiveClient({
      url: 'ws://x',
      onMessage: () => undefined,
      onState: () => undefined,
      WebSocketImpl: FakeWS as unknown as typeof WebSocket,
    });
    c.start();
    FakeWS.instances[0]!.open();
    const a = c.subscribe('live');
    const b = c.subscribe('live');
    a();
    expect(FakeWS.instances[0]!.sent.filter((s) => s.includes('unsubscribe'))).toHaveLength(0);
    b();
    expect(FakeWS.instances[0]!.sent.filter((s) => s.includes('unsubscribe'))).toHaveLength(1);
    c.stop();
  });

  it('message illisible ignoré sans planter', () => {
    const c = new LiveClient({
      url: 'ws://x',
      onMessage: () => {
        throw new Error('ne doit pas être appelé');
      },
      onState: () => undefined,
      WebSocketImpl: FakeWS as unknown as typeof WebSocket,
    });
    c.start();
    FakeWS.instances[0]!.open();
    expect(() => FakeWS.instances[0]!.onmessage?.({ data: '{oops' })).not.toThrow();
    c.stop();
  });
});
