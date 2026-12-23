import { useWarm } from '../scenes/WarmUp';
import { LoungeJoin, inviteCode } from './LoungeUI';
import { useEffect, useRef, useState } from 'react';
import { useProgress } from '@react-three/drei';
import { useGame, setG, G } from '../stores/gameStore';
import { GameStateManager, regularsCount } from '../systems/GameStateManager';
import { SaveSystem, type SaveFile } from '../systems/SaveSystem';
import { AudioEngine } from '../audio/AudioEngine';
import { Panel, Stat } from './common';
import { formatVND } from '../data/menu';
import { ENDINGS, WEEKDAY_VN, weekdayOf, DAY_THEMES } from '../data/world';
import { CHARACTERS } from '../data/characters';
import type { Settings } from '../types';

function Logo({ small = false }: { small?: boolean }) {
  return (
    <div className="text-center">
      <div className={`neon-title font-bold uppercase leading-none tracking-[0.08em] ${small ? 'text-3xl' : 'text-5xl sm:text-7xl'}`}>Public Bar Music</div>
      <div className={`neon-sub mt-2 font-display uppercase tracking-[0.4em] ${small ? 'text-[10px]' : 'text-xs sm:text-sm'}`}>Sidewalk Sessions • Freq. 0</div>
    </div>
  );
}

function SlotPicker({ mode, onDone }: { mode: 'new' | 'load'; onDone: () => void }) {
  const [slots, setSlots] = useState<(SaveFile | null)[]>(() => SaveSystem.list());
  const [season, setSeason] = useState<7 | 28>(28);
  const [confirm, setConfirm] = useState<number | null>(null);
  const pick = async (i: number) => {
    if (mode === 'new') {
      if (slots[i] && confirm !== i) return setConfirm(i);
      await GameStateManager.newGame(i, season);
    } else if (slots[i]) await GameStateManager.continueGame(i);
    onDone();
  };
  return (
    <div className="flex flex-col gap-2">
      {mode === 'new' && (
        <div className="flex gap-2">
          {([28, 7] as const).map((n) => (
            <button key={n} className={`btn flex-1 text-xs ${season === n ? '!border-neon/60 !text-neon' : ''}`} onClick={() => setSeason(n)}>
              {n === 28 ? 'Mùa đầy đủ · 28 ngày' : 'Chơi thử · 7 ngày'}
            </button>
          ))}
        </div>
      )}
      {slots.map((s, i) => (
        <div key={i} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-xs">
          <div className="flex-1">
            <b>Ô lưu {i + 1}</b>
            <div className="text-cream/50">{s ? `Ngày ${s.data.day}/${s.data.seasonLength} · ${formatVND(s.data.money ?? 0)} · ${new Date(s.savedAt).toLocaleString('vi-VN')}` : 'Trống'}</div>
          </div>
          {s && mode === 'load' && (
            <button className="btn !px-2 !py-1 text-[11px]" onClick={() => { SaveSystem.remove(i); setSlots(SaveSystem.list()); }}>Xóa</button>
          )}
          <button className="btn-neon !px-3 !py-1 text-[11px]" disabled={mode === 'load' && !s} onClick={() => pick(i)}>
            {mode === 'new' ? (s ? (confirm === i ? 'Ghi đè?' : 'Chơi mới') : 'Chơi mới') : 'Tiếp tục'}
          </button>
        </div>
      ))}
      <ImportExport onChange={() => setSlots(SaveSystem.list())} />
    </div>
  );
}

