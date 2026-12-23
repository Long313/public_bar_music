import { useState } from 'react';
import { useGame, setG, G } from '../stores/gameStore';
import { clockString, DAY_THEMES, weekdayOf, WEEKDAY_VN, actOf, CLOSE_AT } from '../data/world';
import { Meter } from './common';
import { VIBE_LABEL, HEAT_LABEL } from '../systems/AtmosphereSystem';
import { Actions } from '../gameplay/actions';
import { GameStateManager } from '../systems/GameStateManager';
import { sim } from '../gameplay/sim';
import { AudioEngine } from '../audio/AudioEngine';
import { RECIPE_MAP } from '../data/menu';
import { BarSystem } from '../systems/BarSystem';
import type { PanelId } from '../types';

const ACT_LABEL = ['Chuẩn bị', 'Hồi 1 · Mở cửa', 'Hồi 2 · Cao điểm', 'Hồi 3 · Late night'];

function TopLeft() {
  const day = useGame((s) => s.day);
  const minute = useGame((s) => Math.floor(s.minute));
  const weather = useGame((s) => s.weather.label);
  const rain = useGame((s) => s.weather.rain);
  const season = useGame((s) => s.seasonLength);
  const outage = useGame((s) => s.outage);
  const wd = weekdayOf(day);
  const theme = DAY_THEMES[wd];
  return (
    <div className="pointer-events-auto panel grain relative flex items-center gap-3 px-3 py-2">
      <div className="relative hidden h-11 w-11 shrink-0 rounded-full border border-white/10 bg-black vinyl-spin sm:block">
        <div className="absolute inset-[30%] rounded-full bg-speaker" />
        <div className="absolute inset-[46%] rounded-full bg-cream" />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="lcd text-xl leading-none sm:text-2xl">{clockString(minute)}</span>
          <span className="whitespace-nowrap font-display text-[10px] uppercase tracking-widest text-cream/70 sm:text-[11px]">
            Ngày {day}/{season} · {WEEKDAY_VN[wd]}
          </span>
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-cream/60">
          <span className="hidden text-amber sm:inline">{theme.name}</span>
          <span className="hidden sm:inline">·</span>
          <span className="whitespace-nowrap">{rain > 0.08 ? '🌧' : '🌙'} {weather}</span>
          {outage && <span className="chip border-speaker/60 text-speaker">⚡ Mất điện</span>}
          <span className="hidden sm:inline">· {ACT_LABEL[actOf(minute)]}</span>
        </div>
      </div>
    </div>
  );
}

function TopRight() {
  const money = useGame((s) => s.money);
  const rep = useGame((s) => s.reputation);
  const paused = useGame((s) => s.paused);
  const speed = useGame((s) => s.speed);
  useGame((s) => s.customersVersion);
  const guests = sim.customers.filter((c) => c.state !== 'gone' && c.state !== 'leaving' && !c.isNeighbor).length;
  const setSpeed = (v: 1 | 2 | 4) => {
    AudioEngine.sfxPlay('click');
    setG({ speed: v, paused: false });
  };
  return (
    <div className="pointer-events-auto panel grain relative flex flex-wrap items-center justify-end gap-2 px-3 py-2">
      <div className="text-right">
        <div className="lcd-amber text-lg leading-none">{money.toLocaleString('vi-VN')}đ</div>
        <div className="mt-0.5 text-[11px] text-cream/60">
          ★ {Math.round(rep)} · 👥 {guests}
        </div>
      </div>
      <div className="flex items-center gap-1">
        {([1, 2, 4] as const).map((v) => (
          <button key={v} className="hud-btn !min-w-0 px-2 font-mono" data-active={!paused && speed === v} onClick={() => setSpeed(v)}>
            x{v}
          </button>
        ))}
        <button className="hud-btn !min-w-0 px-2" data-active={paused} onClick={() => { AudioEngine.sfxPlay('click'); setG({ paused: !paused }); }} aria-label="Tạm dừng">
          {paused ? '▶' : '❚❚'}
        </button>
        <button className="hud-btn !min-w-0 px-2" onClick={() => setG({ panel: 'pause', paused: true })} aria-label="Menu">
          ☰
        </button>
      </div>
    </div>
  );
}

