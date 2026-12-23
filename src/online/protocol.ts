/**
 * PUBLIC BAR MUSIC — Online Lounge protocol, shared by the browser client and the Node server (server/).
 * Plain TypeScript with erasable syntax only, so Node can run it directly (type stripping).
 */

export const PROTOCOL_VERSION = 1;
export const MAX_PLAYERS = 16;
export const MAX_NAME = 16;
export const MAX_CHAT = 80;
/** Seconds a track plays before the auto-DJ moves to the most voted request. */
export const TRACK_SECONDS = 150;
/** Seconds the bartender needs per drink. */
export const DRINK_SECONDS = 7;
export const SNAPSHOT_HZ = 10;
/** YouTube requests: longest video the room will play (seconds) and title length. */
export const YT_MAX_SECONDS = 600;
export const YT_MAX_TITLE = 90;

/** Records players can request — same ids as the mixer presets (src/audio/presets.ts, checked by a unit test). */
export const TRACKS = [
  { id: 'vietnamese_coffee', name: 'Vietnamese Coffee' },
  { id: 'rainy_sidewalk', name: 'Rainy Sidewalk' },
  { id: 'midnight_lofi', name: 'Midnight Lo-fi' },
  { id: 'underground_bass', name: 'Underground Bass' },
  { id: 'friday_night', name: 'Friday Night' },
  { id: 'broken_radio', name: 'Broken Radio' },
  { id: 'silent_frequency', name: 'Silent Frequency' },
  { id: 'frequency_zero', name: 'Frequency Zero' },
] as const;
export type TrackId = (typeof TRACKS)[number]['id'];
export const TRACK_IDS = TRACKS.map((t) => t.id) as TrackId[];

/** Drinks the bartender serves — same ids as src/data/menu.ts RECIPES. */
export const LOUNGE_DRINKS = [
  { id: 'den_da', name: 'Cà phê đen đá' },
  { id: 'sua_da', name: 'Cà phê sữa đá' },
  { id: 'bac_xiu', name: 'Bạc xỉu' },
  { id: 'cold_brew', name: 'Cold Brew' },
  { id: 'tra_dao', name: 'Trà đào' },
  { id: 'tra_chanh', name: 'Trà chanh' },
  { id: 'soda_chanh', name: 'Soda chanh' },
  { id: 'freq_zero', name: 'Mocktail Frequency Zero' },
] as const;
export type LoungeDrinkId = (typeof LOUNGE_DRINKS)[number]['id'];
export const LOUNGE_DRINK_IDS = LOUNGE_DRINKS.map((d) => d.id) as LoungeDrinkId[];

/**
 * Avatars: every player is a guest of their own, generated from a short seed ("g:<seed>", see guestAppearance).
 * The room keeps seeds unique, so two players never look the same — and nobody wears the staff apron.
 */
export const MAX_SEED = 10;
export function isLook(s: unknown): s is string {
  return typeof s === 'string' && new RegExp(`^g:[a-z0-9]{1,${MAX_SEED}}$`).test(s);
}
export function randomLook(): string {
  return `g:${Math.random().toString(36).slice(2, 8)}`;
}

/** 'dance' = freestyle (each guest cycles through every move), 'danceB' = hype freestyle; the rest pick one move. */
export const ACTIONS = ['idle', 'dance', 'danceB', 'cheer', 'wave', 'sit', 'sway', 'twist', 'point', 'robot', 'clap', 'run'] as const;
export type LoungeAction = (typeof ACTIONS)[number];

/** Walkable floor (world x/z rectangles) and named spots. */
export const WALK_AREAS: { x0: number; x1: number; z0: number; z1: number }[] = [
  { x0: -3.6, x1: 3.8, z0: -1.25, z1: -0.45 }, // inside, along the shop front
  { x0: 0.8, x1: 3.8, z0: -2.45, z1: -1.25 }, // in front of the bar counter
  { x0: -2.9, x1: 2.9, z0: 0.35, z1: 1.45 }, // sidewalk dance floor (between the two street speakers)
];
export const SPOTS = {
  bar: { x: 2.4, z: -2.2 },
  dance: { x: 0, z: 0.9 },
  door: { x: 0, z: -0.8 },
  /** new players arrive from the street onto the sidewalk, like any guest */
  arrive: { x: 0, z: 1.35 },
} as const;

/** Plastic stools on the sidewalk (same as the single-player seats, src/gameplay/sim.ts — checked by a unit test). */
export const LOUNGE_SEATS: { x: number; z: number; yaw: number }[] = (() => {
  const tables = [{ x: -2.2, z: 2.2 }, { x: 0.1, z: 2.55 }, { x: 2.3, z: 2.2 }];
  const seats: [number, number, number][] = [
    [-2.75, 1.75, 0], [-1.65, 1.75, 0], [-2.2, 2.85, 0], [-0.45, 2.1, 1], [0.65, 2.1, 1], [1.75, 1.75, 2], [2.85, 1.75, 2], [2.3, 2.85, 2],
  ];
  return seats.map(([x, z, t]) => ({ x, z, yaw: Math.atan2(tables[t].x - x, tables[t].z - z) }));
})();

/** The waiter (Tú) picks drinks up here, at the end of the bar counter. */
export const WAITER_HOME = { x: 1.25, z: -2.3 };
export const WAITER_SPEED = 1.5;