function ImportExport({ onChange }: { onChange?: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [slot, setSlot] = useState(0);
  const [msg, setMsg] = useState('');
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 p-2 text-[11px]">
      <span className="text-cream/50">Ô</span>
      {[0, 1, 2].map((i) => (
        <button key={i} className={`btn !px-2 !py-0.5 text-[10px] ${slot === i ? '!border-neon/60 !text-neon' : ''}`} onClick={() => setSlot(i)}>{i + 1}</button>
      ))}
      <button
        className="btn !px-2 !py-0.5 text-[10px]"
        onClick={() => {
          const data = SaveSystem.read(slot) ? SaveSystem.exportJSON(slot) : null;
          if (!data) return setMsg('Ô trống');
          const blob = new Blob([data], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `public-bar-music-slot${slot + 1}.json`;
          a.click();
          URL.revokeObjectURL(a.href);
          setMsg('Đã xuất JSON');
        }}
      >
        ⬇ Xuất JSON
      </button>
      <button className="btn !px-2 !py-0.5 text-[10px]" onClick={() => file.current?.click()}>⬆ Nhập JSON</button>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const ok = SaveSystem.importJSON(await f.text(), slot);
          setMsg(ok ? `Đã nhập vào ô ${slot + 1}` : 'File không hợp lệ');
          onChange?.();
          e.target.value = '';
        }}
      />
      {msg && <span className="text-neon">{msg}</span>}
    </div>
  );
}

export function SettingsForm() {
  const s = useGame((st) => st.settings);
  const set = (p: Partial<Settings>) => {
    const next = { ...G().settings, ...p };
    setG({ settings: next });
    SaveSystem.saveSettings(next);
    if (p.masterVolume !== undefined) AudioEngine.setUserVolume(p.masterVolume);
  };
  return (
    <div className="flex flex-col gap-3 text-xs">
      <div>
        <div className="panel-title mb-1">Đồ họa</div>
        <div className="flex gap-1.5">
          {(['low', 'medium', 'high'] as const).map((g) => (
            <button key={g} className={`btn flex-1 ${s.graphics === g ? '!border-neon/60 !text-neon' : ''}`} onClick={() => set({ graphics: g })}>
              {g === 'low' ? 'Thấp' : g === 'medium' ? 'Trung bình' : 'Cao'}
            </button>
          ))}
        </div>
        <div className="mt-1 text-[10px] text-cream/45">Thấp: không bóng đổ & hậu kỳ, pixel ratio ≤1. Trung bình: bloom, bóng 1024, khử răng cưa trình duyệt. Cao: AO, bloom, SMAA, film grain, bóng 2048.</div>
      </div>
      <label className="flex items-center gap-2">
        <span className="w-28">Âm lượng tổng</span>
        <input type="range" min={0} max={1} step={0.05} value={s.masterVolume} onChange={(e) => set({ masterVolume: Number(e.target.value) })} className="flex-1" />
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={s.showFps} onChange={(e) => set({ showFps: e.target.checked })} /> Hiện FPS / draw calls
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={s.autoRestock} onChange={(e) => set({ autoRestock: e.target.checked })} /> Tự động nhập hàng mỗi tối (theo đề xuất)
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={s.reducedMotion} onChange={(e) => set({ reducedMotion: e.target.checked })} /> Giảm chuyển động camera
      </label>
      <div className="text-[10px] text-cream/45">Phím tắt: Space tạm dừng · 1/2/4 tốc độ · M mixer · B pha chế · C khách · J nhật ký · U nâng cấp · H ẩn UI · Esc đóng.</div>
    </div>
  );
}

