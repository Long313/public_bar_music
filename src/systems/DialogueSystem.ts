import type { DialogueDef, DialogueEffects, DialogueNode, DialogueChoice } from '../types';
import linh from '../data/dialogue/linh.json';
import nam from '../data/dialogue/nam.json';
import tu from '../data/dialogue/tu.json';
import regulars from '../data/dialogue/regulars.json';
import guests from '../data/dialogue/guests.json';
import secrets from '../data/dialogue/secrets.json';
import { G, setG, clamp, addFlags, toast, logTonight } from '../stores/gameStore';
import { weekdayOf } from '../data/world';
import { sim } from '../gameplay/sim';
import { CHARACTER_MAP } from '../data/characters';
import { RECIPE_MAP } from '../data/menu';
import { MixerController } from '../audio/MixerController';
import { AudioEngine } from '../audio/AudioEngine';

/** Compact authoring format used by the JSON files (compiled to a node graph at load). */
interface AuthoredChoice {
  text: string;
  reply?: string[];
  effects?: DialogueEffects;
}
interface Authored {
  id: string;
  character: string;
  title: string;
  arc?: string;
  arcStep?: number;
  secret?: boolean;
  priority?: number;
  conditions?: DialogueDef['conditions'];
  expression?: DialogueNode['expression'];
  lines?: string[];
  choices?: Partial<Record<'ask' | 'music' | 'treat' | 'topic', AuthoredChoice>>;
  start?: string;
  nodes?: Record<string, DialogueNode>;
}

const KIND_LABEL: Record<string, string> = { ask: 'Hỏi thêm', music: 'Im lặng & đổi nhạc', treat: 'Mời một ly', topic: 'Chuyển chủ đề' };

function speakerOf(line: string, who: string): { speaker: string; text: string } {
  if (line.startsWith('L:')) return { speaker: 'long', text: line.slice(2) };
  if (line.startsWith('*')) return { speaker: 'narrator', text: line.slice(1) };
  return { speaker: who, text: line };
}

export function compileDialogue(a: Authored): DialogueDef {
  if (a.nodes && a.start) return a as DialogueDef;
  const nodes: Record<string, DialogueNode> = {};
  const lines = a.lines ?? [];
  lines.forEach((ln, i) => {
    const { speaker, text } = speakerOf(ln, a.character);
    nodes[`l${i}`] = { speaker, text, expression: a.expression, next: i < lines.length - 1 ? `l${i + 1}` : null };
  });
  const last = nodes[`l${lines.length - 1}`];
  const choices: DialogueChoice[] = [];
  for (const kind of ['ask', 'music', 'treat', 'topic'] as const) {
    const c = a.choices?.[kind];
    if (!c) continue;
    const reply = c.reply ?? [];
    reply.forEach((ln, i) => {
      const { speaker, text } = speakerOf(ln, a.character);
      nodes[`${kind}_${i}`] = { speaker, text, next: i < reply.length - 1 ? `${kind}_${i + 1}` : null };
    });
    choices.push({ text: `${KIND_LABEL[kind]} — ${c.text}`, kind: kind === 'topic' ? 'topic' : kind, next: reply.length ? `${kind}_0` : null, effects: c.effects });
  }
  if (last && choices.length) {
    last.choices = choices;
    last.next = null;
  }
  return {
    id: a.id, character: a.character, title: a.title, arc: a.arc, arcStep: a.arcStep, secret: a.secret, priority: a.priority,
    conditions: a.conditions, start: 'l0', nodes,
  };
}

export const DIALOGUES: DialogueDef[] = ([...linh, ...nam, ...tu, ...regulars, ...guests, ...secrets] as Authored[]).map(compileDialogue);
export const DIALOGUE_MAP: Record<string, DialogueDef> = Object.fromEntries(DIALOGUES.map((d) => [d.id, d]));

const seenTonight = new Set<string>();

