/** In-game debug panel (F9). Dev / QA builds only — see src/debug/flags.ts. */
import { useEffect, useState } from 'react';
import { useGame } from '../stores/gameStore';
import { DebugTools, CLIPS, EVENT_IDS, SPAWNABLE } from './DebugTools';
import { EVENT_MAP } from '../events/EventSystem';
import { WEEKDAY_VN, clockString } from '../data/world';
import type { ClipName, Weekday } from '../types';
import type { EndingId } from '../systems/GameStateManager';

const ENDINGS: [EndingId, string][] = [['tan_so_0', 'Tần Số 0'], ['hoa_tan', 'Hòa Tan'], ['dong_cua', 'Đóng Cửa']];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-white/5 py-1.5">
      <span className="w-20 shrink-0 text-[10px] uppercase tracking-wider text-amber/80">{label}</span>
      {children}
    </div>
  );
}

const B = ({ children, onClick, on, testid, title }: { children: React.ReactNode; onClick: () => void; on?: boolean; testid?: string; title?: string }) => (
  <button data-testid={testid} title={title} onClick={onClick} className={`rounded border px-1.5 py-0.5 text-[10px] ${on ? 'border-neon bg-neon/20 text-neon' : 'border-white/15 text-cream/80 hover:bg-white/10'}`}>
    {children}
  </button>
);

export default function DebugPanel() {
  const [open, setOpen] = useState(false);
  const [clip, setClip] = useState<ClipName>('Dance');
  const [who, setWho] = useState('walkin');
  const [log, setLog] = useState('');
  const s = {
    phase: useGame((st) => st.phase),
    minute: useGame((st) => Math.floor(st.minute)),
    day: useGame((st) => st.day),
    speed: useGame((st) => st.speed),
    money: useGame((st) => st.money),
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F9' || (e.key === '`' && e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const say = (t: string) => setLog(t);
  if (!open) {
    return (
      <button data-testid="debug-toggle" onClick={() => setOpen(true)} className="pointer-events-auto absolute bottom-1 left-1 z-[90] rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9px] text-amber/70 hover:text-amber">
        DEBUG (F9)
      </button>
    );
  }
  const playing = s.phase === 'playing';
  return (
    <div data-testid="debug-panel" className="pointer-events-auto absolute left-1 top-1 z-[90] max-h-[96vh] w-[min(380px,96vw)] overflow-y-auto rounded-xl border border-amber/40 bg-black/90 p-2 font-mono text-cream shadow-2xl">
      <div className="mb-1 flex items-center justify-between">
        <b className="text-xs text-amber">DEBUG · dev/QA build</b>
        <span className="text-[10px] text-cream/60">{s.phase} · ngày {s.day} · {clockString(s.minute)} · x{s.speed}</span>
        <button className="px-1 text-cream/60" onClick={() => setOpen(false)} aria-label="Đóng debug">✕</button>
      </div>
      {!playing && <div className="mb-1 text-[10px] text-speaker">Phần lớn công cụ cần một ván đang chơi (New Game).</div>}
      <Row label="Thời gian">
        {([1, 4, 8, 16, 32] as const).map((v) => <B key={v} on={s.speed === v} onClick={() => DebugTools.setSpeed(v)}>x{v}</B>)}
        {[0, 30, 120, 240, 300, 325].map((m) => <B key={m} onClick={() => DebugTools.setMinute(m)}>{clockString(m)}</B>)}
        <B onClick={() => DebugTools.fastForward(30).then((m) => say(`→ ${clockString(m)}`))}>+30′</B>
      </Row>
      <Row label="Thứ">
        {WEEKDAY_VN.map((d, i) => <B key={d} title={d} onClick={() => { DebugTools.setWeekday(i as Weekday); say(`Bắt đầu lại đêm: ${d}`); }}>{i === 6 ? 'CN' : `T${i + 2}`}</B>)}
      </Row>
      <Row label="Khách">
        <select className="bg-black text-[10px]" value={who} onChange={(e) => setWho(e.target.value)}>
          {SPAWNABLE.map((id) => <option key={id} value={id}>{id}</option>)}
        </select>
        <B onClick={() => say(`spawn uid ${DebugTools.spawn(who)}`)}>Đi tới</B>
        <B onClick={() => say(`seated uid ${DebugTools.spawn(who, { seated: true })}`)}>Ngồi ngay</B>
        <B onClick={() => say(`takeaway uid ${DebugTools.spawn('walkin', { takeaway: true })}`)}>Xe mang đi</B>
        <B onClick={() => { const r = DebugTools.offerDialogue(who); say(r ? `hội thoại ${r.dialogueId}` : 'không có hội thoại phù hợp'); }}>Hội thoại</B>
      </Row>
      <Row label="Sự kiện">
        {EVENT_IDS.map((id) => <B key={id} testid={`dbg-ev-${id}`} onClick={() => say(DebugTools.triggerEvent(id) ? `▶ ${EVENT_MAP[id].title}` : `✕ ${id}`)}>{id}</B>)}
      </Row>
      <Row label="Animation">
        <select className="bg-black text-[10px]" value={clip} onChange={(e) => setClip(e.target.value as ClipName)}>
          {CLIPS.map((c) => <option key={c}>{c}</option>)}
        </select>
        <B onClick={() => DebugTools.playStaffClip(clip)}>Long</B>
        <B onClick={() => DebugTools.playCustomerClip(clip)}>Khách test</B>
        <B onClick={() => { DebugTools.playStaffClip(null); DebugTools.clearDebugCustomer(); }}>Trả lại</B>
      </Row>
      <Row label="Tiền">
        {[-1_000_000, -100_000, 100_000, 1_000_000, 10_000_000].map((v) => <B key={v} onClick={() => DebugTools.addMoney(v)}>{v > 0 ? '+' : ''}{v / 1000}k</B>)}
        <B onClick={() => DebugTools.setMoney(0)}>=0</B>
        <span className="text-[10px] text-amber">{s.money.toLocaleString('vi-VN')}đ</span>
      </Row>
      <Row label="Ánh sáng">
        <B on={false} onClick={() => DebugTools.setLightPreset(null)}>Theo giờ</B>
        {DebugTools.lightPresets().map((p) => <B key={p.i} onClick={() => DebugTools.setLightPreset(p.i)}>{p.label.split(' · ')[0]}</B>)}
      </Row>
      <Row label="Ending">
        {ENDINGS.map(([id, l]) => <B key={id} onClick={() => DebugTools.playEnding(id)}>▶ {l}</B>)}
        {ENDINGS.map(([id, l]) => <B key={`s${id}`} onClick={() => say(`đã dựng trạng thái → decideEnding = ${DebugTools.stageEnding(id)} (kết thúc đêm để xem)`)}>đk {l}</B>)}
      </Row>
      {log && <div className="mt-1 text-[10px] text-neon">{log}</div>}
    </div>
  );
}
