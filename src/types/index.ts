// ---------------------------------------------------------------------------------------------
// Shared game types
// ---------------------------------------------------------------------------------------------

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Thứ Hai ... 6 = Chủ Nhật

export type Genre = 'lofi' | 'ambient' | 'bass' | 'vinyl' | 'experimental' | 'acoustic' | 'commercial';

export type DrinkId =
  | 'den_da'
  | 'sua_da'
  | 'bac_xiu'
  | 'cold_brew'
  | 'tra_dao'
  | 'tra_chanh'
  | 'soda_chanh'
  | 'freq_zero';

export type Expression = 'happy' | 'neutral' | 'sad' | 'angry';

export type ClipName =
  | 'Idle' | 'Walk' | 'SitDown' | 'SitIdle' | 'StandUp' | 'DrinkCoffee' | 'Talk' | 'Laugh' | 'LookAround'
  | 'CheckPhone' | 'HeadBob' | 'Dance' | 'DJMix' | 'DJTurnKnob' | 'DJHeadphone' | 'PourDrink' | 'ShakeDrink'
  | 'CleanTable' | 'Wave' | 'Leave' | 'Angry' | 'Sleepy' | 'Ride' | 'PlayGuitar' | 'SitAngry'
  | 'DanceB' | 'Cheer' | 'StandDrink' | 'WalkUmbrella' | 'StandUmbrella' | 'CarryTray' | 'HoldTray'
  | 'DanceSway' | 'DanceTwist' | 'DancePoint' | 'DanceRobot' | 'DanceClap' | 'DanceRun';

export interface Appearance {
  hair: string | null; // node name e.g. Hair_Short
  hat?: string | null; // Hat_Cap, Hat_Helmet
  torso: 'Tee' | 'Over' | 'Shirt';
  longSleeves?: boolean;
  acc?: string[]; // Acc_* nodes
  colors: {
    skin: string;
    shirt: string;
    pants: string;
    shoes: string;
    hair: string;
    acc?: string;
    acc2?: string;
    /** umbrella canopy / poncho / hood */
    rain?: string;
  };
}

export interface CharacterDef {
  id: string;
  name: string;
  job: string;
  personality: string;
  favoriteDrink: DrinkId;
  favoriteGenres: Genre[];
  loudnessPref: number; // 0..1 preferred loudness
  sugarPref: [number, number]; // preferred sugar % range
  schedule: Weekday[]; // days they may show up
  chance: number; // probability to show on a scheduled day
  arrival: [number, number]; // game minute window
  appearance: Appearance;
  bio: string;
  regular: boolean;
  arc?: string;
  noiseSensitivity: number; // 0..1
}

export type CustomerState =
  | 'arriving'
  | 'queue'
  | 'toSeat'
  | 'sittingDown'
  | 'seated'
  | 'standingUp'
  | 'leaving'
  | 'gone'
  | 'takeaway'
  | 'npc';

export interface Vec2 {
  x: number;
  z: number;
}

export interface Customer {
  uid: number;
  defId: string; // character id or 'walkin'
  name: string;
  appearanceKey: string;
  state: CustomerState;
  seat: number;
  pos: Vec2;
  y: number;
  yaw: number;
  path: Vec2[];
  patience: number; // 0..100
  satisfaction: number; // 0..100
  order: DrinkId | null;
  orderAt: number; // game minute ordered
  waitingDrink: boolean;
  drinkLeft: number; // 0..1 how much is left
  drinks: number;
  spent: number;
  stayUntil: number;
  mood: Expression;
  clip: ClipName;
  clipTimer: number;
  dialogueId: string | null;
  talked: boolean;
  prefGenres: Genre[];
  loudnessPref: number;
  sugarPref: [number, number];
  noiseSensitivity: number;
  arrivedAt: number;
  leaveReason?: string;
  onBike?: boolean;
  isNeighbor?: boolean;
}

export interface Recipe {
  id: DrinkId;
  name: string;
  price: number;
  glass: GlassType;
  ingredients: Ingredient[];
  ice: number; // 0..3
  sugar: [number, number];
  mix: 'stir' | 'shake' | 'none';
  garnish: Garnish;
  desc: string;
  color: string;
  baseTime: number; // seconds to quick-craft
}

