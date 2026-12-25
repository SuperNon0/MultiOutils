import { app } from 'electron';
import http from 'node:http';

export const LOCAL_SERVICE_PORT = 41320;

type LocalCommand = () => void | Promise<void>;

/** Gestionnaire de route brut : renvoie une valeur JSON (ou undefined → 204). */
type RouteHandler = (url: URL, body?: unknown) => unknown | Promise<unknown>;

const BODY_MAX = 512 * 1024;

interface Route {
  method: string;
  pattern: RegExp;
  handler: RouteHandler;
  nativeOnly?: boolean;
}

/**
 * Service localhost pour le plugin Stream Deck (docs/00 §8) : le plugin parle
 * UNIQUEMENT à l'app locale, jamais au serveur distant. Lié à 127.0.0.1 —
 * inaccessible depuis le réseau. Les modules enregistrent leurs commandes ;
 * l'hôte ne connaît aucune commande en dur.
 */
/** Corps JSON d'une requête POST (vide → undefined). */
function readBody(req: http.IncomingMessage): Promise<unknown> {
  if (req.method !== 'POST') return Promise.resolve(undefined);
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > BODY_MAX) {
        reject(new Error('corps trop gros'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8').trim();
      if (!text) return resolve(undefined);
      try {
        resolve(JSON.parse(text));
      } catch {
        reject(new Error('JSON invalide'));
      }
    });
    req.on('error', reject);
  });
}

export class LocalService {
  private commands = new Map<string, LocalCommand>();
  private routes: Route[] = [];
  private server: http.Server | null = null;

  register(id: string, run: LocalCommand): void {
    this.commands.set(id, run);
  }

  /** Utilisé par le lanceur pour déclencher un outil sans passer par HTTP. */
  has(id: string): boolean {
    return this.commands.has(id);
  }

  async run(id: string): Promise<boolean> {
    const command = this.commands.get(id);
    if (!command) return false;
    await command();
    return true;
  }

  /**
   * Route HTTP enrichie (GET/POST) pour les besoins du plugin Stream Deck au-delà
   * des simples commandes : par ex. lister les profils d'autoclic (le panneau de
   * configuration du plugin, exécuté dans un navigateur, l'interroge → CORS ouvert).
   */
  registerRoute(method: string, pattern: RegExp, handler: RouteHandler, options?: { nativeOnly?: boolean }): void {
    this.routes.push({ method, pattern, handler, nativeOnly: options?.nativeOnly });
  }

  start(port = LOCAL_SERVICE_PORT): void {
    this.server = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      // Le panneau de configuration du plugin (webview) interroge ce service
      // depuis une origine file:// ; les origines web tierces sont refusées.
      // Localhost alone does not protect against browser requests from other sites.
      // Stream Deck's property inspector may have a file:// (null) origin.
      const host = req.headers.host;
      const origin = req.headers.origin;
      const allowedHost = host === `127.0.0.1:${port}` || host === `localhost:${port}`;
      // Le panneau du plugin (origine « null ») ne fait que lire. Une page web peut
      // aussi se donner cette origine : elle ne déclenche donc aucune commande.
      const allowedOrigin =
        origin === undefined || (origin === 'null' && (req.method === 'GET' || req.method === 'OPTIONS'));
      // Sans origine mais avec Sec-Fetch-Site : une page web qui charge une image ou
      // un lien. Le plugin (Node) n'envoie pas cet en-tête.
      const fetchSite = req.headers['sec-fetch-site'];
      const fromPage = origin === undefined && fetchSite !== undefined && fetchSite !== 'none';
      if (!allowedHost || !allowedOrigin || fromPage) {
        res.statusCode = 403;
        res.end(JSON.stringify({ error: 'origine non autorisée' }));
        return;
      }
      res.setHeader('Vary', 'Origin');
      if (origin === 'null') res.setHeader('Access-Control-Allow-Origin', 'null');
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }

      // Routes enrichies (avant les commandes génériques).
      let url: URL;
      try {
        url = new URL(req.url ?? '/', 'http://127.0.0.1');
      } catch {
        // « // » et consorts : sans ce garde-fou, l'erreur arrêtait tout le logiciel
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'adresse invalide' }));
        return;
      }
      const route = this.routes.find(
        (r) => r.method === req.method && r.pattern.test(url.pathname)
      );
      if (route) {
        if (route.nativeOnly && origin !== undefined) {
          res.statusCode = 403;
          res.end(JSON.stringify({ error: 'origine non autorisée' }));
          return;
        }
        readBody(req).then((body) => route.handler(url, body)).then(
          (value) => {
            if (value === undefined) {
              res.statusCode = 204;
              res.end();
            } else {
              res.end(JSON.stringify(value));
            }
          },
          (err) => {
            res.statusCode = 500;
            res.end(
              JSON.stringify({ error: err instanceof Error ? err.message : String(err) })
            );
          }
        );
        return;
      }

      if (req.method === 'GET' && req.url === '/ping') {
        res.end(
          JSON.stringify({
            app: 'multioutils',
            version: app.getVersion(),
            commands: [...this.commands.keys()]
          })
        );
        return;
      }

      const match = req.method === 'POST' && req.url?.match(/^\/command\/([\w.-]+)$/);
      if (match) {
        const command = this.commands.get(match[1]);
        if (!command) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'commande inconnue' }));
          return;
        }
        // .then() : une exception synchrone devient une erreur HTTP 500 au lieu
        // de remonter jusqu'au processus principal.
        Promise.resolve().then(() => command()).then(
          () => res.end(JSON.stringify({ ok: true })),
          (err) => {
            res.statusCode = 500;
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : String(err)
              })
            );
          }
        );
        return;
      }

      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'introuvable' }));
    });

    this.server.on('error', () => {
      // port occupé (autre instance ?) : le service est optionnel, on continue
      this.server = null;
    });
    this.server.listen(port, '127.0.0.1');
  }

  stop(): void {
    this.server?.close();
    this.server = null;
  }
}
