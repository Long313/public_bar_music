import { create } from 'zustand';
import type {
  ActiveDialogue, ActiveEvent, DayLedger, Inventory, PanelId, Phase, Relationship, Settings, SetupState, Toast,
} from '../types';
import { START_INVENTORY } from '../data/menu';
import { CHARACTERS } from '../data/characters';
import { presetToMix, PRESET_MAP, type MixState } from '../audio/presets';

/** 8/16/32 are only reachable from the debug panel (dev / QA builds). */
export type GameSpeed = 0 | 1 | 2 | 4 | 8 | 16 | 32;

export type FocusTarget = { kind: 'overview' } | { kind: 'dj' } | { kind: 'bar' } | { kind: 'customer'; uid: number } | { kind: 'street' } | { kind: 'door' } | { kind: 'tv' };

export interface OrderTicket {
  uid: number; // customer uid
  drink: import('../types').DrinkId;
  name: string;
  at: number;
  takeaway?: boolean;
}

export const emptyLedger = (): DayLedger => ({
  revenue: 0, tips: 0, customers: 0, served: 0, leftAngry: 0, expenses: [], satisfactionSum: 0, satisfactionCount: 0,
  commercialMinutes: 0, identityMinutes: 0, maxHeat: 0, complaints: 0, log: [], closedEarly: false,
});

export const initialSetup = (): SetupState => ({ doorOpen: 0, neon: false, fans: false, speakers: false, record: null, coffeePrepped: 0, disco: false });

export const initialRelationships = (): Record<string, Relationship> =>
  Object.fromEntries(CHARACTERS.map((c) => [c.id, { affinity: 0, visits: 0, lastVisitDay: 0, memories: [] }]));

export interface GameState {
  // meta
  phase: Phase;
  slot: number;
  seasonLength: 7 | 28;
  day: number; // 1-based
  minute: number; // minutes since 19:30
  speed: GameSpeed;
  paused: boolean;
  // stats
  vibe: number;
  heat: number;
  satisfaction: number;
  reputation: number;
  money: number;
  energy: number;
  inventory: Inventory;
  upgrades: string[];
  relationships: Record<string, Relationship>;
  flags: string[];
  dialogueHistory: string[];
  eventHistory: { day: number; id: string; t: number; outcome?: string }[];
  dayHistory: { day: number; revenue: number; expenses: number; customers: number; satisfaction: number; identity: number; heat: number }[];
  negativeDays: number;
  identityScore: number; // rolling 0..100
  // tonight
  setup: SetupState;
  ledger: DayLedger;
  orders: OrderTicket[];
  dirtyTables: number[]; // seat indices that need cleaning
  weather: { rain: number; target: number; label: string };
  outage: boolean;
  acoustic: boolean;
  patrol: number; // 0..1 patrol light intensity
  closing: boolean;
  closedEarly: boolean;
  guestDJ: 'kai' | null;
  // ui
  panel: PanelId;
  focus: FocusTarget;
  activeDialogue: ActiveDialogue | null;
  activeEvent: ActiveEvent | null;
  toasts: Toast[];
  customersVersion: number;
  settings: Settings;
  mix: MixState;
  lastSavedAt: number;
  endingId: 'hoa_tan' | 'dong_cua' | 'tan_so_0' | null;
  tutorialSeen: boolean;
}

export const defaultSettings = (): Settings => ({
  graphics: typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 800) ? 'low' : 'high',
  masterVolume: 0.9,
  showFps: false,
  uiHidden: false,
  language: 'vi',
  seasonLength: 28,
  reducedMotion: false,
  autoRestock: true,
});

export const freshGame = (seasonLength: 7 | 28 = 28): Omit<GameState, 'settings' | 'phase' | 'slot' | 'toasts' | 'panel' | 'focus' | 'customersVersion' | 'lastSavedAt' | 'tutorialSeen'> => ({
  seasonLength,
  day: 1,
  minute: 0,
  speed: 1,
  paused: false,
  vibe: 35,
  heat: 5,
  satisfaction: 60,
  reputation: 30,
  money: 5_000_000,
  energy: 100,
  inventory: { ...START_INVENTORY },
  upgrades: [],
  relationships: initialRelationships(),
  flags: [],
  dialogueHistory: [],
  eventHistory: [],
  dayHistory: [],
  negativeDays: 0,
  identityScore: 60,
  setup: initialSetup(),
  ledger: emptyLedger(),
  orders: [],
  dirtyTables: [],
  weather: { rain: 0, target: 0, label: 'Trời quang' },
  outage: false,
  acoustic: false,
  patrol: 0,
  closing: false,
  closedEarly: false,
  guestDJ: null,
  activeDialogue: null,
  activeEvent: null,
  mix: presetToMix(PRESET_MAP.vietnamese_coffee),
  endingId: null,
});

let toastId = 1;

export const useGame = create<GameState>()(() => ({
  ...freshGame(),
  phase: 'menu',
  slot: 0,
  toasts: [],
  panel: null,
  focus: { kind: 'overview' },
  customersVersion: 0,
  settings: defaultSettings(),
  lastSavedAt: 0,
  tutorialSeen: false,
}));

// ------------------------------------------------------------------ small helpers used everywhere
export const G = () => useGame.getState();
export const setG = (p: Partial<GameState> | ((s: GameState) => Partial<GameState>)) => useGame.setState(p as Partial<GameState>);

export function toast(text: string, tone: Toast['tone'] = 'info') {
  const t: Toast = { id: toastId++, text, tone, at: performance.now() };
  setG((s) => ({ toasts: [...s.toasts.slice(-4), t] }));
  setTimeout(() => setG((s) => ({ toasts: s.toasts.filter((x) => x.id !== t.id) })), 4200);
}

export function logTonight(text: string, tone: 'good' | 'bad' | 'info' = 'info') {
  setG((s) => ({ ledger: { ...s.ledger, log: [...s.ledger.log, { t: s.minute, text, tone }] } }));
}

export function hasFlag(f: string) {
  return G().flags.includes(f);
}

export function addFlags(fs: string[]) {
  setG((s) => ({ flags: Array.from(new Set([...s.flags, ...fs])) }));
}

export function hasUpgrade(id: string) {
  return G().upgrades.includes(id);
}

export const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
