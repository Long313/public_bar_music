/**
 * Peer-to-peer transport for the Online Lounge (used when the game is hosted as static files, e.g. on Vercel).
 * The room creator's browser runs the same authoritative `Room` the Node server uses and talks to guests over
 * WebRTC data channels; PeerJS's public signalling server (or VITE_PEER_HOST) only introduces the peers.
 * Trade-off vs the Node server: when the host closes the tab, the room closes.
 */
import type { DataConnection, Peer as PeerType, PeerOptions } from 'peerjs';
import { Room } from './room';
import { CODE_CHARS, PROTOCOL_VERSION, SNAPSHOT_HZ, type ClientMsg, type ServerMsg } from './protocol';

export interface Link { send(m: ClientMsg): void; close(): void }
export interface LinkEvents {
  onOpen(): void;
  onMessage(m: ServerMsg): void;
  /** failed before the room was joined */
  onFail(message: string): void;
  /** the link dropped after it worked */
  onClose(message: string): void;
}

const PREFIX = 'pbm-lounge-v1-';
const MAX_MSG_BYTES = 8192;
const MSG_PER_SEC = 30;
const GUEST_SILENCE_MS = 15_000;

function peerOptions(): PeerOptions {
  const env = import.meta.env;
  const o: PeerOptions = { debug: 0 };
  if (env.VITE_PEER_HOST) {
    o.host = env.VITE_PEER_HOST as string;
    o.port = Number(env.VITE_PEER_PORT ?? 443);
    o.path = (env.VITE_PEER_PATH as string | undefined) ?? '/';
    o.secure = env.VITE_PEER_SECURE ? env.VITE_PEER_SECURE === '1' : o.port === 443;
  }
  return o;
}

function randomCode() {
  const b = new Uint32Array(4);
  crypto.getRandomValues(b);
  return [...b].map((v) => CODE_CHARS[v % CODE_CHARS.length]).join('');
}

const NET_ERROR = 'Không kết nối được máy chủ mối nối P2P. Kiểm tra Internet rồi thử lại.';

export async function openP2P(room: string | null, ev: LinkEvents): Promise<Link> {
  let Peer: typeof PeerType;
  try {
    ({ Peer } = await import('peerjs'));
  } catch {
    ev.onFail('Không tải được module kết nối online.');
    return { send() {}, close() {} };
  }
  return room === null ? host(Peer, ev) : guest(Peer, room, ev);
}

