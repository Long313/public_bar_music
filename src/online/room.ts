/**
 * Online Lounge room state machine (pure: no sockets, the clock is passed in) — unit tested in tests/lounge-room.test.ts.
 * Authoritative for: who is in the room, positions/actions, chat, the song request queue + votes, the bartender
 * queue and the current track. The host (first player, or the oldest remaining one) is the DJ.
 */
import {
  ACTIONS, DRINK_SECONDS, LOOK_KEYS, LOUNGE_DRINK_IDS, MAX_CHAT, MAX_NAME, MAX_PLAYERS, TRACK_IDS, TRACK_SECONDS, TRACKS,
  LOUNGE_DRINKS, SPOTS, clampToFloor, cleanText,
  type ClientMsg, type MusicState, type OrderState, type PlayerState, type RequestState, type RoomSnapshot, type TrackId,
} from './protocol.ts';

const MAX_QUEUE = 24;
const MAX_LOG = 30;
const CHAT_SHOW_MS = 6000;
const MAX_MIX_BYTES = 6000;

interface Member extends PlayerState {
  joinedAt: number;
  lastChat: number;
  lastRequest: number;
  lastOrder: number;
}

export class Room {
  readonly code: string;
  private members = new Map<string, Member>();
  private queue: RequestState[] = [];
  private orders: OrderState[] = [];
  private log: { at: number; text: string }[] = [];
  private music: MusicState;
  private nextId = 1;

  constructor(code: string, now: number) {
    this.code = code;
    this.music = { track: 'midnight_lofi', startedAt: now, requestedBy: null, mix: null, mixRev: 0 };
  }

  get size() {
    return this.members.size;
  }

  has(id: string) {
    return this.members.has(id);
  }

  /** Returns an error string, or null when the player joined. */
  join(id: string, rawName: unknown, rawLook: unknown, now: number): string | null {
    if (this.members.size >= MAX_PLAYERS) return 'full';
    const name = cleanText(rawName, MAX_NAME);
    if (name.length < 1) return 'bad_name';
    const look = typeof rawLook === 'string' && LOOK_KEYS.includes(rawLook) ? rawLook : LOOK_KEYS[0];
    const spread = (this.members.size % 5) - 2;
    const host = this.members.size === 0;
    this.members.set(id, {
      id, name, look, x: SPOTS.door.x + spread * 0.5, z: SPOTS.door.z, action: 'idle', drink: null, chat: null, host,
      joinedAt: now, lastChat: 0, lastRequest: 0, lastOrder: 0,
    });
    this.say(now, host ? `${name} mở phòng và làm DJ.` : `${name} vừa vào quán.`);
    return null;
  }

  leave(id: string, now: number) {
    const m = this.members.get(id);
    if (!m) return;
    this.members.delete(id);
    this.queue = this.queue.filter((r) => r.by !== id).map((r) => ({ ...r, votes: r.votes.filter((v) => v !== id) }));
    this.orders = this.orders.filter((o) => o.by !== id);
    this.say(now, `${m.name} đã về.`);
    if (m.host) {
      const next = [...this.members.values()].sort((a, b) => a.joinedAt - b.joinedAt)[0];
      if (next) {
        next.host = true;
        this.say(now, `${next.name} giờ là DJ.`);
      }
    }
  }