export function MainMenu() {
  const [view, setView] = useState<'root' | 'new' | 'load' | 'settings' | 'online'>(inviteCode() ? 'online' : 'root');
  const last = SaveSystem.lastSlot();
  const lastInfo = (() => {
    if (last === null) return null;
    const f = SaveSystem.list()[last];
    if (!f) return null;
    const money = typeof f.data.money === 'number' ? ` · ${Math.round(f.data.money).toLocaleString('vi-VN')}đ` : '';
    return `Ô ${last + 1} · ${f.label}${money}`;
  })();
  const start = async (fn: () => Promise<unknown>) => {
    await AudioEngine.start().catch(() => undefined);
    AudioEngine.sfxPlay('click');
    await fn();
  };
  return (
    <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-between bg-gradient-to-b from-ink/70 via-transparent to-ink/80 p-4">
      <div className="mt-[8vh]">
        <Logo />
      </div>
      <div className={`panel grain relative mb-[3vh] p-4 fade-in ${view === 'root' ? 'w-[min(420px,94vw)] sm:w-[min(640px,94vw)]' : 'w-[min(420px,94vw)]'}`}>
        {view === 'root' && (
          <nav className="flex flex-col gap-2" aria-label="Menu chính">
            <div className={`grid gap-2 ${last !== null ? 'sm:grid-cols-2' : ''}`}>
              {last !== null && (
                <button className="btn-neon flex-col !gap-0 !py-2.5 text-sm" onClick={() => start(() => GameStateManager.continueGame(last))}>
                  <span>▶ Continue · Tiếp tục</span>
                  {lastInfo && <span className="text-[11px] font-normal opacity-70">{lastInfo}</span>}
                </button>
              )}
              <button className={last === null ? 'btn-neon !py-3 text-sm' : 'btn !py-3 text-sm'} onClick={() => start(async () => setView('new'))}>New Game · Chơi mới</button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 [&>button]:whitespace-nowrap sm:[&>button]:!px-2">
              <button className="btn !py-2.5 text-sm" onClick={() => start(async () => setView('load'))}>Tải game</button>
              <button className="btn !py-2.5 text-sm" onClick={() => start(() => GameStateManager.freeMix())}>🎚️ Free Mix</button>
              <button className="btn !py-2.5 text-sm" onClick={() => start(async () => setView('online'))}>🌐 Online · Lounge</button>
              <button className="btn !py-2.5 text-sm" onClick={() => setView('settings')}>Cài đặt</button>
            </div>
            <div className="mt-1 flex flex-col items-center gap-1 sm:flex-row sm:items-start sm:gap-3">
              <p className="flex-1 text-center text-[12px] leading-relaxed text-cream/60 sm:text-left">
                Quản lý một quán cà phê – music bar vỉa hè Sài Gòn từ 19:30 tới 01:00. Trộn nhạc, pha chế, lắng nghe khách quen, và đừng để hàng xóm nổi giận.
              </p>
              <button className="shrink-0 rounded-lg px-2 py-1 text-[12px] text-cream/60 underline-offset-4 hover:text-cream hover:underline" onClick={() => setG({ phase: 'credits' })}>Credits</button>
            </div>
          </nav>
        )}
        {view !== 'root' && (
          <div className="flex flex-col gap-2">
            <button className="self-start text-xs text-cream/60 hover:text-cream" onClick={() => setView('root')}>← Quay lại</button>
            {view === 'new' && <SlotPicker mode="new" onDone={() => setView('root')} />}
            {view === 'load' && <SlotPicker mode="load" onDone={() => setView('root')} />}
            {view === 'settings' && <SettingsForm />}
            {view === 'online' && <LoungeJoin />}
          </div>
        )}
      </div>
    </div>
  );
}