// ------------------------------------------------------------------ host (room creator's browser = server)
function host(Peer: typeof PeerType, ev: LinkEvents): Link {
  interface Guest { id: string; c: DataConnection; budget: number; last: number; heard: number; joined: boolean }
  let peer: PeerType | null = null;
  let room: Room | null = null;
  let code = '';
  let timer: ReturnType<typeof setInterval> | null = null;
  let hostJoined = false;
  let closed = false;
  const guests = new Map<string, Guest>();

  const sendTo = (g: Guest, m: ServerMsg) => {
    if (g.c.open) g.c.send(JSON.stringify(m));
  };

  /** same rules as server/index.ts */
  function process(id: string, msg: ClientMsg, reply: (m: ServerMsg) => void, alreadyJoined: boolean): boolean {
    const now = Date.now();
    if (!room || !msg || typeof msg !== 'object') return alreadyJoined;
    if (msg.t === 'ping') {
      reply({ t: 'pong', at: Number(msg.at) || 0, now });
      return alreadyJoined;
    }
    if (msg.t === 'join') {
      if (alreadyJoined) return true;
      if (msg.v !== PROTOCOL_VERSION) {
        reply({ t: 'error', code: 'version', message: 'Phiên bản game khác chủ phòng — hãy tải lại trang.' });
        return false;
      }
      if (id !== 'host' && String(msg.room).toUpperCase() !== code) {
        reply({ t: 'error', code: 'no_room', message: 'Không tìm thấy phòng này.' });
        return false;
      }
      const err = room.join(id, msg.name, msg.look, now);
      if (err) {
        reply({ t: 'error', code: err as 'full', message: err === 'full' ? 'Quán đã đủ 16 người.' : 'Tên không hợp lệ.' });
        return false;
      }
      reply({ t: 'welcome', you: id, snapshot: room.snapshot(now) });
      return true;
    }
    if (!alreadyJoined) return false;
    const err = room.handle(id, msg, now);
    if (err === 'rate') reply({ t: 'error', code: 'rate', message: 'Chậm lại chút nhé.' });
    else if (err) reply({ t: 'error', code: 'bad_msg', message: 'Không thực hiện được.' });
    return true;
  }

  function dropGuest(g: Guest) {
    if (!guests.delete(g.id)) return;
    if (g.joined && room) room.leave(g.id, Date.now());
    try {
      g.c.close();
    } catch {
      /* already closed */
    }
  }

  function tick() {
    if (!room) return;
    const now = Date.now();
    for (const g of guests.values()) if (now - g.heard > GUEST_SILENCE_MS) dropGuest(g);
    room.tick(now);
    const snap: ServerMsg = { t: 'snapshot', snapshot: room.snapshot(now) };
    const raw = JSON.stringify(snap);
    ev.onMessage(snap);
    for (const g of guests.values()) if (g.joined && g.c.open) g.c.send(raw);
  }

  function onConnection(c: DataConnection) {
    if (closed) return c.close();
    const now = Date.now();
    const g: Guest = { id: Math.random().toString(36).slice(2, 10), c, budget: MSG_PER_SEC, last: now, heard: now, joined: false };
    guests.set(g.id, g);
    c.on('data', (data) => {
      const t = Date.now();
      g.heard = t;
      g.budget = Math.min(MSG_PER_SEC, g.budget + ((t - g.last) / 1000) * MSG_PER_SEC);
      g.last = t;
      if (g.budget < 1) return;
      g.budget -= 1;
      if (typeof data !== 'string' || data.length > MAX_MSG_BYTES) return;
      let msg: ClientMsg;
      try {
        msg = JSON.parse(data);
      } catch {
        return sendTo(g, { t: 'error', code: 'bad_msg', message: 'Tin nhắn không hợp lệ.' });
      }
      g.joined = process(g.id, msg, (m) => sendTo(g, m), g.joined);
    });
    c.on('close', () => dropGuest(g));
    c.on('error', () => dropGuest(g));
  }

  function open(attempt: number) {
    code = randomCode();
    const p = new Peer(PREFIX + code, peerOptions());
    peer = p;
    p.on('open', () => {
      if (closed) return;
      room = new Room(code, Date.now());
      timer = setInterval(tick, 1000 / SNAPSHOT_HZ);
      ev.onOpen();
    });
    p.on('connection', onConnection);
    // losing the signalling server doesn't break existing guests; try to get the id back for newcomers
    p.on('disconnected', () => {
      if (!closed && !p.destroyed) setTimeout(() => !closed && !p.destroyed && p.reconnect(), 2000);
    });
    p.on('error', (e) => {
      if (closed) return;
      if (!room) {
        p.destroy();
        if (e.type === 'unavailable-id' && attempt < 5) return open(attempt + 1);
        ev.onFail(e.type === 'browser-incompatible' ? 'Trình duyệt không hỗ trợ WebRTC.' : NET_ERROR);
      }
      // after the room is up, errors are per-guest (handled on their connection) or transient signalling issues
    });
  }
  open(0);

  return {
    send(m) {
      // the host's own client talks to the room in-process
      hostJoined = process('host', m, (r) => ev.onMessage(r), hostJoined);
    },
    close() {
      if (closed) return;
      closed = true;
      if (timer) clearInterval(timer);
      for (const g of guests.values()) {
        sendTo(g, { t: 'error', code: 'closed', message: 'Chủ phòng đã rời quán — phòng đã đóng.' });
      }
      // give the farewell a moment to flush before tearing the channels down
      const p = peer;
      setTimeout(() => {
        for (const g of guests.values()) dropGuest(g);
        p?.destroy();
      }, 150);
    },
  };
}

// ------------------------------------------------------------------ guest
function guest(Peer: typeof PeerType, code: string, ev: LinkEvents): Link {
  let conn: DataConnection | null = null;
  let opened = false;
  let closed = false;
  const peer = new Peer(peerOptions());
  peer.on('open', () => {
    if (closed) return;
    const c = peer.connect(PREFIX + code.toUpperCase(), { reliable: true, serialization: 'raw' });
    conn = c;
    c.on('open', () => {
      opened = true;
      ev.onOpen();
    });
    c.on('data', (data) => {
      if (typeof data !== 'string') return;
      try {
        ev.onMessage(JSON.parse(data));
      } catch {
        /* ignore malformed */
      }
    });
    c.on('close', () => {
      if (closed) return;
      closed = true;
      if (opened) ev.onClose('Chủ phòng đã rời quán — phòng đã đóng.');
      else ev.onFail('Không kết nối được tới chủ phòng.');
      peer.destroy();
    });
  });
  peer.on('error', (e) => {
    if (closed) return;
    if (e.type === 'peer-unavailable') {
      closed = true;
      peer.destroy();
      return ev.onFail('Không tìm thấy phòng này (mã sai, hoặc chủ phòng đã rời quán).');
    }
    if (!opened) {
      closed = true;
      peer.destroy();
      ev.onFail(e.type === 'browser-incompatible' ? 'Trình duyệt không hỗ trợ WebRTC.' : NET_ERROR);
    }
  });
  return {
    send(m) {
      if (conn?.open) conn.send(JSON.stringify(m));
    },
    close() {
      closed = true;
      conn?.close();
      setTimeout(() => peer.destroy(), 100);
    },
  };
}
