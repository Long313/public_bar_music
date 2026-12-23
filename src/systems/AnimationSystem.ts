import type { ClipName, Expression } from '../types';

/** Clip metadata used by CharacterModel for blending, props and BPM sync. */
export const CLIP_INFO: Record<ClipName, { loop: boolean; prop?: string; bpmSync?: boolean; seated?: boolean }> = {
  Idle: { loop: true },
  Walk: { loop: true },
  Leave: { loop: true },
  SitDown: { loop: false, seated: true },
  StandUp: { loop: false, seated: true },
  SitIdle: { loop: true, seated: true },
  DrinkCoffee: { loop: true, prop: 'Prop_Cup', seated: true },
  Talk: { loop: true, seated: true },
  Laugh: { loop: true, seated: true },
  LookAround: { loop: true, seated: true },
  CheckPhone: { loop: true, prop: 'Prop_Phone', seated: true },
  HeadBob: { loop: true, bpmSync: true, seated: true },
  Dance: { loop: true, bpmSync: true },
  DJMix: { loop: true, bpmSync: true },
  DJTurnKnob: { loop: true },
  DJHeadphone: { loop: true, bpmSync: true },
  PourDrink: { loop: true, prop: 'Prop_Pitcher' },
  ShakeDrink: { loop: true, prop: 'Prop_Shaker' },
  CleanTable: { loop: true, prop: 'Prop_Rag' },
  Wave: { loop: true },
  Angry: { loop: true },
  Sleepy: { loop: true, seated: true },
  Ride: { loop: true, seated: true },
  PlayGuitar: { loop: true, prop: 'Prop_Guitar', bpmSync: true, seated: true },
  SitAngry: { loop: true, seated: true },
  DanceB: { loop: true, bpmSync: true },
  Cheer: { loop: true },
  StandDrink: { loop: true, prop: 'Prop_Cup' },
  WalkUmbrella: { loop: true, prop: 'Prop_Umbrella' },
  StandUmbrella: { loop: true, prop: 'Prop_Umbrella' },
  CarryTray: { loop: true, prop: 'Prop_Tray' },
  HoldTray: { loop: true, prop: 'Prop_Tray' },
  DanceSway: { loop: true, bpmSync: true },
  DanceTwist: { loop: true, bpmSync: true },
  DancePoint: { loop: true, bpmSync: true },
  DanceRobot: { loop: true, bpmSync: true },
  DanceClap: { loop: true, bpmSync: true },
  DanceRun: { loop: true, bpmSync: true },
};

export const PROP_NODES = ['Prop_Cup', 'Prop_Phone', 'Prop_Shaker', 'Prop_Rag', 'Prop_Pitcher', 'Prop_Guitar', 'Prop_Umbrella',
  'Prop_UmbrellaFrame', 'Prop_Tray', 'Prop_TrayCups'];
/** a prop can be split in several nodes (one per material): Prop_Umbrella + Prop_UmbrellaFrame */
export const propShown = (node: string, prop: string | undefined) => !!prop && node.startsWith(prop);

/** z beyond which the sidewalk is no longer covered by the shop awning */
export const OUTDOOR_Z = 0.9;

/** Outdoors in the rain, walking / waiting characters open an umbrella. */
export function rainClip(clip: ClipName, outdoors: boolean, rain: number): ClipName {
  if (!outdoors || rain < 0.22) return clip;
  if (clip === 'Walk' || clip === 'Leave') return 'WalkUmbrella';
  if (clip === 'Idle' || clip === 'LookAround') return 'StandUmbrella';
  return clip;
}

export const EXPRESSION_NODES: Record<Expression, { mouth: string; brow: string }> = {
  happy: { mouth: 'Mouth_Happy', brow: 'Brow_Neutral' },
  neutral: { mouth: 'Mouth_Neutral', brow: 'Brow_Neutral' },
  sad: { mouth: 'Mouth_Sad', brow: 'Brow_Sad' },
  angry: { mouth: 'Mouth_Sad', brow: 'Brow_Angry' },
};

/** Expression override while a clip plays (laughing opens the mouth etc.) */
export function expressionFor(clip: ClipName, mood: Expression): { mouth: string; brow: string } {
  if (clip === 'Laugh') return { mouth: 'Mouth_Open', brow: 'Brow_Neutral' };
  if (clip === 'Angry' || clip === 'SitAngry') return EXPRESSION_NODES.angry;
  if (clip === 'Talk' && mood !== 'angry') return { mouth: mood === 'sad' ? 'Mouth_Sad' : 'Mouth_Open', brow: EXPRESSION_NODES[mood].brow };
  return EXPRESSION_NODES[mood];
}

export const FADE = 0.35; // seconds of cross-fade between clips