export type GlassType = 'thuy_tinh' | 'nhua' | 'ly_cao';
export type Ingredient = 'ca_phe' | 'sua_dac' | 'sua_tuoi' | 'cold_brew' | 'tra' | 'dao' | 'chanh' | 'soda' | 'siro' | 'bac_ha';
export type Garnish = 'none' | 'lat_chanh' | 'lat_dao' | 'la_bac_ha' | 'ong_hut';
export type StockKey = 'ca_phe' | 'sua' | 'da' | 'tra' | 'trai_cay' | 'soda' | 'siro' | 'ly';

export interface Inventory {
  ca_phe: number;
  sua: number;
  da: number;
  tra: number;
  trai_cay: number;
  soda: number;
  siro: number;
  ly: number;
}

export interface DayTheme {
  day: Weekday;
  name: string;
  vn: string;
  desc: string;
  spawnRate: number; // customers / game hour baseline
  genreBias: Partial<Record<Genre, number>>;
  revenueMult: number;
  noiseSensitivity: number; // multiplier for heat gain
  eventWeights: Record<string, number>;
  suggestedPreset: string;
}

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
  effect: string;
  price: number;
  node: string; // UPGRADE_* node in environment.glb
  hides?: string[];
  icon: string;
}

export interface SetupState {
  doorOpen: number; // 0 closed .. 1 fully open
  neon: boolean;
  fans: boolean;
  speakers: boolean;
  record: string | null;
  coffeePrepped: number; // pre-brewed servings
  disco: boolean;
}

export interface DayLedger {
  revenue: number;
  tips: number;
  customers: number;
  served: number;
  leftAngry: number;
  expenses: { label: string; amount: number }[];
  satisfactionSum: number;
  satisfactionCount: number;
  commercialMinutes: number;
  identityMinutes: number;
  maxHeat: number;
  complaints: number;
  log: { t: number; text: string; tone?: 'good' | 'bad' | 'info' }[];
  closedEarly: boolean;
  bestDrink?: string;
  /** number of expense lines when the books were closed; later lines are purchases made on the report screen */
  closedAt?: number;
}

export interface Relationship {
  affinity: number; // -100..100
  visits: number;
  lastVisitDay: number;
  memories: string[];
}

export interface Settings {
  graphics: 'low' | 'medium' | 'high';
  masterVolume: number;
  showFps: boolean;
  uiHidden: boolean;
  language: 'vi';
  seasonLength: 7 | 28;
  reducedMotion: boolean;
  autoRestock: boolean;
}

export type Phase = 'menu' | 'playing' | 'report' | 'ending' | 'freemix' | 'credits' | 'online';

export type PanelId = null | 'mixer' | 'bar' | 'customers' | 'journal' | 'upgrades' | 'pause' | 'settings' | 'records' | 'stock';

export interface ActiveEvent {
  id: string;
  title: string;
  desc: string;
  startedAt: number;
  endsAt: number; // game minute
  countdown?: number; // real seconds (patrol)
  choices?: { id: string; label: string; hint?: string }[];
  resolved?: boolean;
  data?: Record<string, number | string | boolean>;
}

export interface DialogueChoice {
  text: string;
  kind?: 'ask' | 'music' | 'treat' | 'topic' | 'other';
  next?: string | null;
  effects?: DialogueEffects;
  requires?: { money?: number; flag?: string };
}

export interface DialogueEffects {
  affinity?: number;
  flags?: string[];
  unflags?: string[];
  vibe?: number;
  heat?: number;
  money?: number;
  reputation?: number;
  memory?: string;
  preset?: string;
  treat?: boolean;
  satisfaction?: number;
}

export interface DialogueNode {
  speaker: string; // character id or 'long' or 'narrator'
  text: string;
  expression?: Expression;
  choices?: DialogueChoice[];
  next?: string | null;
  effects?: DialogueEffects;
}

export interface DialogueDef {
  id: string;
  character: string;
  title: string;
  arc?: string;
  arcStep?: number;
  secret?: boolean;
  priority?: number;
  conditions?: {
    minDay?: number;
    maxDay?: number;
    weekdays?: Weekday[];
    minAffinity?: number;
    flags?: string[];
    notFlags?: string[];
    after?: number; // game minute
    before?: number;
    rain?: boolean;
    genre?: Genre;
    upgrade?: string;
    seen?: string[];
  };
  start: string;
  nodes: Record<string, DialogueNode>;
}

export interface ActiveDialogue {
  defId: string;
  nodeId: string;
  customerUid: number | null;
  characterId: string;
}

export interface Toast {
  id: number;
  text: string;
  tone: 'good' | 'bad' | 'info';
  at: number;
}

export interface EndingId {
  id: 'hoa_tan' | 'dong_cua' | 'tan_so_0';
}