const DOOR_IN = { x: 0, z: -0.65 };
const DOOR_OUT = { x: 0, z: 0.55 };
export const isInside = (z: number) => z < -0.2;
/** Walking between the shop and the sidewalk goes through the door (the shop front is glass). */
export function routeVia(from: { x: number; z: number }, to: { x: number; z: number }) {
  if (isInside(from.z) === isInside(to.z)) return [{ ...to }];
  return isInside(from.z) ? [DOOR_IN, DOOR_OUT, { ...to }] : [DOOR_OUT, DOOR_IN, { ...to }];
}

export function clampToFloor(x: number, z: number): { x: number; z: number } {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return { ...SPOTS.door };
  let best = { x: 0, z: 0, d: Infinity };
  for (const a of WALK_AREAS) {
    const cx = Math.min(a.x1, Math.max(a.x0, x));
    const cz = Math.min(a.z1, Math.max(a.z0, z));
    const d = (cx - x) ** 2 + (cz - z) ** 2;
    if (d < best.d) best = { x: cx, z: cz, d };
  }
  return { x: best.x, z: best.z };
}

export interface PlayerState {
  id: string;
  name: string;
  look: string;
  x: number;
  z: number;
  action: LoungeAction;
  /** drink in hand (brought by the waiter) */
  drink: LoungeDrinkId | null;
  /** index in LOUNGE_SEATS while sitting, else -1 */
  seat: number;
  chat: { text: string; at: number } | null;
  host: boolean;
}

/** A YouTube video requested by a player. Played by every client through the official YouTube embed player. */
export interface YtSong {
  id: string;
  title: string;
}

export interface RequestState {
  id: number;
  /** the record of the crate, or null for a YouTube request */
  track: TrackId | null;
  yt: YtSong | null;
  by: string;
  byName: string;
  votes: string[];
  at: number;
}

export interface OrderState {
  id: number;
  by: string;
  byName: string;
  drink: LoungeDrinkId;
  /** queued → making (Vy) → ready (on the counter) → delivering (Tú carries it) → served */
  state: 'queued' | 'making' | 'ready' | 'delivering' | 'served';
  doneAt: number;
}

export interface MusicState {
  /** record of the crate (also the scene/mixer preset; kept while a YouTube video plays) */
  track: TrackId;
  /** YouTube video playing instead of the record, or null */
  yt: YtSong | null;
  /** planned length in seconds (YouTube: YT_MAX_SECONDS until the host's player reports the real length) */
  seconds: number;
  startedAt: number;
  requestedBy: string | null;
  /** latest mixer state from the host (opaque to the server, validated for size only) */
  mix: unknown;
  mixRev: number;
}

export interface WaiterState {
  x: number;
  z: number;
  /** order id on the tray, or null */
  carrying: number | null;
  /** player the tray goes to */
  to: string | null;
}

export interface RoomSnapshot {
  code: string;
  now: number;
  players: PlayerState[];
  waiter: WaiterState;
  queue: RequestState[];
  orders: OrderState[];
  music: MusicState;
  log: { at: number; text: string }[];
}

export type ClientMsg =
  | { t: 'join'; v: number; name: string; look: string; room: string | null }
  | { t: 'move'; x: number; z: number }
  | { t: 'action'; action: LoungeAction }
  | { t: 'chat'; text: string }
  | { t: 'request'; track: TrackId }
  | { t: 'request_yt'; id: string; title: string }
  | { t: 'vote'; id: number }
  | { t: 'order'; drink: LoungeDrinkId }
  | { t: 'host_play'; id: number }
  | { t: 'host_track'; track: TrackId }
  | { t: 'host_yt_play'; id: string; title: string }
  | { t: 'host_skip' }
  | { t: 'host_mix'; mix: unknown }
  /** host's player: real length / title of the playing video, or that it ended / cannot be embedded */
  | { t: 'host_yt'; id: string; seconds?: number; title?: string; ended?: boolean; error?: boolean }
  | { t: 'ping'; at: number };

export type ServerMsg =
  | { t: 'welcome'; you: string; snapshot: RoomSnapshot }
  | { t: 'snapshot'; snapshot: RoomSnapshot }
  | { t: 'error'; code: 'full' | 'version' | 'bad_name' | 'no_room' | 'rate' | 'bad_msg' | 'closed'; message: string }
  | { t: 'pong'; at: number; now: number };

/** Room codes: 4 letters without ambiguous characters. */
export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export function isRoomCode(s: unknown): s is string {
  return typeof s === 'string' && /^[A-HJ-NP-Z]{4}$/.test(s);
}

export function cleanText(s: unknown, max: number): string {
  if (typeof s !== 'string') return '';
  // strip control characters, collapse whitespace
  return s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** 11-character YouTube video id from a link (watch, youtu.be, shorts, embed, live, music) or a bare id; null otherwise. */
export function parseYouTubeId(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const s = input.trim();
  if (isYtId(s)) return s;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1] ?? null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts[0] === 'watch') id = u.searchParams.get('v');
    else if (['shorts', 'embed', 'live', 'v'].includes(parts[0] ?? '')) id = parts[1] ?? null;
  }
  return id && isYtId(id) ? id : null;
}

export function isYtId(s: unknown): s is string {
  return typeof s === 'string' && /^[A-Za-z0-9_-]{11}$/.test(s);
}
