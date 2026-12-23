import { useEffect, useState } from 'react';
import { useGame, setG, G } from '../stores/gameStore';
import { Panel, closePanel, Stat } from './common';
import { sim } from '../gameplay/sim';
import { CHARACTERS, CHARACTER_MAP } from '../data/characters';
import { RECIPE_MAP, STOCK_INFO, formatVND } from '../data/menu';
import { DAY_THEMES, UPGRADES, WEEKDAY_VN, clockString, weekdayOf } from '../data/world';
import { UpgradeSystem } from '../systems/UpgradeSystem';
import { EconomySystem } from '../systems/EconomySystem';
import { DialogueSystem, DIALOGUES } from '../systems/DialogueSystem';
import { Actions } from '../gameplay/actions';
import { PRESETS } from '../audio/presets';
import { GENRE_VN } from '../audio/mixMath';
import { EVENT_MAP } from '../events/EventSystem';
import { StaffSystem } from '../systems/StaffSystem';
import { CustomerSystem } from '../systems/CustomerSystem';
import type { StockKey } from '../types';

const STATE_VN: Record<string, string> = {
  arriving: 'Đang tới', queue: 'Chờ chỗ', toSeat: 'Đang vào chỗ', sittingDown: 'Ngồi xuống', seated: 'Đang ngồi', standingUp: 'Đứng dậy',
  leaving: 'Ra về', gone: '', takeaway: 'Mua mang đi', npc: 'Hàng xóm',
};
const MOOD_ICON = { happy: '😊', neutral: '🙂', sad: '😕', angry: '😠' };