export function PauseMenu() {
  const [tab, setTab] = useState<'main' | 'save' | 'settings'>('main');
  const [confirmReset, setConfirmReset] = useState(false);
  const [, setSlotsVersion] = useState(0); // re-read the slot list after save / import
  const refreshSlots = () => setSlotsVersion((v) => v + 1);
  const slot = useGame((s) => s.slot);
  const close = () => setG({ panel: null, paused: false });
  return (
    <Panel title="Tạm dừng" onClose={close}>
      {tab === 'main' && (
        <div className="flex flex-col gap-2">
          <button className="btn-neon !py-2.5" onClick={close}>▶ Tiếp tục chơi</button>
          <button className="btn !py-2" onClick={() => SaveSystem.save(slot)}>💾 Lưu nhanh (ô {slot + 1})</button>
          <button className="btn !py-2" onClick={() => setTab('save')}>Lưu / tải / xuất nhập</button>
          <button className="btn !py-2" onClick={() => setTab('settings')}>Cài đặt</button>
          {!confirmReset ? (
            <button className="btn !py-2" onClick={() => setConfirmReset(true)}>Chơi lại từ đầu…</button>
          ) : (
            <div className="rounded-xl border border-speaker/50 p-2 text-xs">
              Xóa tiến trình ô {slot + 1} và bắt đầu lại từ Ngày 1?
              <div className="mt-2 flex gap-2">
                <button className="btn-red flex-1 !py-1" onClick={() => { SaveSystem.remove(slot); GameStateManager.newGame(slot, G().seasonLength); }}>Xóa & chơi lại</button>
                <button className="btn flex-1 !py-1" onClick={() => setConfirmReset(false)}>Hủy</button>
              </div>
            </div>
          )}
          <button className="btn !py-2" onClick={() => GameStateManager.backToMenu()}>Về màn hình chính</button>
        </div>
      )}
      {tab === 'save' && (
        <div className="flex flex-col gap-2">
          <button className="self-start text-xs text-cream/60" onClick={() => setTab('main')}>← Quay lại</button>
          {[0, 1, 2].map((i) => {
            const f = SaveSystem.read(i);
            return (
              <div key={i} className="flex items-center gap-2 rounded-xl border border-white/10 p-2 text-xs">
                <div className="flex-1"><b>Ô {i + 1}</b> <span className="text-cream/50">{f ? `Ngày ${f.data.day} · ${new Date(f.savedAt).toLocaleString('vi-VN')}` : 'Trống'}</span></div>
                <button className="btn !px-2 !py-1 text-[11px]" onClick={() => { setG({ slot: i }); SaveSystem.save(i); refreshSlots(); }}>Lưu</button>
                <button className="btn !px-2 !py-1 text-[11px]" disabled={!f} onClick={() => GameStateManager.continueGame(i)}>Tải</button>
              </div>
            );
          })}
          <ImportExport onChange={refreshSlots} />
        </div>
      )}
      {tab === 'settings' && (
        <div className="flex flex-col gap-2">
          <button className="self-start text-xs text-cream/60" onClick={() => setTab('main')}>← Quay lại</button>
          <SettingsForm />
        </div>
      )}
    </Panel>
  );
}

