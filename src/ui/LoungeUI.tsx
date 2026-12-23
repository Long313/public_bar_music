import { useEffect, useState } from 'react';
import { Panel } from './common';
import { AudioEngine } from '../audio/AudioEngine';
import { PRESETS } from '../audio/presets';
import { G, setG, useGame } from '../stores/gameStore';
import { GameStateManager } from '../systems/GameStateManager';
import { L, LoungeClient, TRANSPORT, loadProfile, me, saveProfile, setL, useLounge } from '../online/loungeStore';
import { LoungeSystem } from '../online/LoungeSystem';
import { LOUNGE_DRINKS, MAX_CHAT, MAX_NAME, TRACKS, isRoomCode, randomLook, type LoungeAction } from '../online/protocol';
import { GuestPortrait, describeLook } from './GuestPortrait';
import { YouTubeBox, YouTubeRequestForm, YouTubeStage } from './LoungeYouTube';
import { ytThumb } from '../online/youtube';

const cover = (id: string) => PRESETS.find((p) => p.id === id)?.cover ?? ['#222', '#555'];
const trackName = (id: string) => TRACKS.find((t) => t.id === id)?.name ?? id;
const drinkLabel = (id: string) => LOUNGE_DRINKS.find((d) => d.id === id)?.name ?? id;

/** Room code from an invite link (?room=ABCD). */
export function inviteCode(): string | null {
  const c = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? null;
  return isRoomCode(c) ? c : null;
}