export function CustomersPanel() {
  useGame((s) => s.customersVersion);
  const dirty = useGame((s) => s.dirtyTables);
  const [, force] = useState(0);
  // satisfaction / waiting state live in the mutable sim: refresh the list twice a second instead of a manual ↻ button
  useEffect(() => {
    const id = setInterval(() => force((x) => x + 1), 500);
    return () => clearInterval(id);
  }, []);
  const list = sim.customers.filter((c) => c.state !== 'gone');
  return (
    <Panel title={`Khách hàng · ${list.length}`} onClose={closePanel}>
      {dirty.length > 0 && (
        <div className="mb-2 flex items-center justify-between rounded-xl border border-amber/30 bg-amber/5 p-2 text-xs">
          <span>🧽 {dirty.length} chỗ ngồi chưa dọn — khách mới không thể ngồi.</span>
          <button className="btn !px-2 !py-0.5 text-[11px]" onClick={() => Actions.cleanAll()}>Dọn tất cả</button>
        </div>
      )}
      {!list.length && <div className="py-6 text-center text-sm text-cream/50">Vỉa hè đang vắng. Bật neon và mở nhạc để thu hút khách.</div>}
      <div className="flex flex-col gap-1.5">
        {list.map((c) => {
          const def = CHARACTER_MAP[c.defId];
          const rel = G().relationships[c.defId];
          return (
            <div key={c.uid} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2 text-xs">
              <span className="text-lg">{MOOD_ICON[c.mood]}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <b>{c.name}</b>
                  {def?.regular && <span className="chip !py-0 text-[10px] text-amber">khách quen ♥{rel?.affinity ?? 0}</span>}
                  <span className="text-cream/40">{STATE_VN[c.state]}</span>
                </div>
                <div className="text-cream/55">
                  {c.order ? (c.waitingDrink ? `Chờ ${RECIPE_MAP[c.order].name}` : `Đã uống ${c.drinks} ly`) : 'Chưa gọi món'} · thích {c.prefGenres.map((g) => GENRE_VN[g]).join(', ')}
                </div>
                <div className="mt-1 h-1 overflow-hidden rounded bg-white/10">
                  <div className="h-full" style={{ width: `${c.satisfaction}%`, background: c.satisfaction > 70 ? '#A8FF60' : c.satisfaction > 45 ? '#FFC857' : '#D93434' }} />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                {c.dialogueId && !c.talked && c.state === 'seated' && (
                  <button className="btn-neon !px-2 !py-0.5 text-[10px]" onClick={() => DialogueSystem.start(c.dialogueId!, c.uid)}>💬 Trò chuyện</button>
                )}
                <button className="btn !px-2 !py-0.5 text-[10px]" onClick={() => setG({ focus: { kind: 'customer', uid: c.uid } })}>🔍 Xem</button>
                {c.state === 'seated' && (G().minute > 300 || G().closing) && (
                  <button className="btn !px-2 !py-0.5 text-[10px]" onClick={() => CustomerSystem.leave(c, 'được mời về nghỉ.')}>Mời về</button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {dirty.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {dirty.map((d) => (
            <button key={d} className="chip" onClick={() => Actions.cleanTable(d)} disabled={StaffSystem.isCleaning(d)}>
              Ghế {d + 1} {StaffSystem.isCleaning(d) ? '⏳' : '🧽'}
            </button>
          ))}
        </div>
      )}
    </Panel>
  );
}

export function JournalPanel() {
  const [tab, setTab] = useState<'tonight' | 'people' | 'week' | 'stats' | 'events'>('tonight');
  const s = useGame();
  const st = DialogueSystem.stats();
  const arcs = ['linh', 'nam', 'tu'].map((arc) => {
    const all = DIALOGUES.filter((d) => d.arc === arc);
    return { arc, total: all.length, seen: all.filter((d) => s.dialogueHistory.includes(d.id)).length };
  });
  return (
    <Panel title="Nhật ký" onClose={closePanel} wide>
      <div className="mb-3 flex flex-wrap gap-1">
        {([['tonight', 'Đêm nay'], ['people', 'Khách quen'], ['week', 'Lịch tuần'], ['events', 'Sự kiện'], ['stats', 'Thống kê']] as const).map(([k, l]) => (
          <button key={k} className={`btn !py-1 text-xs ${tab === k ? '!border-neon/60 !text-neon' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'tonight' && (
        <div className="flex flex-col gap-1 font-mono text-[11px]">
          {[...s.ledger.log].reverse().map((l, i) => (
            <div key={i} className={l.tone === 'good' ? 'text-neon' : l.tone === 'bad' ? 'text-speaker' : 'text-cream/70'}>
              <span className="text-cream/40">{clockString(l.t)}</span> {l.text}
            </div>
          ))}
        </div>
      )}
      {tab === 'people' && (
        <div className="grid gap-2 sm:grid-cols-2">
          {CHARACTERS.filter((c) => c.id !== 'walkin' && c.id !== 'long').map((c) => {
            const rel = s.relationships[c.id];
            const met = (rel?.visits ?? 0) > 0 || s.dialogueHistory.some((d) => d.startsWith(c.id === 'bac_tu' ? 'tu' : c.id));
            return (
              <div key={c.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <b className="text-sm">{met ? c.name : '???'}</b>
                  <span className={`font-mono ${rel.affinity >= 0 ? 'text-neon' : 'text-speaker'}`}>♥ {rel.affinity}</span>
                </div>
                <div className="text-cream/50">{met ? c.job : 'Chưa gặp'}</div>
                {met && (
                  <>
                    <div className="mt-1 text-cream/70">{c.personality}</div>
                    <div className="mt-1 text-cream/50">Thích: {RECIPE_MAP[c.favoriteDrink].name} · {c.favoriteGenres.map((g) => GENRE_VN[g]).join(', ')} · Hay ghé: {c.schedule.map((d) => WEEKDAY_VN[d].replace('Thứ ', 'T')).join(', ') || 'bất ngờ'}</div>
                    {rel.memories.length > 0 && (
                      <ul className="mt-1 list-disc pl-4 text-amber/90">
                        {rel.memories.map((m) => <li key={m}>{m}</li>)}
                      </ul>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
      {tab === 'week' && (
        <div className="grid gap-2 sm:grid-cols-2">
          {DAY_THEMES.map((t) => (
            <div key={t.day} className={`rounded-xl border p-2.5 text-xs ${weekdayOf(s.day) === t.day ? 'border-neon/50 bg-neon/5' : 'border-white/10'}`}>
              <div className="flex justify-between"><b>{WEEKDAY_VN[t.day]} · {t.name}</b><span className="text-cream/40">{t.vn}</span></div>
              <div className="text-cream/60">{t.desc}</div>
              <div className="mt-1 text-cream/45">Khách ~{t.spawnRate}/giờ · Doanh thu x{t.revenueMult} · Độ nhạy ồn x{t.noiseSensitivity} · Gợi ý: {PRESETS.find((p) => p.id === t.suggestedPreset)?.name}</div>
            </div>
          ))}
        </div>
      )}
      {tab === 'events' && (
        <div className="flex flex-col gap-1 text-xs">
          {!s.eventHistory.length && <div className="text-cream/50">Chưa có sự kiện nào.</div>}
          {[...s.eventHistory].reverse().map((e, i) => (
            <div key={i} className="flex justify-between border-b border-white/5 py-1">
              <span>Ngày {e.day} · {clockString(e.t)} — {EVENT_MAP[e.id]?.title ?? e.id}</span>
              <span className="text-cream/50">{e.outcome ?? ''}</span>
            </div>
          ))}
        </div>
      )}
      {tab === 'stats' && (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Hội thoại" value={`${st.seen}/${st.total}`} />
            <Stat label="Bí mật" value={`${st.secretsSeen}/${st.secrets}`} />
            <Stat label="Bản sắc" value={Math.round(s.identityScore)} tone={s.identityScore >= 50 ? 'good' : 'bad'} />
            <Stat label="Danh tiếng" value={Math.round(s.reputation)} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {arcs.map((a) => (
              <Stat key={a.arc} label={`Tuyến ${a.arc === 'linh' ? 'Linh' : a.arc === 'nam' ? 'Nam' : 'Bác Tư'}`} value={`${a.seen}/${a.total}`} tone={a.seen === a.total ? 'good' : undefined} />
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="text-cream/50"><tr><th>Ngày</th><th>Thu</th><th>Chi</th><th>Khách</th><th>Hài lòng</th><th>Bản sắc</th><th>Heat max</th></tr></thead>
              <tbody>
                {s.dayHistory.map((d) => (
                  <tr key={d.day} className="border-t border-white/5"><td>{d.day}</td><td className="text-neon">{(d.revenue / 1000).toFixed(0)}k</td><td className="text-speaker">{(d.expenses / 1000).toFixed(0)}k</td><td>{d.customers}</td><td>{d.satisfaction}</td><td>{d.identity}</td><td>{d.heat}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Panel>
  );
}

export function UpgradesPanel() {
  const money = useGame((s) => s.money);
  const owned = useGame((s) => s.upgrades);
  return (
    <Panel title="Nâng cấp quán" onClose={closePanel} wide right={<span className="lcd-amber text-sm">{formatVND(money)}</span>}>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {UPGRADES.map((u) => {
          const has = owned.includes(u.id);
          return (
            <div key={u.id} className={`flex flex-col gap-1 rounded-xl border p-3 text-xs ${has ? 'border-neon/40 bg-neon/5' : 'border-white/10 bg-white/[0.03]'}`}>
              <div className="flex items-center gap-2 text-sm"><span className="text-xl">{u.icon}</span><b>{u.name}</b></div>
              <div className="text-cream/60">{u.desc}</div>
              <div className="text-amber/90">{u.effect}</div>
              <div className="mt-auto flex items-center justify-between pt-1">
                <span className="font-mono">{formatVND(u.price)}</span>
                {has ? <span className="chip text-neon">Đã lắp</span> : (
                  <button className="btn-neon !px-3 !py-1 text-[11px]" disabled={money < u.price} onClick={() => UpgradeSystem.buy(u.id)}>Mua</button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex justify-end">
        <button className="btn text-xs" onClick={() => setG({ panel: 'stock' })}>📦 Nhập nguyên liệu →</button>
      </div>
    </Panel>
  );
}

export function StockPanel() {
  const inv = useGame((s) => s.inventory);
  const money = useGame((s) => s.money);
  const suggest = EconomySystem.suggestedRestock(inv);
  return (
    <Panel title="Nhập hàng" onClose={closePanel} right={<span className="lcd-amber text-sm">{formatVND(money)}</span>}>
      <div className="flex flex-col gap-1.5">
        {(Object.keys(STOCK_INFO) as StockKey[]).map((k) => {
          const info = STOCK_INFO[k];
          return (
            <div key={k} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs">
              <div className="flex-1">
                <b>{info.name}</b>
                <div className="text-cream/50">{info.pack} {info.unit} / gói · {formatVND(info.price)}</div>
              </div>
              <span className={`w-12 text-right font-mono ${inv[k] < 5 ? 'text-speaker' : ''}`}>{inv[k]}</span>
              <button className="btn !px-2 !py-1 text-[11px]" disabled={money < info.price} onClick={() => EconomySystem.buyStock(k)}>+1 gói</button>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-cream/60">
        <span>Đá viên được giao 40 phần mỗi tối (đã tính vào chi phí).</span>
        <button
          className="btn-neon !py-1 text-xs"
          disabled={!Object.keys(suggest).length}
          onClick={() => (Object.entries(suggest) as [StockKey, number][]).forEach(([k, n]) => EconomySystem.buyStock(k, n))}
        >
          Nhập theo đề xuất
        </button>
      </div>
    </Panel>
  );
}

export function RecordsPanel() {
  const record = useGame((s) => s.setup.record);
  const day = useGame((s) => s.day);
  const theme = DAY_THEMES[weekdayOf(day)];
  return (
    <Panel title="Thùng đĩa nhạc" onClose={closePanel} wide>
      <div className="mb-2 text-xs text-cream/60">Tối nay: <b className="text-amber">{theme.name}</b> — gợi ý <b>{PRESETS.find((p) => p.id === theme.suggestedPreset)?.name}</b>. Đĩa quyết định phong cách cả 8 kênh nhạc; bạn vẫn chỉnh tay được trong Mixer.</div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PRESETS.map((p) => (
          <button key={p.id} onClick={() => { Actions.chooseRecord(p.id); closePanel(); }} className={`group rounded-xl border p-2 text-left transition ${record === p.id ? 'border-neon/70 bg-neon/10' : 'border-white/10 bg-white/[0.03] hover:-translate-y-0.5 hover:bg-white/[0.07]'}`}>
            <div className="relative mb-2 aspect-square overflow-hidden rounded-lg" style={{ background: `linear-gradient(135deg, ${p.cover[0]}, ${p.cover[1]})` }}>
              <div className="absolute -right-6 top-1/2 h-[80%] w-[80%] -translate-y-1/2 rounded-full bg-black transition group-hover:-right-2" style={{ boxShadow: 'inset 0 0 0 6px #151515, inset 0 0 0 7px #2a2a2a, inset 0 0 0 14px #111, inset 0 0 0 15px #2a2a2a' }}>
                <div className="absolute inset-[38%] rounded-full" style={{ background: p.cover[1] }} />
              </div>
              <div className="absolute bottom-1.5 left-2 font-display text-[11px] font-bold uppercase leading-tight text-ink/80 mix-blend-multiply">{p.name}</div>
            </div>
            <div className="text-xs font-semibold">{p.name}</div>
            <div className="text-[10px] text-cream/50">{p.desc}</div>
            <div className="font-mono text-[10px] text-cream/40">{p.master.bpm} BPM</div>
          </button>
        ))}
      </div>
    </Panel>
  );
}