export function DayReport() {
  const s = useGame();
  const L = s.ledger;
  const closed = L.closedAt ?? L.expenses.length;
  const exp = L.expenses.slice(0, closed).reduce((a, e) => a + e.amount, 0);
  const after = L.expenses.slice(closed);
  const afterSum = after.reduce((a, e) => a + e.amount, 0);
  const net = L.revenue + L.tips - exp;
  const avg = L.satisfactionCount ? L.satisfactionSum / L.satisfactionCount : s.satisfaction;
  const last = s.dayHistory[s.dayHistory.length - 1];
  const isLast = s.day >= s.seasonLength || s.negativeDays >= 2;
  const next = DAY_THEMES[weekdayOf(s.day + 1)];
  return (
    <div className="pointer-events-auto absolute inset-0 grid place-items-center bg-ink/60 p-3">
      <Panel title={`Báo cáo cuối ngày · Ngày ${s.day} · ${WEEKDAY_VN[weekdayOf(s.day)]}`} wide>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Doanh thu" value={formatVND(L.revenue)} tone="good" />
          <Stat label="Tip" value={formatVND(L.tips)} tone="good" />
          <Stat label="Chi phí" value={formatVND(exp)} tone="bad" />
          <Stat label="Lãi / lỗ" value={formatVND(net)} tone={net >= 0 ? 'good' : 'bad'} />
          <Stat label="Khách" value={`${L.customers} (phục vụ ${L.served})`} />
          <Stat label="Hài lòng TB" value={Math.round(avg)} tone={avg >= 60 ? 'good' : 'bad'} />
          <Stat label="Heat cao nhất" value={Math.round(L.maxHeat)} tone={L.maxHeat > 80 ? 'bad' : undefined} />
          <Stat label="Bản sắc" value={last?.identity ?? Math.round(s.identityScore)} tone={(last?.identity ?? 50) >= 50 ? 'good' : 'bad'} />
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-white/10 p-2.5 text-xs">
            <div className="panel-title mb-1">Chi tiết chi phí</div>
            {L.expenses.slice(0, closed).map((e, i) => (
              <div key={i} className="flex justify-between border-b border-white/5 py-0.5"><span className="text-cream/70">{e.label}</span><span className="font-mono">{formatVND(e.amount)}</span></div>
            ))}
            {afterSum > 0 && (
              <div className="mt-1 flex justify-between text-amber/90" data-testid="report-after-close"><span>Mua sau giờ đóng cửa (tính vào ngày mai)</span><span className="font-mono">{formatVND(afterSum)}</span></div>
            )}
          </div>
          <div className="rounded-xl border border-white/10 p-2.5 text-xs">
            <div className="panel-title mb-1">Đêm nay</div>
            <div className="scroll-thin max-h-40 overflow-y-auto font-mono text-[11px]">
              {L.log.slice(-14).map((l, i) => <div key={i} className={l.tone === 'good' ? 'text-neon' : l.tone === 'bad' ? 'text-speaker' : 'text-cream/70'}>{l.text}</div>)}
            </div>
            <div className="mt-2 text-cream/60">Tiền hiện có: <b className="lcd-amber">{formatVND(s.money)}</b> · Danh tiếng {Math.round(s.reputation)} · Khách quen thân: {regularsCount()}</div>
            {s.money < 0 && <div className="mt-1 text-speaker">⚠ Quán đang âm tiền. Âm 2 ngày liên tiếp sẽ phải đóng cửa.</div>}
            {!s.settings.autoRestock && Object.values(s.inventory).some((v) => v < 6) && <div className="mt-1 text-amber">⚠ Kho sắp cạn — nhập hàng trước khi mở cửa.</div>}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-cream/55">{isLast ? 'Mùa giải đã kết thúc…' : `Ngày mai: ${WEEKDAY_VN[weekdayOf(s.day + 1)]} — ${next.name}. ${next.desc}`}</div>
          <div className="flex gap-2">
            <button className="btn text-xs" onClick={() => setG({ panel: 'upgrades' })}>Nâng cấp</button>
            <button className="btn text-xs" onClick={() => setG({ panel: 'stock' })}>Nhập hàng</button>
            <button className="btn-neon text-xs" onClick={() => { AudioEngine.sfxPlay('success'); GameStateManager.nextDay(); }}>{isLast ? 'Xem kết thúc ▸' : 'Ngày tiếp theo ▸'}</button>
          </div>
        </div>
      </Panel>
    </div>
  );
}

