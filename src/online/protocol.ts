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

/** Avatars: appearance keys understood by CharacterFactory.appearanceFor. */
export const LOOKS = [
  { key: 'linh', label: 'Mũ lưỡi trai' },
  { key: 'nam', label: 'Tóc dựng' },
  { key: 'an', label: 'Tóc búi' },
  { key: 'minh', label: 'Tóc rối' },
  { key: 'thao', label: 'Máy ảnh' },
  { key: 'huy', label: 'Sơ mi' },
  { key: 'walkin_2', label: 'Áo thun' },
  { key: 'walkin_5', label: 'Hoodie' },
] as const;
export type LookKey = (typeof LOOKS)[number]['key'];
export const LOOK_KEYS = LOOKS.map((l) => l.key) as string[];

export const ACTIONS = ['idle', 'dance', 'danceB', 'cheer', 'wave'] as const;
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
} as const;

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
  /** drink in hand (served by the bartender) */
  drink: LoungeDrinkId | null;
  chat: { text: string; at: number } | null;
  host: boolean;
}

export interface RequestState {
  id: number;
  track: TrackId;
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
  /** queued → making → served */
  state: 'queued' | 'making' | 'served';
  doneAt: number;
}

export interface MusicState {
  track: TrackId;
  startedAt: number;
  requestedBy: string | null;
  /** latest mixer state from the host (opaque to the server, validated for size only) */
  mix: unknown;
  mixRev: number;
}

export interface RoomSnapshot {
  code: string;
  now: number;
  players: PlayerState[];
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
  | { t: 'vote'; id: number }
  | { t: 'order'; drink: LoungeDrinkId }
  | { t: 'host_play'; id: number }
  | { t: 'host_track'; track: TrackId }
  | { t: 'host_skip' }
  | { t: 'host_mix'; mix: unknown }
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