function SetupChecklist() {
  const [folded, setFolded] = useState(false);
  const setup = useGame((s) => s.setup);
  const minute = useGame((s) => s.minute);
  const closing = useGame((s) => s.closing);
  if (closing || minute > 75) return null;
  const items: { done: boolean; label: string; run: () => void }[] = [
    { done: setup.doorOpen > 0.5, label: 'Mở cửa kính', run: Actions.toggleDoor },
    { done: setup.neon, label: 'Bật đèn neon', run: Actions.toggleNeon },
    { done: setup.fans, label: 'Bật quạt', run: Actions.toggleFans },
    { done: setup.speakers, label: 'Bật loa', run: Actions.toggleSpeakers },
    { done: !!setup.record, label: 'Chọn đĩa nhạc', run: () => setG({ panel: 'records' }) },
    { done: setup.coffeePrepped > 0, label: 'Pha sẵn cà phê', run: () => BarSystem.prepCoffee() },
  ];
  const all = items.every((i) => i.done);
  const doneCount = items.filter((i) => i.done).length;
  if (all && minute > 35) return null;
  return (
    <div className="pointer-events-auto panel grain relative w-44 p-2 fade-in sm:w-52 sm:p-3">
      <button
        className="mb-1.5 flex w-full items-center justify-between gap-2 text-left"
        onClick={() => setFolded((f) => !f)}
        aria-expanded={!folded}
        aria-label={folded ? 'Mở danh sách chuẩn bị' : 'Thu gọn danh sách chuẩn bị'}
      >
        <span className="panel-title">{minute < 30 ? 'Chuẩn bị · 20:00' : 'Việc dang dở'}</span>
        <span className="flex items-center gap-1 font-mono text-[11px] text-cream/60">
          {doneCount}/{items.length}
          <span className={`transition-transform ${folded ? '-rotate-90' : ''}`} aria-hidden>▾</span>
        </span>
      </button>
      <div className="mb-1.5 h-[3px] overflow-hidden rounded bg-white/10" aria-hidden>
        <div className="h-full bg-neon transition-all duration-500" style={{ width: `${(100 * doneCount) / items.length}%` }} />
      </div>
      {!folded && <div className="flex flex-col gap-1">
        {items.map((it) => (
          <button key={it.label} onClick={() => { AudioEngine.sfxPlay('click'); it.run(); }} className="flex items-center gap-2 rounded-lg px-1.5 py-0.5 text-left text-[11px] hover:bg-white/5 sm:py-1 sm:text-xs">
            <span className={`grid h-4 w-4 place-items-center rounded border text-[10px] ${it.done ? 'border-neon bg-neon text-ink' : 'border-white/30'}`}>{it.done ? '✓' : ''}</span>
            <span className={it.done ? 'text-cream/40 line-through' : 'text-cream'}>{it.label}</span>
          </button>
        ))}
      </div>}
      {all && <div className="mt-2 text-[11px] text-neon">Sẵn sàng đón khách!</div>}
    </div>
  );
}