export function EndingScreen() {
  const id = useGame((s) => s.endingId);
  const [line, setLine] = useState(0);
  const [credits, setCredits] = useState(false);
  const e = id ? ENDINGS[id] : null;
  useEffect(() => {
    if (!e) return;
    setLine(0);
    setCredits(false);
    const t = setInterval(() => setLine((l) => {
      if (l + 1 >= e.lines.length) {
        clearInterval(t);
        setTimeout(() => setCredits(true), 4500);
        return l;
      }
      return l + 1;
    }), 4200);
    return () => clearInterval(t);
  }, [e]);
  useEffect(() => {
    if (id !== 'dong_cua' || !e) return;
    // final cut: listen to the record, switch off the neon, pull the door
    const t1 = setTimeout(() => setG((s) => ({ setup: { ...s.setup, neon: false } })), 13000);
    const t2 = setTimeout(() => setG((s) => ({ setup: { ...s.setup, fans: false, doorOpen: 0, speakers: false } })), 17000);
    const t3 = setTimeout(() => AudioEngine.setEnvironment({ speakers: false, fans: false }), 18500);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [id, e]);
  if (!e) return null;
  return (
    <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-end bg-gradient-to-b from-transparent via-transparent to-ink/90 p-6">
      {!credits ? (
        <div className="mb-[12vh] max-w-2xl text-center">
          <div className="font-display text-xs uppercase tracking-[0.5em] text-cream/50">{e.subtitle}</div>
          <div className="mt-1 font-display text-5xl font-bold tracking-widest" style={{ color: e.color, textShadow: `0 0 24px ${e.color}` }}>{e.title}</div>
          <p key={line} className="fade-in mt-6 text-lg leading-relaxed text-cream/90">{e.lines[line]}</p>
          <button className="btn mt-6 text-xs" onClick={() => setCredits(true)}>Bỏ qua ▸</button>
        </div>
      ) : (
        <Credits ending={e.title} />
      )}
    </div>
  );
}

export function Credits({ ending }: { ending?: string }) {
  const regulars = CHARACTERS.filter((c) => c.regular);
  return (
    <div className="pointer-events-auto absolute inset-0 overflow-hidden bg-ink/85">
      <div className="credits-roll absolute inset-x-0 top-0 flex flex-col items-center gap-6 text-center">
        <Logo small />
        {ending && <div className="font-display text-lg tracking-[0.4em] text-amber">{ending}</div>}
        <div className="flex flex-col gap-1 text-sm text-cream/80">
          <div className="panel-title">Game design · Code · 3D · Âm thanh</div>
          <div>Được tạo hoàn toàn bằng code: React Three Fiber, Web Audio API và Blender Python (bpy).</div>
          <div>Mọi mô hình, chất liệu và âm nhạc đều được tạo thủ tục — không dùng tài nguyên có bản quyền.</div>
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <div className="panel-title">Khách quen</div>
          {regulars.map((c) => <div key={c.id}><b className="text-amber">{c.name}</b> — <span className="text-cream/60">{c.job}</span></div>)}
          <div><b className="text-amber">Long</b> — <span className="text-cream/60">chủ quán, DJ, là bạn</span></div>
          <div><b className="text-amber">Kai</b> — <span className="text-cream/60">DJ khách mời tối thứ Sáu</span></div>
        </div>
        <div className="text-sm text-cream/70">Cảm ơn bạn đã thức cùng con phố.</div>
        <div className="neon-sub font-display text-xl tracking-[0.3em]">TẦN SỐ 0</div>
      </div>
      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">
        <button className="btn text-xs" onClick={() => GameStateManager.backToMenu()}>Về màn hình chính</button>
      </div>
    </div>
  );
}

/**
 * Drives the static boot screen from index.html (painted before any JS) instead of mounting a second one:
 * progress text/bar while the GLBs load, a clear message when WebGL2 is missing, fade-out when the scene is ready.
 */
export function LoadingScreen() {
  const { progress, active } = useProgress();
  const warm = useWarm((s) => s.warm);
  const done = !active && progress >= 100 && warm;
  useEffect(() => {
    const boot = document.getElementById('boot');
    if (!boot) return;
    const p = Math.round(progress);
    const bar = document.getElementById('boot-bar');
    const text = document.getElementById('boot-text');
    if (bar) bar.style.width = `${Math.max(4, p)}%`;
    if (text) text.textContent = `Đang lên đèn… ${p}%`;
    if (!done) return;
    boot.classList.add('done');
    const t = setTimeout(() => boot.remove(), 520);
    return () => clearTimeout(t);
  }, [progress, done]);
  useEffect(() => {
    const c = document.createElement('canvas');
    if (!c.getContext('webgl2')) document.getElementById('boot')?.classList.add('err');
  }, []);
  return null;
}
