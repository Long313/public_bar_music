/**
 * Online Lounge room state machine (pure: no sockets, the clock is passed in) — unit tested in tests/lounge-room.test.ts.
 * Authoritative for: who is in the room, positions/actions, chat, the song request queue + votes, the bartender
 * queue and the current track. The host (first player, or the oldest remaining one) is the DJ.
 */
import {
  ACTIONS, DRINK_SECONDS, LOUNGE_DRINK_IDS, LOUNGE_SEATS, MAX_SEED, WAITER_HOME, WAITER_SPEED, isLook, routeVia, MAX_CHAT, MAX_NAME, MAX_PLAYERS, TRACK_IDS, TRACK_SECONDS, TRACKS,
  LOUNGE_DRINKS, SPOTS, YT_MAX_SECONDS, YT_MAX_TITLE, clampToFloor, cleanText, isYtId,
  type ClientMsg, type MusicState, type OrderState, type PlayerState, type RequestState, type RoomSnapshot, type TrackId, type WaiterState, type YtSong,
} from './protocol.ts';

const MAX_QUEUE = 24;
const MAX_LOG = 30;
const CHAT_SHOW_MS = 6000;
const MAX_MIX_BYTES = 6000;
/** extra time a video gets past its reported length (buffering, ads) before the room moves on without the host */
const YT_GRACE_MS = 8000;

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
  private waiter: WaiterState & { path: { x: number; z: number }[]; pause: number } = {
    x: WAITER_HOME.x, z: WAITER_HOME.z, carrying: null, to: null, path: [], pause: 0,
  };
  private lastTick = 0;

  constructor(code: string, now: number) {
    this.code = code;
    this.music = { track: 'midnight_lofi', yt: null, seconds: TRACK_SECONDS, startedAt: now, requestedBy: null, mix: null, mixRev: 0 };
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
    const look = this.uniqueLook(isLook(rawLook) ? rawLook : `g:${id.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) || 'x'}`);
    const spread = (this.members.size % 5) - 2;
    const host = this.members.size === 0;
    this.members.set(id, {
      id, name, look, x: SPOTS.arrive.x + spread * 0.55, z: SPOTS.arrive.z, action: 'idle', drink: null, seat: -1, chat: null, host,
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
        m.seat = -1;
        if (m.action === 'sit') m.action = 'idle';
        return null;
      }
      case 'action': {
        if (!ACTIONS.includes(msg.action)) return 'bad_msg';
        if (msg.action === 'sit') {
          if (m.seat >= 0) return null;
          const taken = new Set([...this.members.values()].map((o) => o.seat));
          let best = -1;
          let bd = Infinity;
          LOUNGE_SEATS.forEach((st, i) => {
            const d = (st.x - m.x) ** 2 + (st.z - m.z) ** 2;
            if (!taken.has(i) && d < bd) {
              bd = d;
              best = i;
            }
          });
          if (best < 0) return 'rate'; // every stool is taken
          m.seat = best;
          m.x = LOUNGE_SEATS[best].x;
          m.z = LOUNGE_SEATS[best].z;
        } else if (m.seat >= 0) {
          // stand up next to the stool, towards the dance floor
          m.seat = -1;
          const p = clampToFloor(m.x, m.z);
          m.x = p.x;
          m.z = p.z;
        }
        m.action = msg.action;
        return null;
      }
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
        this.queue.push({ id: this.nextId++, track: msg.track, yt: null, by: id, byName: m.name, votes: [id], at: now });
        this.say(now, `${m.name} yêu cầu: ${trackName(msg.track)}.`);
        return null;
      }
      case 'request_yt': {
        if (!isYtId(msg.id)) return 'bad_msg';
        if (now - m.lastRequest < 3000) return 'rate';
        if (this.queue.some((r) => r.by === id)) return 'rate';
        if (this.queue.length >= MAX_QUEUE) return 'rate';
        m.lastRequest = now;
        const same = this.queue.find((r) => r.yt?.id === msg.id);
        if (same) {
          if (!same.votes.includes(id)) same.votes.push(id);
          this.say(now, `${m.name} cũng muốn nghe ${same.yt!.title}.`);
          return null;
        }
        const yt: YtSong = { id: msg.id, title: cleanText(msg.title, YT_MAX_TITLE) || fallbackTitle(msg.id) };
        this.queue.push({ id: this.nextId++, track: null, yt, by: id, byName: m.name, votes: [id], at: now });
        this.say(now, `${m.name} yêu cầu YouTube: ${yt.title}.`);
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
        this.setRecord(msg.track, now);
        this.say(now, `▶ DJ ${m.name} đặt đĩa: ${trackName(msg.track)}.`);
        return null;
      }
      case 'host_yt_play': {
        if (!m.host) return 'bad_msg';
        if (!isYtId(msg.id)) return 'bad_msg';
        const queued = this.queue.find((r) => r.yt?.id === msg.id);
        const yt: YtSong = queued?.yt ?? { id: msg.id, title: cleanText(msg.title, YT_MAX_TITLE) || fallbackTitle(msg.id) };
        this.play(queued ?? { id: 0, track: null, yt, by: id, byName: m.name, votes: [], at: now }, now);
        if (!queued) this.music.requestedBy = null;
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
      case 'host_yt': {
        if (!m.host) return 'bad_msg';
        const cur = this.music.yt;
        if (!cur || cur.id !== msg.id) return null; // stale report about a previous video
        if (msg.error) {
          this.say(now, `Video "${cur.title}" không cho phát nhúng — bỏ qua.`);
          this.advance(now, false);
          return null;
        }
        if (msg.ended) {
          this.advance(now, false);
          return null;
        }
        const sec = Number(msg.seconds);
        if (Number.isFinite(sec) && sec > 0) this.music.seconds = Math.min(YT_MAX_SECONDS, Math.ceil(sec));
        const title = cleanText(msg.title, YT_MAX_TITLE);
        if (title && cur.title === fallbackTitle(cur.id)) this.music.yt = { ...cur, title };
        return null;
      }
      default:
        return null;
    }
  }

  /** Advances timers: bartender work, the waiter's walk, auto-DJ, chat bubbles. */
  tick(now: number) {
    const dt = this.lastTick ? Math.min(0.5, Math.max(0, (now - this.lastTick) / 1000)) : 0;
    this.lastTick = now;
    // bartender: one drink at a time, in order; finished drinks wait on the counter for the waiter
    const making = this.orders.find((o) => o.state === 'making');
    if (making && now >= making.doneAt) {
      making.state = 'ready';
      this.say(now, `Vy: ${drinkName(making.drink)} của ${making.byName} xong — Tú mang ra nè!`);
    }
    if (!this.orders.some((o) => o.state === 'making')) {
      const next = this.orders.find((o) => o.state === 'queued');
      if (next) {
        next.state = 'making';
        next.doneAt = now + DRINK_SECONDS * 1000;
      }
    }
    this.stepWaiter(dt, now);
    // keep only the latest served orders for display
    const served = this.orders.filter((o) => o.state === 'served');
    if (served.length > 6) this.orders = this.orders.filter((o) => o.state !== 'served' || served.slice(-6).includes(o));
    // auto-DJ
    if (now - this.music.startedAt >= this.music.seconds * 1000 + (this.music.yt ? YT_GRACE_MS : 0)) this.advance(now, false);
    for (const p of this.members.values()) if (p.chat && now - p.chat.at > CHAT_SHOW_MS) p.chat = null;
  }

  snapshot(now: number): RoomSnapshot {
    return {
      code: this.code,
      now,
      players: [...this.members.values()].map(({ joinedAt: _j, lastChat: _c, lastRequest: _r, lastOrder: _o, ...p }) => p),
      waiter: { x: round2(this.waiter.x), z: round2(this.waiter.z), carrying: this.waiter.carrying, to: this.waiter.to },
      queue: [...this.queue].sort(byVotes),
      orders: this.orders.map((o) => ({ ...o })),
      music: { ...this.music },
      log: this.log.slice(-MAX_LOG),
    };
  }

  /** Two guests never share a look: bump the seed until it is free. */
  private uniqueLook(look: string) {
    const used = new Set([...this.members.values()].map((m) => m.look));
    let out = look;
    for (let n = 2; used.has(out); n++) out = `${look.slice(0, 2 + MAX_SEED - String(n).length)}${n}`;
    return out;
  }

  /** Tú: picks a ready drink up at the end of the counter, walks it to the guest (wherever they went), comes back. */
  private stepWaiter(dt: number, now: number) {
    const w = this.waiter;
    if (w.carrying !== null) {
      const o = this.orders.find((x) => x.id === w.carrying);
      const p = o ? this.members.get(o.by) : undefined;
      if (!o || !p) {
        w.carrying = null;
        w.to = null;
        w.path = routeVia(w, WAITER_HOME);
      } else {
        // stop half a metre in front of the guest
        const dx = w.x - p.x;
        const dz = w.z - p.z;
        const d = Math.hypot(dx, dz) || 1;
        const goal = { x: p.x + (dx / d) * 0.5, z: p.z + (dz / d) * 0.5 };
        const last = w.path[w.path.length - 1];
        if (!last || Math.hypot(last.x - goal.x, last.z - goal.z) > 0.35) w.path = routeVia(w, goal);
        if (this.walkWaiter(dt) && Math.hypot(w.x - p.x, w.z - p.z) < 0.9) {
          o.state = 'served';
          p.drink = o.drink;
          this.say(now, `Tú: ${drinkName(o.drink)} của ${o.byName} đây ạ!`);
          w.carrying = null;
          w.pause = 1.2;
        }
      }
      return;
    }
    if (w.pause > 0) {
      w.pause -= dt;
      return;
    }
    w.to = null;
    if (w.path.length) {
      this.walkWaiter(dt);
      return;
    }
    const home = Math.hypot(w.x - WAITER_HOME.x, w.z - WAITER_HOME.z) < 0.01;
    const ready = this.orders.find((o) => o.state === 'ready');
    if (ready && home) {
      ready.state = 'delivering';
      w.carrying = ready.id;
      w.to = ready.by;
      return;
    }
    if (!home) w.path = routeVia(w, WAITER_HOME);
  }

  /** Moves the waiter along its path; true once the path is done. */
  private walkWaiter(dt: number) {
    const w = this.waiter;
    let step = WAITER_SPEED * dt;
    while (step > 0 && w.path.length) {
      const t = w.path[0];
      const d = Math.hypot(t.x - w.x, t.z - w.z);
      if (d <= step) {
        w.x = t.x;
        w.z = t.z;
        w.path.shift();
        step -= d;
      } else {
        w.x += ((t.x - w.x) / d) * step;
        w.z += ((t.z - w.z) / d) * step;
        step = 0;
      }
    }
    return w.path.length === 0;
  }

  private play(r: RequestState, now: number) {
    this.queue = this.queue.filter((q) => q.id !== r.id);
    if (r.yt) {
      // the crate record stays as the scene/mixer preset; listeners hear the video instead
      this.music = { ...this.music, yt: { ...r.yt }, seconds: YT_MAX_SECONDS, startedAt: now, requestedBy: r.byName };
      this.say(now, `▶ Đang phát YouTube: ${r.yt.title} (yêu cầu của ${r.byName}).`);
      return;
    }
    if (!r.track) return;
    this.setRecord(r.track, now, r.byName);
    this.say(now, `▶ Đang phát ${trackName(r.track)} (yêu cầu của ${r.byName}).`);
  }

  private setRecord(track: TrackId, now: number, requestedBy: string | null = null) {
    this.music = { track, yt: null, seconds: TRACK_SECONDS, startedAt: now, requestedBy, mix: null, mixRev: this.music.mixRev + 1 };
  }

  private advance(now: number, skipped: boolean) {
    const top = [...this.queue].sort(byVotes)[0];
    if (top) this.play(top, now);
    else if (skipped) {
      // nothing requested: rotate to the next record of the crate
      const i = TRACK_IDS.indexOf(this.music.track) + (this.music.yt ? -1 : 0); // after a video: the record under it
      const track = TRACK_IDS[(i + 1) % TRACK_IDS.length];
      this.setRecord(track, now);
      this.say(now, `▶ DJ đổi đĩa: ${trackName(track)}.`);
    } else if (this.music.yt) {
      // video over and nothing requested: back to the record on the turntable
      this.music = { ...this.music, yt: null, seconds: TRACK_SECONDS, startedAt: now, requestedBy: null };
      this.say(now, `▶ Quay lại đĩa ${trackName(this.music.track)}.`);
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

function fallbackTitle(id: string) {
  return `Video YouTube ${id}`;
}

function round2(v: number) {
  return Math.round(v * 100) / 100;
}
