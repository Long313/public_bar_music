import { create } from 'zustand';
import { PROTOCOL_VERSION, isLook, randomLook, type ClientMsg, type RoomSnapshot } from './protocol';
import { openP2P, type Link, type LinkEvents } from './p2p';

export type LoungeStatus = 'idle' | 'connecting' | 'online' | 'closed' | 'error';
export type LoungePanel = 'music' | 'drinks' | null;

interface LoungeState {
  status: LoungeStatus;
  error: string | null;
  you: string | null;
  snapshot: RoomSnapshot | null;
  /** server clock − local clock (ms) */
  offset: number;
  panel: LoungePanel;
  /** last rejected action, shown as a toast-like line */
  notice: { text: string; at: number } | null;
}

export const useLounge = create<LoungeState>(() => ({
  status: 'idle', error: null, you: null, snapshot: null, offset: 0, panel: null, notice: null,
}));
export const L = useLounge.getState;
export const setL = useLounge.setState;

const PROFILE_KEY = 'pbm_lounge_profile';
/** Name + the player's own guest character (kept between visits; older saves had a preset look → a new guest). */
export function loadProfile(): { name: string; look: string } {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null');
    if (p && typeof p.name === 'string') return { name: p.name, look: isLook(p.look) ? p.look : randomLook() };
  } catch {
    /* private mode / corrupted */
  }
  return { name: '', look: randomLook() };
}
export function saveProfile(p: { name: string; look: string }) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

/** 'p2p' when the game is static-hosted (Vercel): the room creator's browser hosts the room over WebRTC. */
export const TRANSPORT: 'ws' | 'p2p' = import.meta.env.VITE_LOUNGE_TRANSPORT === 'p2p' ? 'p2p' : 'ws';

/** ws(s)://<same host>/ws unless VITE_LOUNGE_URL points at a separate server. */
export function serverUrl(): string {
  const env = (import.meta.env.VITE_LOUNGE_URL as string | undefined) ?? '';
  if (env) return env;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}

function openWs(ev: LinkEvents): Link {
  let sock: WebSocket;
  try {
    sock = new WebSocket(serverUrl());
  } catch {
    ev.onFail('Địa chỉ máy chủ online không hợp lệ.');
    return { send() {}, close() {} };
  }
  let opened = false;
  let closed = false;
  sock.onopen = () => {
    opened = true;
    ev.onOpen();
  };
  sock.onerror = () => {
    if (!opened && !closed) {
      closed = true;
      ev.onFail('Không kết nối được máy chủ online. Máy chủ có thể chưa chạy (npm run server).');
    }
  };
  sock.onclose = () => {
    if (closed) return;
    closed = true;
    if (opened) ev.onClose('Mất kết nối với máy chủ.');
    else ev.onFail('Máy chủ đã đóng kết nối.');
  };
  sock.onmessage = (e) => {
    try {
      ev.onMessage(JSON.parse(String(e.data)));
    } catch {
      /* ignore malformed */
    }
  };
  return {
    send(m) {
      if (sock.readyState === WebSocket.OPEN) sock.send(JSON.stringify(m));
    },
    close() {
      closed = true;
      sock.close();
    },
  };
}

let link: Link | null = null;
let gen = 0;
let pingTimer: ReturnType<typeof setInterval> | null = null;
let lastHeard = 0;
const SILENCE_MS = 8000;

function stopTimers() {
  if (pingTimer) clearInterval(pingTimer);
  pingTimer = null;
}

export const LoungeClient = {
  /** Connects and joins (room = null creates a new room). Resolves when welcomed, rejects with a readable message. */
  connect(name: string, look: string, room: string | null): Promise<void> {
    this.disconnect();
    setL({ status: 'connecting', error: null, snapshot: null, you: null, panel: null, notice: null });
    const my = ++gen;
    return new Promise((resolve, reject) => {
      let settled = false;
      const fail = (msg: string) => {
        if (my !== gen) return;
        clearTimeout(timeout);
        stopTimers();
        link?.close();
        link = null;
        setL({ status: 'error', error: msg });
        if (!settled) {
          settled = true;
          reject(new Error(msg));
        }
      };
      const timeout = setTimeout(
        () => !settled && fail(TRANSPORT === 'p2p' ? 'Không kết nối được tới phòng (hết thời gian chờ). Mạng có thể chặn kết nối P2P.' : 'Không kết nối được máy chủ online (hết thời gian chờ).'),
        TRANSPORT === 'p2p' ? 20_000 : 8000,
      );
      const ev: LinkEvents = {
        onOpen: () => {
          if (my !== gen) return;
          lastHeard = Date.now();
          this.send({ t: 'join', v: PROTOCOL_VERSION, name, look, room });
          pingTimer = setInterval(() => {
            this.send({ t: 'ping', at: Date.now() });
            // a silent link (host tab killed, network gone) is reported instead of freezing the room
            if (settled && L().status === 'online' && Date.now() - lastHeard > SILENCE_MS) {
              ev.onClose(TRANSPORT === 'p2p' ? 'Mất kết nối với chủ phòng.' : 'Mất kết nối với máy chủ.');
            }
          }, 2500);
        },
        onFail: (msg) => fail(msg),
        onClose: (msg) => {
          if (my !== gen) return;
          stopTimers();
          link?.close();
          link = null;
          if (!settled) fail(msg);
          else if (L().status === 'online') setL({ status: 'closed', error: msg });
        },
        onMessage: (m) => {
          if (my !== gen) return;
          lastHeard = Date.now();
          if (m.t === 'welcome') {
            clearTimeout(timeout);
            settled = true;
            setL({ status: 'online', you: m.you, snapshot: m.snapshot, offset: m.snapshot.now - Date.now(), error: null });
            resolve();
          } else if (m.t === 'snapshot') {
            // smooth the clock offset so progress bars don't jitter
            const o = m.snapshot.now - Date.now();
            setL((s) => ({ snapshot: m.snapshot, offset: s.offset === 0 ? o : s.offset * 0.9 + o * 0.1 }));
          } else if (m.t === 'error') {
            if (!settled) fail(m.message);
            else if (m.code === 'closed') ev.onClose(m.message);
            else setL({ notice: { text: m.message, at: Date.now() } });
          }
        },
      };
      if (TRANSPORT === 'p2p') {
        openP2P(room, ev).then((l) => {
          if (my === gen && !L().error) link = l;
          else l.close();
        });
      } else link = openWs(ev);
    });
  },
  send(m: ClientMsg) {
    link?.send(m);
  },
  disconnect() {
    gen++;
    stopTimers();
    const l = link;
    link = null;
    l?.close();
    setL({ status: 'idle', snapshot: null, you: null, panel: null });
  },
};

// closing the tab: tell guests (P2P host) / the server right away
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => link?.close());

export function me() {
  const s = L();
  return s.snapshot?.players.find((p) => p.id === s.you) ?? null;
}
