#!/usr/bin/env node
/**
 * Construit la version Web servie directement par l'API (hébergement personnel, ex. Render) :
 * `pnpm build:web-host` → apps/api/web (commité, pour que l'hébergeur n'ait pas à construire l'app).
 *
 * - l'application appelle le serveur à sa propre adresse (EXPO_PUBLIC_API_URL=same-origin) ;
 * - icône et réglages « Sur l'écran d'accueil » (iPhone) / « Installer l'application » (Android).
 */
import { execSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'apps/api/web');
const tmp = join(root, 'apps/mobile/dist-host');

rmSync(tmp, { recursive: true, force: true });
execSync('pnpm --filter @pf/mobile exec expo export --platform web --output-dir dist-host', {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, EXPO_PUBLIC_API_URL: 'same-origin' },
});

cpSync(join(root, 'apps/mobile/web-host'), tmp, { recursive: true });

// Retire les ressources jamais référencées par le code (polices d'icônes inutilisées, etc.) :
// un fichier absent des bundles JS ne peut pas être demandé par l'application.
const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const jsDir = join(tmp, '_expo/static/js/web');
const code = readdirSync(jsDir)
  .filter((n) => n.endsWith('.js'))
  .map((n) => readFileSync(join(jsDir, n), 'utf8'))
  .join('\n');
let removed = 0;
for (const file of walk(join(tmp, 'assets'))) {
  const name = file.split(/[\\/]/).pop();
  const stem = name.replace(/\.[0-9a-f]{32}(\.[^.]+)$/, '$1');
  const hash = /\.([0-9a-f]{32})\.[^.]+$/.exec(name)?.[1];
  if (!code.includes(hash ?? stem)) {
    rmSync(file);
    removed++;
  }
}
console.log(`Ressources inutilisées retirées : ${removed}`);

const indexPath = join(tmp, 'index.html');
let html = readFileSync(indexPath, 'utf8');
const head = [
  '<link rel="manifest" href="/manifest.webmanifest" />',
  '<link rel="apple-touch-icon" href="/icon-180.png" />',
  '<meta name="apple-mobile-web-app-capable" content="yes" />',
  '<meta name="mobile-web-app-capable" content="yes" />',
  '<meta name="apple-mobile-web-app-title" content="Football" />',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />',
  '<meta name="theme-color" content="#07090D" />',
].join('\n    ');
html = html
  .replace(/<title>[^<]*<\/title>/, '<title>Projet Football</title>')
  .replace(
    /<meta name="viewport" content="([^"]*)"/,
    (_m, v) =>
      `<meta name="viewport" content="${v.includes('viewport-fit') ? v : `${v}, viewport-fit=cover`}"`,
  )
  .replace('</head>', `    ${head}\n  </head>`);
writeFileSync(indexPath, html);

rmSync(out, { recursive: true, force: true });
cpSync(tmp, out, { recursive: true });
rmSync(tmp, { recursive: true, force: true });
if (!existsSync(join(out, 'index.html'))) throw new Error('index.html manquant');
console.log(`\n✔ Version Web prête dans ${out}`);
