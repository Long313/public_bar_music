/**
 * PUBLIC BAR MUSIC — Online Lounge server.
 *   node server/index.ts [--port 8787] [--static dist]
 * Serves the built game (static files) and the WebSocket endpoint /ws on the same port, so one Node process
 * (Render, Fly.io, Railway, a VPS…) hosts everything. Rooms live in memory; nothing is stored on disk.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { WebSocketServer, type WebSocket } from 'ws';
import { Room } from '../src/online/room.ts';
import { CODE_CHARS, PROTOCOL_VERSION, SNAPSHOT_HZ, isRoomCode, type ClientMsg, type ServerMsg } from '../src/online/protocol.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const PORT = Number(process.env.PORT ?? arg('--port', '8787'));
const STATIC = path.resolve(arg('--static', 'dist'));
const MAX_ROOMS = 200;
const MAX_MSG_BYTES = 8192;
const MSG_PER_SEC = 30;

const rooms = new Map<string, Room>();

function newCode(): string {
  for (let k = 0; k < 50; k++) {
    let c = '';
    for (let i = 0; i < 4; i++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    if (!rooms.has(c)) return c;
  }
  throw new Error('no free room code');
}

// ---------------------------------------------------------------- static files
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.xml': 'application/xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
};
// text-like files (incl. glTF binaries, whose JSON chunk + vertex data shrink well) are served brotli/gzip-compressed
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.webmanifest', '.txt', '.xml', '.glb', '.wasm']);
const compressedCache = new Map<string, { mtime: number; br: Buffer; gz: Buffer }>();
function compressed(file: string) {
  const mtime = fs.statSync(file).mtimeMs;
  const hit = compressedCache.get(file);
  if (hit && hit.mtime === mtime) return hit;
  const raw = fs.readFileSync(file);
  const entry = {
    mtime,
    br: zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }),
    gz: zlib.gzipSync(raw, { level: 9 }),
  };
  compressedCache.set(file, entry);
  return entry;
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname === '/healthz') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: [...rooms.values()].reduce((a, r) => a + r.size, 0) }));
    return;
  }
  let file = path.join(STATIC, decodeURIComponent(url.pathname));
  if (file !== STATIC && !file.startsWith(STATIC + path.sep)) {
    res.writeHead(403).end();
    return;
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(STATIC, 'index.html');
  if (!fs.existsSync(file)) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Build the game first (npm run build).');
    return;
  }
  const ext = path.extname(file);
  const headers: Record<string, string> = {
    'content-type': MIME[ext] ?? 'application/octet-stream',
    'cache-control': url.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : url.pathname.startsWith('/models/') || url.pathname.startsWith('/draco/') ? 'public, max-age=86400' : 'no-cache',
    vary: 'accept-encoding',
  };
  const accept = String(req.headers['accept-encoding'] ?? '');
  if (COMPRESSIBLE.has(ext) && /\b(br|gzip)\b/.test(accept)) {
    const c = compressed(file);
    const br = /\bbr\b/.test(accept);
    res.writeHead(200, { ...headers, 'content-encoding': br ? 'br' : 'gzip' });
    res.end(br ? c.br : c.gz);
    return;
  }
  res.writeHead(200, headers);
  fs.createReadStream(file).pipe(res);
});

// ---------------------------------------------------------------- websocket
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_MSG_BYTES });
interface Conn { id: string; room: Room | null; ws: WebSocket; budget: number; last: number }
const conns = new Set<Conn>();

const send = (ws: WebSocket, m: ServerMsg) => {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m));
};

wss.on('connection', (ws) => {
  const c: Conn = { id: crypto.randomUUID().slice(0, 8), room: null, ws, budget: MSG_PER_SEC, last: Date.now() };
  conns.add(c);
  ws.on('message', (raw) => {
    const now = Date.now();
    c.budget = Math.min(MSG_PER_SEC, c.budget + ((now - c.last) / 1000) * MSG_PER_SEC);
    c.last = now;
    if (c.budget < 1) return; // silently drop floods
    c.budget -= 1;
    let msg: ClientMsg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return send(ws, { t: 'error', code: 'bad_msg', message: 'Tin nhắn không hợp lệ.' });
    }
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'ping') return send(ws, { t: 'pong', at: Number(msg.at) || 0, now });
    if (msg.t === 'join') {
      if (c.room) return;
      if (msg.v !== PROTOCOL_VERSION) return send(ws, { t: 'error', code: 'version', message: 'Phiên bản game khác máy chủ — hãy tải lại trang.' });
      let room: Room | undefined;
      if (msg.room === null) {
        if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'error', code: 'full', message: 'Máy chủ đang quá đông, thử lại sau.' });
        room = new Room(newCode(), now);
        rooms.set(room.code, room);
      } else {
        const code = String(msg.room).toUpperCase();
        room = isRoomCode(code) ? rooms.get(code) : undefined;
        if (!room) return send(ws, { t: 'error', code: 'no_room', message: 'Không tìm thấy phòng này.' });
      }
      const err = room.join(c.id, msg.name, msg.look, now);
      if (err) {
        if (room.size === 0) rooms.delete(room.code);
        return send(ws, { t: 'error', code: err as 'full', message: err === 'full' ? 'Quán đã đủ 16 người.' : 'Tên không hợp lệ.' });
      }
      c.room = room;
      return send(ws, { t: 'welcome', you: c.id, snapshot: room.snapshot(now) });
    }
    if (!c.room) return;
    const err = c.room.handle(c.id, msg, now);
    if (err === 'rate') send(ws, { t: 'error', code: 'rate', message: 'Chậm lại chút nhé.' });
    else if (err) send(ws, { t: 'error', code: 'bad_msg', message: 'Không thực hiện được.' });
  });
  ws.on('close', () => {
    conns.delete(c);
    if (c.room) {
      c.room.leave(c.id, Date.now());
      if (c.room.size === 0) rooms.delete(c.room.code);
    }
  });
});

// one shared tick broadcasts a snapshot of every room
setInterval(() => {
  const now = Date.now();
  const snaps = new Map<Room, string>();
  for (const r of rooms.values()) {
    r.tick(now);
    snaps.set(r, JSON.stringify({ t: 'snapshot', snapshot: r.snapshot(now) } satisfies ServerMsg));
  }
  for (const c of conns) if (c.room && c.ws.readyState === c.ws.OPEN) c.ws.send(snaps.get(c.room)!);
}, 1000 / SNAPSHOT_HZ);

server.listen(PORT, () => console.log(`[lounge] http://localhost:${PORT}  (static: ${STATIC}, ws: /ws)`));