function ClosingChecklist() {
  const closing = useGame((s) => s.closing);
  const minute = useGame((s) => s.minute);
  useGame((s) => s.setup);
  useGame((s) => s.dirtyTables);
  useGame((s) => s.customersVersion);
  if (!closing && minute < CLOSE_AT - 30) return null;
  const list = GameStateManager.closingChecklist();
  const can = GameStateManager.canEndNight();
  return (
    <div className="pointer-events-auto panel grain relative w-56 p-3 fade-in">
      <div className="panel-title mb-2">Đóng cửa</div>
      <div className="flex flex-col gap-1 text-xs">
        {list.map((c) => (
          <div key={c.id} className="flex items-center gap-2 px-1">
            <span className={`grid h-4 w-4 place-items-center rounded border text-[10px] ${c.done ? 'border-neon bg-neon text-ink' : 'border-white/30'}`}>{c.done ? '✓' : ''}</span>
            <span className={c.done ? 'text-cream/40' : ''}>{c.label}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        <button className="btn !px-2 !py-1 text-[11px]" onClick={() => Actions.cleanAll()}>Dọn bàn</button>
        <button className="btn !px-2 !py-1 text-[11px]" onClick={() => { Actions.shutdownAll(); if (G().setup.doorOpen > 0.5) Actions.toggleDoor(); }}>Tắt hết</button>
      </div>
      {!closing && (
        <button className="btn mt-1.5 w-full !py-1 text-[11px]" onClick={() => GameStateManager.closeEarly()}>Đóng cửa sớm</button>
      )}
      <button className="btn-neon mt-2 w-full !py-1.5 text-xs" disabled={!can} onClick={() => GameStateManager.endNight()}>
        Kết thúc ngày · xem báo cáo
      </button>
    </div>
  );
}

function OrdersStrip() {
  const orders = useGame((s) => s.orders);
  const panel = useGame((s) => s.panel);
  if (!orders.length || panel === 'bar') return null;
  return (
    <div className="pointer-events-auto flex max-w-[92vw] flex-wrap justify-center gap-1.5">
      {orders.slice(0, 6).map((o) => {
        const c = sim.customers.find((x) => x.uid === o.uid);
        const p = c?.patience ?? 0;
        const queued = sim.craftQueue.some((j) => j.uid === o.uid);
        return (
          <button key={o.uid} onClick={() => setG({ panel: 'bar', focus: { kind: 'bar' } })} className="panel relative flex items-center gap-2 overflow-hidden !rounded-lg px-2 py-1 text-[11px]">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: RECIPE_MAP[o.drink].color }} />
            <span className="max-w-[90px] truncate text-cream/80">{o.name}</span>
            <span className="text-cream">{RECIPE_MAP[o.drink].name}</span>
            {o.takeaway && <span>🛵</span>}
            {queued && <span className="text-neon">⏳</span>}
            <span className="absolute bottom-0 left-0 h-[2px]" style={{ width: `${p}%`, background: p > 40 ? '#A8FF60' : p > 20 ? '#FFC857' : '#D93434' }} />
          </button>
        );
      })}
      {orders.length > 6 && <span className="chip">+{orders.length - 6}</span>}
    </div>
  );
}

function BottomBar() {
  const vibe = useGame((s) => s.vibe);
  const heat = useGame((s) => s.heat);
  const panel = useGame((s) => s.panel);
  const orders = useGame((s) => s.orders.length);
  const energy = useGame((s) => s.energy);
  const open = (p: PanelId, focus?: 'dj' | 'bar') => {
    AudioEngine.sfxPlay('click');
    if (panel === p) setG({ panel: null, focus: { kind: 'overview' } });
    else setG({ panel: p, focus: focus ? { kind: focus } : { kind: 'overview' } });
  };
  const heatColor = heat > 80 ? '#D93434' : heat > 60 ? '#FF8A3D' : heat > 30 ? '#FFC857' : '#5FD3C6';
  const vibeColor = vibe > 90 ? '#D93434' : vibe > 75 ? '#915BFF' : vibe > 40 ? '#A8FF60' : '#8FA3B8';
  return (
    <div className="pointer-events-auto panel grain relative flex w-[min(980px,98vw)] flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center">
      <div className="flex flex-1 gap-3">
        <Meter value={vibe} color={vibeColor} label="Vibe" sub={VIBE_LABEL(vibe)} />
        <Meter value={heat} color={heatColor} label="Neighborhood Heat" sub={HEAT_LABEL(heat)} danger />
        <div className="hidden w-16 shrink-0 md:block">
          <Meter value={energy} color="#FFC857" label="Sức" />
        </div>
      </div>
      <div className="grid grid-cols-6 gap-1 sm:flex sm:items-center sm:justify-end sm:gap-1.5">
        <button className="hud-btn" data-active={panel === 'mixer'} onClick={() => open('mixer', 'dj')}>
          <span className="text-base">🎚️</span>Mixer
        </button>
        <button className="hud-btn relative" data-active={panel === 'bar'} onClick={() => open('bar', 'bar')}>
          <span className="text-base">☕</span>Pha chế
          {orders > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-speaker px-1 font-mono text-[10px] text-cream">{orders}</span>}
        </button>
        <button className="hud-btn" data-active={panel === 'customers'} onClick={() => open('customers')}>
          <span className="text-base">👥</span>Khách
        </button>
        <button className="hud-btn" data-active={panel === 'journal'} onClick={() => open('journal')}>
          <span className="text-base">📓</span>Nhật ký
        </button>
        <button className="hud-btn" data-active={panel === 'upgrades'} onClick={() => open('upgrades')}>
          <span className="text-base">🛠️</span>Nâng cấp
        </button>
        <button className="hud-btn" onClick={() => setG((s) => ({ settings: { ...s.settings, uiHidden: true } }))} title="Ẩn UI (H)">
          <span className="text-base">👁</span>Ẩn
        </button>
      </div>
    </div>
  );
}

export function HUD() {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2 sm:p-3" style={{ paddingTop: 'max(env(safe-area-inset-top), 8px)', paddingBottom: 'max(env(safe-area-inset-bottom), 8px)' }}>
      <div className="flex items-start justify-between gap-2">
        <TopLeft />
        <TopRight />
      </div>
      <div className="pointer-events-none flex flex-1 items-start justify-between gap-2 pt-2">
        <div className="flex flex-col gap-2">
          <SetupChecklist />
        </div>
        <div className="flex h-full flex-col justify-end gap-2">
          <ClosingChecklist />
        </div>
      </div>
      <div className="flex flex-col items-center gap-2">
        <OrdersStrip />
        <BottomBar />
      </div>
    </div>
  );
}
