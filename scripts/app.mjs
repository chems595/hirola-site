#!/usr/bin/env node
/**
 * Lance l'application pour un usage personnel, en une seule commande : `pnpm app`.
 *
 * 1. Au premier lancement, propose d'enregistrer la clé API-Football dans `.env`
 *    (fichier local, ignoré par git, jamais envoyé dans l'application mobile).
 * 2. Démarre le serveur (API) sur cet ordinateur, journal dans `api.log`.
 * 3. Démarre Expo et affiche le QR code à scanner avec Expo Go.
 *    L'application trouve seule le serveur (même adresse que l'ordinateur), aucune IP à saisir.
 */
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = join(root, '.env');
const logPath = join(root, 'api.log');
const isWindows = process.platform === 'win32';

const major = Number(process.versions.node.split('.')[0]);
if (major < 22) {
  console.error(
    `\n✖ Node.js ${process.versions.node} est trop ancien : installez la version 22 ou plus (https://nodejs.org).\n`,
  );
  process.exit(1);
}

function parseEnv(text) {
  const out = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i < 1) continue;
    out[line.slice(0, i).trim()] = line
      .slice(i + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
  }
  return out;
}

async function firstRunSetup() {
  console.log('\n⚽  Premier lancement\n');
  console.log('Pour de VRAIS matchs et joueurs, collez votre clé API-Football');
  console.log('(compte gratuit : https://dashboard.api-football.com/register).');
  console.log('Laissez vide et appuyez sur Entrée pour utiliser les données de démonstration.\n');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const key = (await rl.question('Clé API-Football : ')).trim();
  rl.close();
  const lines = [
    '# Fichier local créé par `pnpm app` — ne le partagez pas, il contient votre clé.',
    '# Pour changer de clé ou revenir à la démonstration : supprimez ce fichier et relancez `pnpm app`.',
    'LOG_LEVEL=warn',
  ];
  if (key) {
    lines.push(
      'DATA_PROVIDER=api-football',
      `API_FOOTBALL_KEY=${key}`,
      '# Offre gratuite : 100 requêtes par jour, synchronisation économe.',
      'SYNC_PROFILE=free',
      'API_FOOTBALL_DAILY_QUOTA=100',
      'API_FOOTBALL_PER_MINUTE=10',
      '# Ligue 1, Premier League, Liga, Serie A, Bundesliga, Ligue des champions',
      'API_FOOTBALL_LEAGUES=61,39,140,135,78,2',
      '# Logos et photos du fournisseur : usage privé uniquement.',
      'SHOW_PROVIDER_IMAGES=true',
    );
  } else {
    lines.push('DATA_PROVIDER=demo');
  }
  writeFileSync(envPath, `${lines.join('\n')}\n`, { mode: 0o600 });
  console.log(`\n✔ Réglages enregistrés dans ${envPath}\n`);
}

function localIp() {
  for (const list of Object.values(networkInterfaces()))
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) return a.address;
  return null;
}

async function waitForApi(port, child) {
  for (let i = 0; i < 90; i++) {
    if (child.exitCode !== null) return false;
    try {
      const r = await fetch(`http://127.0.0.1:${port}/health/ready`);
      if (r.ok) return true;
    } catch {
      /* pas encore prêt */
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

if (!existsSync(envPath)) await firstRunSetup();
const fileEnv = parseEnv(readFileSync(envPath, 'utf8'));
const port = fileEnv.PORT ?? '4000';
const real = fileEnv.DATA_PROVIDER === 'api-football';

console.log(real ? '📡 Données réelles : API-Football' : '🧪 Données de démonstration (fictives)');
const ip = localIp();
console.log('⏳ Démarrage du serveur…');

const log = createWriteStream(logPath);
const api = spawn('pnpm', ['--filter', '@pf/api', 'exec', 'tsx', 'src/main.ts'], {
  cwd: root,
  env: {
    ...process.env,
    CORS_ORIGINS: ['http://localhost:8081', ip && `http://${ip}:8081`].filter(Boolean).join(','),
    ...fileEnv,
    PORT: port,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
  shell: isWindows,
});
api.stdout.pipe(log);
api.stderr.pipe(log);

const stop = () => {
  if (api.exitCode === null) api.kill();
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));

if (!(await waitForApi(port, api))) {
  console.error(`\n✖ Le serveur n'a pas démarré. Détails dans ${logPath} :\n`);
  try {
    console.error(readFileSync(logPath, 'utf8').split('\n').slice(-15).join('\n'));
  } catch {
    /* journal vide */
  }
  process.exit(1);
}

console.log(`✔ Serveur prêt${ip ? ` (http://${ip}:${port})` : ''}\n`);
console.log('📱 Sur votre téléphone, connecté au MÊME Wi-Fi que cet ordinateur :');
console.log('   • iPhone : ouvrez l’appareil photo et visez le QR code ci-dessous');
console.log('   • Android : ouvrez Expo Go → « Scan QR code »');
console.log('   Pour tout arrêter : Ctrl + C\n');

const expoEnv = { ...process.env };
delete expoEnv.EXPO_PUBLIC_API_URL; // l'app déduit l'adresse du serveur de celle d'Expo
const expo = spawn('pnpm', ['--filter', '@pf/mobile', 'exec', 'expo', 'start', '--lan'], {
  cwd: root,
  env: expoEnv,
  stdio: 'inherit',
  shell: isWindows,
});
expo.on('exit', (code) => process.exit(code ?? 0));
