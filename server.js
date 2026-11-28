import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSkyBlockDate, getSkyBlockEvents, getYearCalendarGrid } from './public/js/calendar.js';
import { LobbyStore, DWARVEN_EVENTS, ZONES } from './src/lobbyStore.js';
import { HypixelService } from './src/hypixelService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 16_384) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request body is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('Invalid JSON.'));
      }
    });
    req.on('error', reject);
  });
}

export function createRequestHandler({
  publicDir = path.join(__dirname, 'public'),
  dataFile = path.join(__dirname, 'data', 'lobbies.json'),
  hypixelService = new HypixelService(),
  lobbyStore = new LobbyStore(dataFile)
} = {}) {
  const handler = async (req, res) => {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      res.end();
      return;
    }

    try {
      // --- API Routes ---
      if (pathname === '/api/health' && req.method === 'GET') {
        sendJson(res, 200, { ok: true, serverTime: Date.now() });
        return;
      }

      if (pathname === '/api/skyblock/overview' && req.method === 'GET') {
        const now = Date.now();
        const sbDate = getSkyBlockDate(now);
        const [election, fireSales] = await Promise.all([
          hypixelService.getElection(),
          hypixelService.getFireSales()
        ]);
        const events = getSkyBlockEvents(now, election.unavailable ? null : election);
        const calendarGrid = getYearCalendarGrid(sbDate.year);

        sendJson(res, 200, {
          serverTime: now,
          sbDate,
          events,
          calendarGrid,
          election,
          fireSales,
          lobbies: lobbyStore.list(now),
          dwarvenCatalog: DWARVEN_EVENTS,
          zones: ZONES
        });
        return;
      }

      if (pathname === '/api/skyblock/election' && req.method === 'GET') {
        const election = await hypixelService.getElection();
        sendJson(res, 200, election);
        return;
      }

      if (pathname === '/api/skyblock/firesales' && req.method === 'GET') {
        const fireSales = await hypixelService.getFireSales();
        sendJson(res, 200, fireSales);
        return;
      }

      if (pathname === '/api/skyblock/bazaar' && req.method === 'GET') {
        const bazaar = await hypixelService.getBazaarHighlights();
        sendJson(res, 200, bazaar);
        return;
      }

      if (pathname === '/api/skyblock/bazaar/flips' && req.method === 'GET') {
        const flips = await hypixelService.getBazaarFlips({
          taxRate: reqUrl.searchParams.get('tax'),
          minVolume: reqUrl.searchParams.get('minVolume'),
          minPrice: reqUrl.searchParams.get('minPrice'),
          maxPrice: reqUrl.searchParams.get('maxPrice'),
          budget: reqUrl.searchParams.get('budget'),
          search: reqUrl.searchParams.get('search') || '',
          sortBy: reqUrl.searchParams.get('sort') || 'profit',
          limit: reqUrl.searchParams.get('limit') || 60
        });
        sendJson(res, 200, flips);
        return;
      }

      if (pathname === '/api/skyblock/contests' && req.method === 'GET') {
        const contests = await hypixelService.getUpcomingContests();
        sendJson(res, 200, contests);
        return;
      }

      // --- Dwarven Mines & Crystal Hollows Lobbies ---
      if (pathname === '/api/lobbies' && req.method === 'GET') {
        const zoneFilter = reqUrl.searchParams.get('zone');
        const eventFilter = reqUrl.searchParams.get('event');
        let list = lobbyStore.list();
        if (zoneFilter && zoneFilter !== 'all') {
          list = list.filter((l) => l.zone === zoneFilter);
        }
        if (eventFilter && eventFilter !== 'all') {
          list = list.filter((l) => l.eventId === eventFilter);
        }
        sendJson(res, 200, {
          serverTime: Date.now(),
          lobbies: list,
          catalog: DWARVEN_EVENTS,
          zones: ZONES
        });
        return;
      }

      if (pathname === '/api/lobbies/stream' && req.method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
          'Access-Control-Allow-Origin': '*'
        });
        res.write(`data: ${JSON.stringify({ lobbies: lobbyStore.list(), serverTime: Date.now() })}\n\n`);
        const unsubscribe = lobbyStore.subscribe((snapshot) => {
          res.write(`data: ${JSON.stringify({ lobbies: snapshot, serverTime: Date.now() })}\n\n`);
        });
        const heartbeat = setInterval(() => {
          res.write(': ping\n\n');
        }, 20_000);
        req.on('close', () => {
          clearInterval(heartbeat);
          unsubscribe();
        });
        return;
      }

      if (pathname === '/api/lobbies/report' && req.method === 'POST') {
        const body = await readJsonBody(req);
        try {
          const entry = lobbyStore.report(body);
          sendJson(res, 201, { ok: true, lobby: entry, lobbies: lobbyStore.list() });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err.message, code: err.code });
        }
        return;
      }

      if (pathname === '/api/lobbies/demo' && req.method === 'POST') {
        const lobbies = lobbyStore.seedDemo();
        sendJson(res, 200, { ok: true, lobbies });
        return;
      }

      if (pathname === '/api/lobbies/demo' && req.method === 'DELETE') {
        const lobbies = lobbyStore.clearDemo();
        sendJson(res, 200, { ok: true, lobbies });
        return;
      }

      const confirmMatch = pathname.match(/^\/api\/lobbies\/([^/]+)\/confirm$/);
      if (confirmMatch && req.method === 'POST') {
        const updated = lobbyStore.confirm(decodeURIComponent(confirmMatch[1]));
        if (!updated) {
          sendJson(res, 404, { ok: false, error: 'Server not found or report expired.' });
          return;
        }
        sendJson(res, 200, { ok: true, lobby: updated, lobbies: lobbyStore.list() });
        return;
      }

      const deleteMatch = pathname.match(/^\/api\/lobbies\/([^/]+)$/);
      if (deleteMatch && req.method === 'DELETE') {
        const removed = lobbyStore.remove(decodeURIComponent(deleteMatch[1]));
        if (!removed) {
          sendJson(res, 404, { ok: false, error: 'Server not found.' });
          return;
        }
        sendJson(res, 200, { ok: true, lobbies: lobbyStore.list() });
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { ok: false, error: 'API route not found.' });
        return;
      }

      // --- Static File Serving ---
      const requestedPath = pathname === '/' ? '/index.html' : pathname;
      const safePath = path.normalize(path.join(publicDir, requestedPath));
      if (!safePath.startsWith(path.normalize(publicDir))) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      let filePath = safePath;
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(publicDir, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const content = fs.readFileSync(filePath);
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err.message || 'Internal server error' });
    }
  };

  return { handler, lobbyStore, hypixelService };
}

export function createAppServer(options = {}) {
  const { handler, lobbyStore, hypixelService } = createRequestHandler(options);
  const server = http.createServer(handler);
  return { server, lobbyStore, hypixelService };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  const { server } = createAppServer();
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use. Stop the other process or set PORT to a different port.`);
      process.exit(1);
    }
    throw err;
  });
  server.listen(port, () => {
    console.log(`Hypixel SkyBlock Hub is running at http://localhost:${port}`);
  });
}
