/**
 * Sert la version Web de l'application depuis l'API (hébergement personnel : une seule adresse,
 * aucune configuration côté téléphone). Activé uniquement si WEB_DIST_DIR est défini.
 */
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import type { FastifyReply, FastifyRequest } from 'fastify';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

/** Politique de sécurité des pages : scripts du site uniquement, aucun script en ligne. */
export const WEB_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  // react-native-web insère ses styles dans des balises <style>.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://media.api-sports.io https://crests.football-data.org",
  "font-src 'self' data:",
  "connect-src 'self' wss: ws:",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

export function createWebHandler(dir: string) {
  const root = resolve(dir);
  const index = join(root, 'index.html');

  async function fileAt(urlPath: string): Promise<string | null> {
    let decoded: string;
    try {
      decoded = decodeURIComponent(urlPath);
    } catch {
      return null;
    }
    const target = resolve(root, `.${decoded}`);
    if (target !== root && !target.startsWith(root + sep)) return null; // jamais hors du dossier
    try {
      return (await stat(target)).isFile() ? target : null;
    } catch {
      return null;
    }
  }

  /** Renvoie true si la requête a été servie. */
  return async function serveWeb(req: FastifyRequest, reply: FastifyReply): Promise<boolean> {
    if (req.method !== 'GET' && req.method !== 'HEAD') return false;
    const path = (req.url.split('?')[0] ?? '/') || '/';
    if (path.startsWith('/v1/') || path.startsWith('/health/')) return false;
    let file = path === '/' ? index : await fileAt(path);
    // Route de l'application (ex. /match/123) : la page unique gère la navigation.
    if (!file) {
      if (extname(path)) return false;
      file = index;
    }
    const body = await readFile(file);
    const isHtml = file === index;
    reply
      .status(200)
      .header('content-type', TYPES[extname(file)] ?? 'application/octet-stream')
      .header(
        'cache-control',
        isHtml
          ? 'no-cache'
          : path.startsWith('/_expo/static/')
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=86400',
      )
      .header('content-security-policy', WEB_CSP);
    await reply.send(body);
    return true;
  };
}
