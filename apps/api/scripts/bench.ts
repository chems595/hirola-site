/**
 * Banc de mesure reproductible (local) : latence HTTP sous charge et diffusion WebSocket.
 * Usage : pnpm --filter @pf/api exec tsx scripts/bench.ts [baseUrl]
 * Prérequis : API démarrée (ex. DEMO_STRESS_MATCHES=400 pour une journée chargée).
 */
import WebSocket from 'ws';

const base = process.argv[2] ?? 'http://localhost:4000';

function pct(sorted: number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? NaN;
}

async function http(path: string, total: number, concurrency: number) {
  const lat: number[] = [];
  let bytes = 0;
  let errors = 0;
  let next = 0;
  const t0 = performance.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (next < total) {
        next++;
        const s = performance.now();
        try {
          const r = await fetch(`${base}${path}`);
          const b = await r.arrayBuffer();
          bytes = b.byteLength;
          if (!r.ok) errors++;
        } catch {
          errors++;
        }
        lat.push(performance.now() - s);
      }
    }),
  );
  const dur = (performance.now() - t0) / 1000;
  lat.sort((a, b) => a - b);
  return {
    path,
    requests: total,
    concurrency,
    rps: Math.round(total / dur),
    p50: +pct(lat, 50).toFixed(1),
    p95: +pct(lat, 95).toFixed(1),
    p99: +pct(lat, 99).toFixed(1),
    payloadKB: +(bytes / 1024).toFixed(1),
    errors,
  };
}

async function wsFanout(clients: number) {
  const url = `${base.replace(/^http/, 'ws')}/v1/live`;
  const sockets: WebSocket[] = [];
  await Promise.all(
    Array.from(
      { length: clients },
      () =>
        new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(url);
          ws.once('open', () => {
            ws.send(JSON.stringify({ type: 'subscribe', topics: ['live'] }));
            resolve();
          });
          ws.once('error', reject);
          sockets.push(ws);
        }),
    ),
  );
  // Mesure : temps jusqu'à ce que chaque client ait reçu au moins un message « match » poussé par la synchro.
  const t0 = performance.now();
  const times = await Promise.all(
    sockets.map(
      (ws) =>
        new Promise<number>((resolve) => {
          const onMsg = (raw: WebSocket.RawData) => {
            const m = JSON.parse(String(raw)) as { type: string };
            if (m.type === 'match') {
              ws.off('message', onMsg);
              resolve(performance.now() - t0);
            }
          };
          ws.on('message', onMsg);
          setTimeout(() => resolve(Number.NaN), 30_000);
        }),
    ),
  );
  sockets.forEach((s) => s.close());
  const ok = times.filter((x) => !Number.isNaN(x)).sort((a, b) => a - b);
  return {
    clients,
    received: ok.length,
    spreadMs: ok.length ? +(ok[ok.length - 1]! - ok[0]!).toFixed(1) : null,
  };
}

const today = new Date().toISOString().slice(0, 10);
const results = [
  await http(`/v1/matches?date=${today}&tz=Europe/Paris`, 3000, 50),
  await http('/v1/matches/live', 3000, 50),
  await http('/v1/competitions', 2000, 50),
  await wsFanout(1000),
];
console.log(JSON.stringify(results, null, 2));