  /** Applies one client message. Returns an error code for the sender, or null. */
  handle(id: string, msg: ClientMsg, now: number): string | null {
    const m = this.members.get(id);
    if (!m) return 'bad_msg';
    switch (msg.t) {
      case 'move': {
        const p = clampToFloor(Number(msg.x), Number(msg.z));
        m.x = p.x;
        m.z = p.z;
        return null;
      }
      case 'action':
        if (!ACTIONS.includes(msg.action)) return 'bad_msg';
        m.action = msg.action;
        return null;
      case 'chat': {
        const text = cleanText(msg.text, MAX_CHAT);
        if (!text) return null;
        if (now - m.lastChat < 800) return 'rate';
        m.lastChat = now;
        m.chat = { text, at: now };
        this.say(now, `${m.name}: ${text}`);
        return null;
      }
      case 'request': {
        if (!TRACK_IDS.includes(msg.track)) return 'bad_msg';
        if (now - m.lastRequest < 3000) return 'rate';
        if (this.queue.some((r) => r.by === id)) return 'rate'; // one open request per player
        if (this.queue.length >= MAX_QUEUE) return 'rate';
        m.lastRequest = now;
        const same = this.queue.find((r) => r.track === msg.track);
        if (same) {
          if (!same.votes.includes(id)) same.votes.push(id);
          this.say(now, `${m.name} cũng muốn nghe ${trackName(msg.track)}.`);
          return null;
        }
        this.queue.push({ id: this.nextId++, track: msg.track, by: id, byName: m.name, votes: [id], at: now });
        this.say(now, `${m.name} yêu cầu: ${trackName(msg.track)}.`);
        return null;
      }
      case 'vote': {
        const r = this.queue.find((q) => q.id === msg.id);
        if (!r) return null;
        if (r.votes.includes(id)) r.votes = r.votes.filter((v) => v !== id);
        else r.votes.push(id);
        return null;
      }
      case 'order': {
        if (!LOUNGE_DRINK_IDS.includes(msg.drink)) return 'bad_msg';
        if (now - m.lastOrder < 1500) return 'rate';
        if (this.orders.some((o) => o.by === id && o.state !== 'served')) return 'rate';
        m.lastOrder = now;
        this.orders.push({ id: this.nextId++, by: id, byName: m.name, drink: msg.drink, state: 'queued', doneAt: 0 });
        this.say(now, `${m.name} gọi ${drinkName(msg.drink)}.`);
        return null;
      }
      case 'host_play': {
        if (!m.host) return 'bad_msg';
        const r = this.queue.find((q) => q.id === msg.id);
        if (r) this.play(r, now);
        return null;
      }
      case 'host_track': {
        if (!m.host) return 'bad_msg';
        if (!TRACK_IDS.includes(msg.track)) return 'bad_msg';
        this.music = { track: msg.track, startedAt: now, requestedBy: null, mix: null, mixRev: this.music.mixRev + 1 };
        this.say(now, `▶ DJ ${m.name} đặt đĩa: ${trackName(msg.track)}.`);
        return null;
      }
      case 'host_skip': {
        if (!m.host) return 'bad_msg';
        this.advance(now, true);
        return null;
      }
      case 'host_mix': {
        if (!m.host) return 'bad_msg';
        if (JSON.stringify(msg.mix ?? null).length > MAX_MIX_BYTES) return 'bad_msg';
        this.music.mix = msg.mix;
        this.music.mixRev++;
        return null;
      }
      default:
        return null;
    }
  }

  /** Advances timers: bartender work, auto-DJ, chat bubbles. */
  tick(now: number) {
    // bartender: one drink at a time, in order
    const making = this.orders.find((o) => o.state === 'making');
    if (making && now >= making.doneAt) {
      making.state = 'served';
      const p = this.members.get(making.by);
      if (p) p.drink = making.drink;
      this.say(now, `Vy: ${drinkName(making.drink)} của ${making.byName} xong rồi nè!`);
    }
    if (!this.orders.some((o) => o.state === 'making')) {
      const next = this.orders.find((o) => o.state === 'queued');
      if (next) {
        next.state = 'making';
        next.doneAt = now + DRINK_SECONDS * 1000;
      }
    }
    // keep only the latest served orders for display
    const served = this.orders.filter((o) => o.state === 'served');
    if (served.length > 6) this.orders = this.orders.filter((o) => o.state !== 'served' || served.slice(-6).includes(o));
    // auto-DJ
    if (now - this.music.startedAt >= TRACK_SECONDS * 1000) this.advance(now, false);
    for (const p of this.members.values()) if (p.chat && now - p.chat.at > CHAT_SHOW_MS) p.chat = null;
  }

  snapshot(now: number): RoomSnapshot {
    return {
      code: this.code,
      now,
      players: [...this.members.values()].map(({ joinedAt: _j, lastChat: _c, lastRequest: _r, lastOrder: _o, ...p }) => p),
      queue: [...this.queue].sort(byVotes),
      orders: this.orders.map((o) => ({ ...o })),
      music: { ...this.music },
      log: this.log.slice(-MAX_LOG),
    };
  }

  private play(r: RequestState, now: number) {
    this.queue = this.queue.filter((q) => q.id !== r.id);
    this.music = { track: r.track, startedAt: now, requestedBy: r.byName, mix: null, mixRev: this.music.mixRev + 1 };
    this.say(now, `▶ Đang phát ${trackName(r.track)} (yêu cầu của ${r.byName}).`);
  }

  private advance(now: number, skipped: boolean) {
    const top = [...this.queue].sort(byVotes)[0];
    if (top) this.play(top, now);
    else if (skipped) {
      // nothing requested: rotate to the next record of the crate
      const i = TRACK_IDS.indexOf(this.music.track);
      const track = TRACK_IDS[(i + 1) % TRACK_IDS.length];
      this.music = { track, startedAt: now, requestedBy: null, mix: null, mixRev: this.music.mixRev + 1 };
      this.say(now, `▶ DJ đổi đĩa: ${trackName(track)}.`);
    } else this.music = { ...this.music, startedAt: now }; // keep the current record spinning
  }

  private say(now: number, text: string) {
    this.log.push({ at: now, text });
    if (this.log.length > MAX_LOG * 2) this.log = this.log.slice(-MAX_LOG);
  }
}

function byVotes(a: RequestState, b: RequestState) {
  return b.votes.length - a.votes.length || a.at - b.at;
}

export function trackName(id: TrackId) {
  return TRACKS.find((t) => t.id === id)?.name ?? id;
}

function drinkName(id: string) {
  return LOUNGE_DRINKS.find((d) => d.id === id)?.name ?? id;
}