// ------------------------------------------------------------------ join (main menu)
export function LoungeJoin() {
  const prof = loadProfile();
  const [name, setName] = useState(prof.name);
  const [look, setLook] = useState<string>(prof.look);
  const [code, setCode] = useState(inviteCode() ?? '');
  const status = useLounge((s) => s.status);
  const error = useLounge((s) => s.error);
  const busy = status === 'connecting';
  const go = async (room: string | null) => {
    const n = name.trim();
    if (!n) return;
    saveProfile({ name: n, look });
    await AudioEngine.start().catch(() => undefined);
    AudioEngine.sfxPlay('click');
    try {
      await LoungeClient.connect(n, look, room);
      LoungeSystem.enter();
      if (room) history.replaceState(null, '', `?room=${room}`);
      else history.replaceState(null, '', `?room=${L().snapshot?.code ?? ''}`);
    } catch {
      /* error shown from the store */
    }
  };
  return (
    <div className="flex flex-col gap-3 text-xs" data-testid="lounge-join">
      <div className="text-[11px] leading-relaxed text-cream/60">
        Vào quán như một vị khách: đi lại, ngồi ghế, nhảy cùng hội bạn của DJ, gọi đồ (Vy pha, Tú bưng ra tận nơi) và <b>order nhạc</b>. Người tạo phòng là DJ.
      </div>
      <label className="flex flex-col gap-1">
        <span className="panel-title">Tên hiển thị</span>
        <input className="rounded-lg border border-white/15 bg-black/40 px-2 py-1.5 text-sm text-cream outline-none focus:border-neon/60" maxLength={MAX_NAME}
          value={name} onChange={(e) => setName(e.target.value)} placeholder="vd. Mây" data-testid="lounge-name" />
      </label>
      <div>
        <div className="panel-title mb-1">Nhân vật của bạn</div>
        <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-black/30 p-2">
          <GuestPortrait look={look} className="h-20 w-16 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="text-[11px] font-semibold capitalize text-cream" data-testid="guest-desc">{describeLook(look)}</div>
            <div className="text-[10px] leading-snug text-cream/55">Mỗi người vào quán là một vị khách riêng — không trùng ai, không phải nhân viên quán.</div>
            <button className="btn self-start !px-2.5 !py-1 text-[11px]" onClick={() => setLook(randomLook())} data-testid="lounge-reroll">🎲 Đổi nhân vật</button>
          </div>
        </div>
      </div>
      <button className="btn-neon !py-2.5 text-sm" disabled={busy || !name.trim()} onClick={() => go(null)}>
        {busy ? 'Đang kết nối…' : '＋ Tạo phòng mới (làm DJ)'}
      </button>
      <div className="flex gap-1.5">
        <input className="w-24 rounded-lg border border-white/15 bg-black/40 px-2 py-1.5 text-center font-mono text-sm uppercase tracking-[0.3em] text-cream outline-none focus:border-neon/60"
          maxLength={4} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="MÃ" data-testid="lounge-code" />
        <button className="btn flex-1 !py-2 text-sm" disabled={busy || !name.trim() || !isRoomCode(code)} onClick={() => go(code)}>Vào phòng</button>
      </div>
      {error && <div className="rounded-lg border border-speaker/50 bg-speaker/15 px-2 py-1.5 text-[11px] text-speaker" data-testid="lounge-error">{error}</div>}
      {TRANSPORT === 'p2p' && (
        <p className="text-[10px] leading-snug text-cream/45">
          Kết nối trực tiếp giữa các trình duyệt (P2P): máy người tạo phòng giữ phòng — đóng tab đó thì phòng đóng.
        </p>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ in-room HUD
function NowPlaying() {
  const music = useLounge((s) => s.snapshot?.music);
  const offset = useLounge((s) => s.offset);
  const host = useLounge((s) => s.snapshot?.players.find((p) => p.host)?.name ?? '—');
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 500);
    return () => clearInterval(t);
  }, []);
  if (!music) return null;
  const el = Math.max(0, (Date.now() + offset - music.startedAt) / 1000);
  const c = cover(music.track);
  return (
    <div className="panel pointer-events-auto flex max-w-[min(360px,calc(100vw-16px))] items-center gap-2 px-2.5 py-1.5" data-testid="now-playing">
      {music.yt ? (
        <img src={ytThumb(music.yt.id)} alt="" className="h-8 w-12 shrink-0 rounded object-cover" />
      ) : (
        <div className="h-8 w-8 shrink-0 rounded-full border border-white/20" style={{ background: `radial-gradient(circle, ${c[1]} 0 22%, #111 23% 30%, ${c[0]} 31%)` }} />
      )}
      <div className="min-w-0">
        <div className="truncate text-xs font-semibold text-cream">{music.yt ? music.yt.title : trackName(music.track)}</div>
        <div className="truncate text-[10px] text-cream/55">{music.requestedBy ? `yêu cầu của ${music.requestedBy}` : `DJ ${host}`}</div>
        <div className="mt-0.5 h-1 w-32 overflow-hidden rounded bg-white/10">
          <div className="h-full bg-neon" style={{ width: `${Math.min(100, (el / music.seconds) * 100)}%` }} />
        </div>
      </div>
    </div>
  );
}

function ChatLog() {
  const log = useLounge((s) => s.snapshot?.log ?? []);
  const [open, setOpen] = useState(window.innerWidth > 700);
  return (
    <div className="pointer-events-auto flex flex-col items-end gap-1">
      <button className="btn !px-2 !py-0.5 text-[10px]" onClick={() => setOpen((o) => !o)}>{open ? 'Ẩn nhật ký' : '💬 Nhật ký'}</button>
      {open && (
        <div className="panel w-[min(280px,70vw)] p-2 text-[11px] leading-snug text-cream/80" data-testid="lounge-log">
          {log.slice(-7).map((l, i) => <div key={l.at + ':' + i} className="truncate">{l.text}</div>)}
        </div>
      )}
    </div>
  );
}

const EMOTES: { a: LoungeAction; icon: string; label: string }[] = [
  { a: 'dance', icon: '💃', label: 'Nhảy' },
  { a: 'danceB', icon: '🕺', label: 'Quẩy' },
  { a: 'cheer', icon: '🙌', label: 'Cổ vũ' },
  { a: 'wave', icon: '👋', label: 'Vẫy' },
  { a: 'sit', icon: '🪑', label: 'Ngồi' },
  { a: 'idle', icon: '⏹', label: 'Đứng' },
];

/** pick one move instead of freestyling */
const MOVES: { a: LoungeAction; icon: string; label: string }[] = [
  { a: 'sway', icon: '〰️', label: 'Lắc hông' },
  { a: 'twist', icon: '🌀', label: 'Twist' },
  { a: 'point', icon: '☝️', label: 'Chỉ trời' },
  { a: 'robot', icon: '🤖', label: 'Robot' },
  { a: 'clap', icon: '👏', label: 'Vỗ tay' },
  { a: 'run', icon: '🏃', label: 'Chạy tại chỗ' },
];

function MovePicker({ myAction }: { myAction: LoungeAction }) {
  const [open, setOpen] = useState(false);
  const picked = MOVES.find((m) => m.a === myAction);
  return (
    <div className="relative">
      <button className={`btn !px-2 !py-1 text-xs ${picked || open ? '!border-neon/70 !text-neon' : ''}`} onClick={() => setOpen((o) => !o)}
        aria-expanded={open} aria-label="Chọn điệu nhảy" title="Chọn điệu nhảy" data-testid="move-picker">
        {picked ? picked.icon : '🎶'}<span className="ml-1 hidden md:inline">{picked ? picked.label : 'Điệu'}</span> ▾
      </button>
      {open && (
        <div className="panel absolute bottom-full left-0 z-10 mb-1 grid w-max grid-cols-2 gap-1 p-1.5" data-testid="move-list">
          {MOVES.map((m) => (
            <button key={m.a} className={`btn !px-2 !py-1 text-left text-xs ${myAction === m.a ? '!border-neon/70 !text-neon' : ''}`}
              onClick={() => { LoungeSystem.act(m.a); setOpen(false); }} data-move={m.a}>
              {m.icon} {m.label}
            </button>
          ))}
          <div className="col-span-2 px-1 pt-0.5 text-[10px] text-cream/60">💃 Nhảy / 🕺 Quẩy = tự đổi điệu theo nhạc</div>
        </div>
      )}
    </div>
  );
}

function ChatInput() {
  const [text, setText] = useState('');
  const send = () => {
    const t = text.trim();
    if (!t) return;
    LoungeClient.send({ t: 'chat', text: t });
    setText('');
  };
  return (
    <form className="flex min-w-0 flex-1 basis-full gap-1 sm:basis-auto" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <input className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-cream outline-none focus:border-neon/60" maxLength={MAX_CHAT}
        value={text} onChange={(e) => setText(e.target.value)} placeholder="Nói gì đó…" data-testid="lounge-chat" />
      <button className="btn !px-2.5 text-xs" type="submit">Gửi</button>
    </form>
  );
}

export function LoungeHUD() {
  const code = useLounge((s) => s.snapshot?.code);
  const count = useLounge((s) => s.snapshot?.players.length ?? 0);
  const status = useLounge((s) => s.status);
  const error = useLounge((s) => s.error);
  const notice = useLounge((s) => s.notice);
  const host = useLounge(() => !!me()?.host);
  const panel = useLounge((s) => s.panel);
  const gPanel = useGame((s) => s.panel);
  const [copied, setCopied] = useState(false);
  const myAction = useLounge(() => me()?.action ?? 'idle');
  const showNotice = notice && Date.now() - notice.at < 2500;
  const leave = () => GameStateManager.backToMenu();
  const copy = async () => {
    const url = `${location.origin}${location.pathname}?room=${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <>
      {/* first: the YouTube iframe paints under every other HUD element */}
      <YouTubeStage />
      <div className="pointer-events-auto absolute left-2 top-2 flex flex-wrap items-center gap-1.5 sm:left-3 sm:top-3">
        <button className="btn text-xs" onClick={leave}>← Rời quán</button>
        <button className="btn font-mono text-xs" onClick={copy} title="Sao chép link mời" data-testid="lounge-room-code">
          Phòng {code} · {copied ? 'đã chép link ✓' : '🔗 mời bạn'}
        </button>
        <span className="chip" data-testid="lounge-count">👥 {count}/16</span>
      </div>
      <div className="absolute left-1/2 top-12 -translate-x-1/2 sm:top-3"><NowPlaying /></div>
      <div className="absolute left-2 top-[108px] sm:left-3 sm:top-14"><YouTubeBox /></div>
      <div className="absolute right-2 top-2 hidden sm:right-3 sm:top-3 sm:block"><ChatLog /></div>
      {(status === 'closed' || status === 'error') && (
        <div className="pointer-events-auto absolute left-1/2 top-28 -translate-x-1/2 rounded-xl border border-speaker/60 bg-black/80 px-3 py-2 text-xs text-speaker">
          {error ?? 'Mất kết nối.'} <button className="btn ml-2 !py-0.5 text-[11px]" onClick={leave}>Về menu</button>
        </div>
      )}
      {showNotice && <div className="absolute left-1/2 top-28 -translate-x-1/2 rounded-full bg-black/80 px-3 py-1 text-[11px] text-amber">{notice!.text}</div>}
      {panel && gPanel !== 'mixer' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[160px] z-20 flex justify-center px-2 sm:bottom-[64px] [&>div]:max-h-[calc(100dvh-230px)] sm:[&>div]:max-h-[calc(100dvh-140px)]">
          {panel === 'music' ? <MusicPanel /> : <DrinksPanel />}
        </div>
      )}
      <div className="pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col gap-1.5 bg-gradient-to-t from-ink/90 to-transparent p-2 sm:flex-row sm:items-center sm:p-3">
        <div className="flex flex-wrap gap-1">
          {EMOTES.map((e) => (
            <button key={e.a} className={`btn !px-2 !py-1 text-xs ${myAction === e.a ? '!border-neon/70 !text-neon' : ''}`} onClick={() => LoungeSystem.act(e.a)} title={e.label} aria-label={e.label}>
              {e.icon}<span className="ml-1 hidden md:inline">{e.label}</span>
            </button>
          ))}
          <MovePicker myAction={myAction} />
          <button className="btn !px-2 !py-1 text-xs" onClick={() => LoungeSystem.goSpot('bar')}>📍 Quầy</button>
          <button className="btn !px-2 !py-1 text-xs" onClick={() => LoungeSystem.goSpot('dance')}>📍 Sàn nhảy</button>
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap gap-1 sm:flex-nowrap">
          <ChatInput />
          <button className={`btn !px-2.5 text-xs ${panel === 'music' ? '!border-neon/70 !text-neon' : ''}`} onClick={() => { setG({ panel: null }); setL({ panel: panel === 'music' ? null : 'music' }); }}>🎵 Order nhạc</button>
          <button className={`btn !px-2.5 text-xs ${panel === 'drinks' ? '!border-neon/70 !text-neon' : ''}`} onClick={() => { setG({ panel: null }); setL({ panel: panel === 'drinks' ? null : 'drinks' }); }}>🥤 Gọi đồ</button>
          {host && (
            <button className={`btn !px-2.5 text-xs ${gPanel === 'mixer' ? '!border-neon/70 !text-neon' : ''}`} onClick={() => { setL({ panel: null }); setG({ panel: G().panel === 'mixer' ? null : 'mixer' }); }}>🎚️ Mixer</button>
          )}
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ panels
function MusicPanel() {
  const queue = useLounge((s) => s.snapshot?.queue ?? []);
  const music = useLounge((s) => s.snapshot?.music);
  const you = useLounge((s) => s.you);
  const host = !!useLounge(() => me()?.host);
  const mine = queue.find((q) => q.by === you);
  return (
    <Panel title="Order nhạc" onClose={() => setL({ panel: null })}>
      <div className="flex flex-col gap-3 text-xs" data-testid="music-panel">
        <div>
          <div className="panel-title mb-1">Hàng chờ ({queue.length})</div>
          {queue.length === 0 && <div className="text-cream/45">Chưa có yêu cầu nào. Dán link YouTube hoặc chọn một đĩa bên dưới — bài nhiều vote nhất sẽ phát khi bài hiện tại hết.</div>}
          <div className="flex flex-col gap-1">
            {queue.map((q, i) => {
              const voted = !!you && q.votes.includes(you);
              return (
                <div key={q.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/30 px-2 py-1" data-testid="queue-item">
                  <span className="w-4 text-cream/40">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{q.yt && <span className="mr-1 text-[#ff4e45]">▶</span>}<b className="text-cream">{q.yt ? q.yt.title : trackName(q.track ?? '')}</b> <span className="text-cream/50">· {q.byName}</span></span>
                  <button className={`btn !px-2 !py-0.5 text-[11px] ${voted ? '!border-neon/70 !text-neon' : ''}`} onClick={() => LoungeClient.send({ t: 'vote', id: q.id })}>▲ {q.votes.length}</button>
                  {host && <button className="btn-neon !px-2 !py-0.5 text-[11px]" onClick={() => LoungeClient.send({ t: 'host_play', id: q.id })}>Phát ngay</button>}
                </div>
              );
            })}
          </div>
          {host && <button className="btn mt-1.5 w-full !py-1 text-[11px]" onClick={() => LoungeClient.send({ t: 'host_skip' })}>⏭ Bỏ qua bài đang phát</button>}
        </div>
        <div>
          <div className="panel-title mb-1">Bài trên YouTube</div>
          <YouTubeRequestForm disabled={!!mine} />
          <div className="mt-1 text-[10px] leading-snug text-cream/45">Phát bằng trình phát chính thức của YouTube trên máy mỗi người (không tải nhạc về). Video tối đa 10 phút; video chặn nhúng sẽ bị bỏ qua.</div>
        </div>
        <div>
          <div className="panel-title mb-1">Thùng đĩa {mine ? '· bạn đã yêu cầu 1 bài' : ''}</div>
          <div className="grid grid-cols-2 gap-1.5">
            {TRACKS.map((t) => {
              const c = cover(t.id);
              const playing = music?.track === t.id && !music.yt;
              return (
                <div key={t.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/30 p-1.5">
                  <div className="h-7 w-7 shrink-0 rounded" style={{ background: `linear-gradient(135deg, ${c[0]}, ${c[1]})` }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] font-semibold text-cream">{t.name}</div>
                    {playing && <div className="text-[10px] text-neon">đang phát</div>}
                  </div>
                  {host ? (
                    <button className="btn !px-1.5 !py-0.5 text-[10px]" onClick={() => LoungeClient.send({ t: 'host_track', track: t.id })}>Đặt</button>
                  ) : (
                    <button className="btn !px-1.5 !py-0.5 text-[10px]" disabled={!!mine} onClick={() => LoungeClient.send({ t: 'request', track: t.id })} aria-label={`Yêu cầu ${t.name}`}>Yêu cầu</button>
                  )}
                </div>
              );
            })}
          </div>
          {host && <div className="mt-1 text-[10px] text-cream/45">Bạn là DJ: “Đặt” đổi đĩa ngay; Mixer chỉnh âm thanh cho cả phòng.</div>}
        </div>
      </div>
    </Panel>
  );
}

function DrinksPanel() {
  const orders = useLounge((s) => s.snapshot?.orders ?? []);
  const you = useLounge((s) => s.you);
  const holding = useLounge(() => me()?.drink ?? null);
  const open = orders.find((o) => o.by === you && o.state !== 'served');
  const ahead = open ? orders.filter((o) => o.state !== 'served' && o.id < open.id).length : 0;
  return (
    <Panel title="Quầy · Vy pha chế" onClose={() => setL({ panel: null })}>
      <div className="flex flex-col gap-2 text-xs" data-testid="drinks-panel">
        <div className="text-cream/60">
          {open
            ? open.state === 'making' ? `Vy đang pha ${drinkLabel(open.drink)} cho bạn…`
              : open.state === 'ready' ? `${drinkLabel(open.drink)} xong rồi — Tú sắp mang ra.`
                : open.state === 'delivering' ? `Tú đang bưng ${drinkLabel(open.drink)} tới chỗ bạn…` : `Đã gọi — còn ${ahead} ly trước bạn.`
            : holding ? `Bạn đang cầm ${drinkLabel(holding)}. Gọi ly khác?` : 'Gọi một ly: Vy pha, Tú bưng ra tận chỗ bạn đứng hay ngồi. (Không tính tiền ở chế độ online.)'}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {LOUNGE_DRINKS.map((d) => (
            <button key={d.id} className="btn !py-1.5 text-left text-[11px]" disabled={!!open} onClick={() => LoungeClient.send({ t: 'order', drink: d.id })}>
              {d.name}
            </button>
          ))}
        </div>
        {orders.filter((o) => o.state !== 'served').length > 0 && (
          <div className="text-[10px] text-cream/45">
            Đang chờ: {orders.filter((o) => o.state !== 'served').map((o) => `${o.byName}${o.state === 'making' ? ' (đang pha)' : o.state === 'delivering' ? ' (Tú đang mang)' : o.state === 'ready' ? ' (xong)' : ''}`).join(', ')}
          </div>
        )}
      </div>
    </Panel>
  );
}

/** Keyboard: arrows / WASD walk, Enter focuses chat (desktop). */
export function useLoungeKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (G().phase !== 'online' || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      const dir: Record<string, [number, number]> = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
      const k = e.key.toLowerCase();
      if (dir[k]) {
        e.preventDefault();
        const p = me();
        if (p) LoungeSystem.walkTo(p.x + dir[k][0] * 0.7, p.z + dir[k][1] * 0.7);
      } else if (k === 'enter') {
        (document.querySelector('[data-testid="lounge-chat"]') as HTMLInputElement | null)?.focus();
      } else if (k === 'escape') {
        setL({ panel: null });
        setG({ panel: null });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