export const DialogueSystem = {
  resetNight() {
    seenTonight.clear();
  },

  conditionsMet(d: DialogueDef): boolean {
    const s = G();
    const c = d.conditions ?? {};
    const rel = s.relationships[d.character];
    if (c.minDay && s.day < c.minDay) return false;
    if (c.maxDay && s.day > c.maxDay) return false;
    if (c.weekdays && !c.weekdays.includes(weekdayOf(s.day))) return false;
    if (c.minAffinity !== undefined && (rel?.affinity ?? 0) < c.minAffinity) return false;
    if (c.flags && !c.flags.every((f) => s.flags.includes(f))) return false;
    if (c.notFlags && c.notFlags.some((f) => s.flags.includes(f))) return false;
    if (c.after !== undefined && s.minute < c.after) return false;
    if (c.before !== undefined && s.minute > c.before) return false;
    if (c.rain !== undefined && (s.weather.rain > 0.15) !== c.rain) return false;
    if (c.genre && sim.analysis.dominant !== c.genre && sim.analysis.profile[c.genre] < 0.45) return false;
    if (c.upgrade && !s.upgrades.includes(c.upgrade)) return false;
    if (c.seen && !c.seen.every((id) => s.dialogueHistory.includes(id))) return false;
    return true;
  },

  findFor(characterId: string): string | null {
    const s = G();
    const isWalkin = characterId === 'walkin';
    if (isWalkin && Math.random() > 0.3) return null;
    const pool = DIALOGUES.filter((d) => d.character === characterId)
      .filter((d) => (isWalkin ? !seenTonight.has(d.id) : !s.dialogueHistory.includes(d.id)))
      .filter((d) => this.conditionsMet(d))
      .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || (a.arcStep ?? 0) - (b.arcStep ?? 0));
    if (!pool.length) return null;
    if (isWalkin) return pool[Math.floor(Math.random() * pool.length)].id;
    return pool[0].id;
  },

  start(defId: string, customerUid: number | null) {
    const d = DIALOGUE_MAP[defId];
    if (!d) return;
    seenTonight.add(defId);
    setG({
      activeDialogue: { defId, nodeId: d.start, customerUid, characterId: d.character },
      panel: null,
      focus: customerUid !== null ? { kind: 'customer', uid: customerUid } : d.character === 'kai' ? { kind: 'dj' } : { kind: 'overview' },
    });
    const c = customerUid !== null ? sim.customers.find((x) => x.uid === customerUid) : null;
    if (c) {
      c.clip = 'Talk';
      c.clipTimer = 999;
    }
    AudioEngine.sfxPlay('page');
  },

  current(): { def: DialogueDef; node: DialogueNode } | null {
    const a = G().activeDialogue;
    if (!a) return null;
    const def = DIALOGUE_MAP[a.defId];
    const node = def?.nodes[a.nodeId];
    return def && node ? { def, node } : null;
  },

  advance() {
    const cur = this.current();
    if (!cur) return;
    if (cur.node.choices?.length) return;
    if (cur.node.effects) this.apply(cur.node.effects, cur.def);
    if (cur.node.next) setG((s) => ({ activeDialogue: s.activeDialogue ? { ...s.activeDialogue, nodeId: cur.node.next! } : null }));
    else this.finish();
    AudioEngine.sfxPlay('click');
  },

  choose(i: number) {
    const cur = this.current();
    if (!cur?.node.choices) return;
    const ch = cur.node.choices[i];
    if (!ch) return;
    if (ch.effects) this.apply(ch.effects, cur.def);
    if (ch.next) setG((s) => ({ activeDialogue: s.activeDialogue ? { ...s.activeDialogue, nodeId: ch.next! } : null }));
    else this.finish();
    AudioEngine.sfxPlay('click');
  },

  finish() {
    const a = G().activeDialogue;
    if (!a) return;
    const def = DIALOGUE_MAP[a.defId];
    if (def.character !== 'walkin') setG((s) => ({ dialogueHistory: Array.from(new Set([...s.dialogueHistory, a.defId])) }));
    const c = a.customerUid !== null ? sim.customers.find((x) => x.uid === a.customerUid) : null;
    if (c) {
      c.talked = true;
      c.dialogueId = null;
      c.clipTimer = 0;
      // allow another story beat later the same night
      setTimeout(() => { if (c.state === 'seated') c.talked = false; }, 45000);
    }
    if (def.secret) toast(`Mở khóa hội thoại bí mật: ${def.title.replace('🔒 ', '')}`, 'good');
    logTonight(`Trò chuyện với ${CHARACTER_MAP[def.character]?.name ?? 'khách'}: “${def.title.replace('🔒 ', '')}”`, 'good');
    setG({ activeDialogue: null, focus: { kind: 'overview' } });
  },

  apply(e: DialogueEffects, def: DialogueDef) {
    const s = G();
    const who = def.character;
    const a = s.activeDialogue;
    const c = a?.customerUid != null ? sim.customers.find((x) => x.uid === a.customerUid) : null;
    if (e.affinity) {
      const rel = s.relationships[who];
      if (rel) setG((st) => ({ relationships: { ...st.relationships, [who]: { ...rel, affinity: clamp(rel.affinity + e.affinity!, -100, 100) } } }));
    }
    if (e.memory) {
      const rel = G().relationships[who];
      if (rel && !rel.memories.includes(e.memory)) setG((st) => ({ relationships: { ...st.relationships, [who]: { ...rel, memories: [...rel.memories, e.memory!] } } }));
    }
    if (e.flags) addFlags(e.flags);
    if (e.unflags) setG((st) => ({ flags: st.flags.filter((f) => !e.unflags!.includes(f)) }));
    if (e.vibe) {
      sim.tempVibe += e.vibe;
      setG((st) => ({ vibe: clamp(st.vibe + e.vibe! * 0.5) }));
    }
    if (e.heat) setG((st) => ({ heat: clamp(st.heat + e.heat!) }));
    if (e.money) setG((st) => ({ money: st.money + e.money! }));
    if (e.reputation) setG((st) => ({ reputation: clamp(st.reputation + e.reputation!) }));
    if (e.preset) MixerController.applyPreset(e.preset);
    if (e.treat) {
      const fav = CHARACTER_MAP[who]?.favoriteDrink ?? 'sua_da';
      const cost = Math.round(RECIPE_MAP[fav].price * 0.35);
      setG((st) => ({ money: st.money - cost, ledger: { ...st.ledger, expenses: [...st.ledger.expenses, { label: `Mời ${CHARACTER_MAP[who]?.name ?? 'khách'} một ly`, amount: cost }] } }));
      if (c) {
        c.satisfaction = clamp(c.satisfaction + 10);
        c.drinkLeft = 1;
        if (c.waitingDrink) {
          c.waitingDrink = false;
          setG((st) => ({ orders: st.orders.filter((o) => o.uid !== c.uid) }));
        }
      }
    }
    if (e.satisfaction && c) c.satisfaction = clamp(c.satisfaction + e.satisfaction);
  },

  stats() {
    const s = G();
    const secretsAll = DIALOGUES.filter((d) => d.secret);
    return {
      total: DIALOGUES.length,
      seen: s.dialogueHistory.length,
      secrets: secretsAll.length,
      secretsSeen: secretsAll.filter((d) => s.dialogueHistory.includes(d.id)).length,
    };
  },
};
