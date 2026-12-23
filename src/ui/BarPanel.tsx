import { useEffect, useRef, useState } from 'react';
import { useGame, setG } from '../stores/gameStore';
import { Panel, closePanel } from './common';
import { GARNISHES, GLASSES, INGREDIENTS, RECIPE_MAP, STOCK_INFO, canMake } from '../data/menu';
import { BarSystem, emptyCraft, evaluateCraft, quickQuality, type CraftState } from '../systems/BarSystem';
import { sim } from '../gameplay/sim';
import { AudioEngine } from '../audio/AudioEngine';
import { CHARACTER_MAP } from '../data/characters';
import type { StockKey } from '../types';

const STEPS = ['Ly', 'Nguyên liệu', 'Đá', 'Đường', 'Rót', 'Khuấy / Lắc', 'Trang trí', 'Phục vụ'];

function Cup({ c, color }: { c: CraftState; color: string }) {
  const tall = c.glass === 'ly_cao';
  const plastic = c.glass === 'nhua';
  return (
    <div className="relative mx-auto" style={{ width: tall ? 70 : 84, height: tall ? 150 : 120 }}>
      <div
        className="absolute inset-0 overflow-hidden border-2 border-white/40"
        style={{ borderRadius: plastic ? '6px 6px 18px 18px' : '4px 4px 12px 12px', clipPath: plastic ? 'polygon(0 0,100% 0,88% 100%,12% 100%)' : undefined, background: 'rgba(200,230,240,.06)' }}
      >
        <div className="absolute bottom-0 left-0 right-0 transition-all duration-150" style={{ height: `${c.fill * 100}%`, background: `linear-gradient(180deg, ${color}cc, ${color})` }} />
        {Array.from({ length: c.ice * 2 }, (_, i) => (
          <div key={i} className="absolute h-4 w-4 rotate-12 rounded-[3px] border border-white/60 bg-white/25" style={{ left: 8 + (i % 3) * 18, bottom: 10 + Math.floor(i / 3) * 16 }} />
        ))}
      </div>
      {c.garnish === 'lat_chanh' && <div className="absolute -right-2 top-1 h-7 w-7 rounded-full border-4 border-lime-300 bg-lime-200/70" />}
      {c.garnish === 'lat_dao' && <div className="absolute -right-2 top-1 h-6 w-8 rounded-full bg-orange-300" />}
      {c.garnish === 'la_bac_ha' && <div className="absolute right-2 -top-3 text-xl">🌿</div>}
      {c.garnish === 'ong_hut' && <div className="absolute -top-8 right-4 h-16 w-1.5 rotate-12 rounded bg-pink-400" />}
      {!c.glass && <div className="absolute inset-0 grid place-items-center text-xs text-cream/40">chọn ly</div>}
    </div>
  );
}

export function BarPanel() {
  const orders = useGame((s) => s.orders);
  const inv = useGame((s) => s.inventory);
  const prepped = useGame((s) => s.setup.coffeePrepped);
  const [sel, setSel] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [c, setC] = useState<CraftState>(emptyCraft());
  const [result, setResult] = useState<{ q: number; notes: string[] } | null>(null);
  const [showRecipe, setShowRecipe] = useState(true);
  const pouring = useRef<number | null>(null);
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((x) => x + 1), 400);
    return () => clearInterval(id);
  }, []);
  const ticket = orders.find((o) => o.uid === sel) ?? null;
  const recipe = ticket ? RECIPE_MAP[ticket.drink] : null;
  const cust = ticket ? sim.customers.find((x) => x.uid === ticket.uid) : null;
  const def = cust ? CHARACTER_MAP[cust.defId] : null;
  useEffect(() => {
    if (sel === null && orders.length) setSel(orders.find((o) => !sim.craftQueue.some((j) => j.uid === o.uid))?.uid ?? null);
    if (sel !== null && !orders.some((o) => o.uid === sel)) {
      setSel(null);
      setStep(0);
      setC(emptyCraft());
      setResult(null);
    }
  }, [orders, sel]);
  const up = (p: Partial<CraftState>) => setC((x) => ({ ...x, ...p }));
  const startPour = () => {
    if (pouring.current) return;
    AudioEngine.sfxPlay('pour');
    pouring.current = window.setInterval(() => setC((x) => ({ ...x, fill: Math.min(1.05, x.fill + 0.018) })), 30);
  };
  const stopPour = () => {
    if (pouring.current) clearInterval(pouring.current);
    pouring.current = null;
  };
  const serve = () => {
    if (!ticket || !recipe) return;
    const ev = evaluateCraft(ticket.drink, c, cust?.sugarPref);
    setResult({ q: ev.quality, notes: ev.notes });
    BarSystem.serveHandmade(ticket.uid, ticket.drink, ev.quality);
    setTimeout(() => {
      setResult(null);
      setSel(null);
      setStep(0);
      setC(emptyCraft());
    }, 1600);
  };
  const knowsTaste = cust && def && cust.defId !== 'walkin' && (useGame.getState().relationships[cust.defId]?.affinity ?? 0) >= 5;

  return (
    <Panel title="Quầy pha chế" wide onClose={closePanel} right={<span className="chip">Cà phê pha sẵn: {prepped}</span>}>
      <div className="flex flex-col gap-3 md:flex-row">
        {/* tickets */}
        <div className="flex w-full flex-col gap-1.5 md:w-64">
          <div className="flex items-center justify-between">
            <span className="panel-title">Order ({orders.length})</span>
            <button className="btn !px-2 !py-1 text-[11px]" disabled={!orders.length} onClick={() => BarSystem.quickCraftAll()} title={`Long pha tự động, chất lượng ${Math.round(quickQuality() * 100)}%`}>
              ⚡ Pha nhanh tất cả
            </button>
          </div>
          {!orders.length && <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-cream/50">Chưa có order. Khách sẽ gọi món khi ngồi xuống.</div>}
          <div className="scroll-thin flex max-h-[46vh] flex-col gap-1.5 overflow-y-auto pr-1">
            {orders.map((o) => {
              const cu = sim.customers.find((x) => x.uid === o.uid);
              const q = sim.craftQueue.find((j) => j.uid === o.uid);
              const p = cu?.patience ?? 0;
              const ok = canMake(o.drink, inv);
              return (
                <div key={o.uid} className={`rounded-xl border p-2 text-xs transition ${sel === o.uid ? 'border-neon/60 bg-neon/5' : 'border-white/10 bg-white/[0.03]'}`}>
                  <button className="w-full text-left" onClick={() => { setSel(o.uid); setStep(0); setC(emptyCraft()); }}>
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full" style={{ background: RECIPE_MAP[o.drink].color }} />
                      <span className="font-semibold">{RECIPE_MAP[o.drink].name}</span>
                      {o.takeaway && <span title="Mang đi">🛵</span>}
                    </div>
                    <div className="mt-0.5 text-cream/60">{o.name}</div>
                    <div className="mt-1 h-1 overflow-hidden rounded bg-white/10">
                      <div className="h-full" style={{ width: `${p}%`, background: p > 40 ? '#A8FF60' : p > 20 ? '#FFC857' : '#D93434' }} />
                    </div>
                  </button>
                  <div className="mt-1.5 flex gap-1">
                    {q ? (
                      <span className="text-[10px] text-neon">⏳ Long đang pha… {Math.max(0, Math.ceil(q.doneAt - sim.realTime))}s</span>
                    ) : (
                      <button className="btn !px-2 !py-0.5 text-[10px]" disabled={!ok} onClick={() => BarSystem.quickCraft(o.uid)}>
                        {ok ? '⚡ Pha nhanh' : 'Hết nguyên liệu'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-1 rounded-xl border border-white/10 p-2 text-[10px] text-cream/60">
            <div className="panel-title mb-1">Kho</div>
            <div className="grid grid-cols-2 gap-x-2">
              {(Object.keys(STOCK_INFO) as StockKey[]).map((k) => (
                <div key={k} className={`flex justify-between ${inv[k] < 4 ? 'text-speaker' : ''}`}>
                  <span>{STOCK_INFO[k].name}</span>
                  <span className="font-mono">{inv[k]}</span>
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex gap-1">
              <button className="btn !px-2 !py-0.5 text-[10px]" onClick={() => setG({ panel: 'stock' })}>Nhập hàng</button>
              <button className="btn !px-2 !py-0.5 text-[10px]" onClick={() => BarSystem.prepCoffee()}>Pha sẵn phin (6 cà phê)</button>
            </div>
          </div>
        </div>
        {/* crafting */}
        <div className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/25 p-3">
          {!ticket || !recipe ? (
            <div className="grid h-full min-h-[260px] place-items-center text-center text-sm text-cream/50">
              Chọn một order để tự tay pha chế.<br />
              <span className="text-[11px]">Pha tay đúng công thức được tip nhiều hơn “Pha nhanh”.</span>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="flex w-full flex-col items-center gap-2 sm:w-40">
                <Cup c={c} color={recipe.color} />
                <div className="text-center text-xs">
                  <div className="font-semibold">{recipe.name}</div>
                  <div className="text-cream/50">cho {ticket.name}</div>
                </div>
                {result && (
                  <div className="fade-in text-center">
                    <div className="text-lg">{'★'.repeat(Math.max(1, Math.round(result.q * 5)))}<span className="text-cream/20">{'★'.repeat(5 - Math.max(1, Math.round(result.q * 5)))}</span></div>
                    <div className="text-[10px] text-cream/60">{result.notes.slice(0, 2).join(' · ') || 'Hoàn hảo!'}</div>
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex flex-wrap gap-1">
                  {STEPS.map((s, i) => (
                    <button key={s} onClick={() => setStep(i)} className={`rounded-md px-1.5 py-0.5 text-[10px] ${i === step ? 'bg-neon text-ink' : i < step ? 'bg-white/10 text-cream/70' : 'text-cream/40'}`}>
                      {i + 1}. {s}
                    </button>
                  ))}
                </div>
                <div className="min-h-[150px]">
                  {step === 0 && (
                    <div className="flex flex-wrap gap-2">
                      {GLASSES.map((g) => (
                        <button key={g.id} className={`btn ${c.glass === g.id ? '!border-neon/70 !bg-neon/10' : ''}`} onClick={() => { up({ glass: g.id }); AudioEngine.sfxPlay('click'); setStep(1); }}>
                          {g.name}
                        </button>
                      ))}
                    </div>
                  )}
                  {step === 1 && (
                    <div className="flex flex-wrap gap-1.5">
                      {INGREDIENTS.map((ing) => {
                        const on = c.ingredients.includes(ing.id);
                        return (
                          <button key={ing.id} className={`btn !px-2 !py-1 text-xs ${on ? '!border-neon/70 !bg-neon/10' : ''}`} onClick={() => up({ ingredients: on ? c.ingredients.filter((x) => x !== ing.id) : [...c.ingredients, ing.id] })}>
                            <span className="h-2.5 w-2.5 rounded-full" style={{ background: ing.color }} />
                            {ing.name}
                            <span className="font-mono text-[10px] text-cream/40">{inv[ing.stock]}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {step === 2 && (
                    <div className="flex gap-2">
                      {[0, 1, 2, 3].map((n) => (
                        <button key={n} className={`btn ${c.ice === n ? '!border-neon/70 !bg-neon/10' : ''}`} onClick={() => { up({ ice: n }); AudioEngine.sfxPlay('ice'); }}>
                          {n === 0 ? 'Không đá' : '🧊'.repeat(n)}
                        </button>
                      ))}
                    </div>
                  )}
                  {step === 3 && (
                    <div>
                      <input type="range" min={0} max={100} step={5} value={c.sugar} onChange={(e) => up({ sugar: Number(e.target.value) })} className="w-full" />
                      <div className="mt-1 font-mono text-sm">Đường: {c.sugar}%</div>
                    </div>
                  )}
                  {step === 4 && (
                    <div className="flex flex-col items-start gap-2">
                      <div className="relative h-4 w-full max-w-xs overflow-hidden rounded bg-white/10">
                        <div className="absolute inset-y-0 bg-neon/25" style={{ left: '75%', width: '17%' }} />
                        <div className="absolute inset-y-0 left-0 bg-amber" style={{ width: `${Math.min(100, c.fill * 100)}%` }} />
                      </div>
                      <button
                        className="btn-neon select-none"
                        onPointerDown={startPour}
                        onPointerUp={stopPour}
                        onPointerLeave={stopPour}
                      >
                        Giữ để rót
                      </button>
                      <button className="btn !py-1 text-[11px]" onClick={() => up({ fill: 0 })}>Đổ bỏ, rót lại</button>
                      <div className="text-[11px] text-cream/50">Dừng trong vùng xanh (75–92%). Tràn ly là mất điểm!</div>
                    </div>
                  )}
                  {step === 5 && (
                    <div className="flex flex-col gap-2">
                      <div className="flex gap-2">
                        <button className={`btn ${c.mix === 'stir' ? '!border-neon/70 !bg-neon/10' : ''}`} onClick={() => up({ mix: 'stir', mixCount: c.mix === 'stir' ? c.mixCount + 1 : 1 })}>🥄 Khuấy {c.mix === 'stir' ? `×${c.mixCount}` : ''}</button>
                        <button className={`btn ${c.mix === 'shake' ? '!border-neon/70 !bg-neon/10' : ''}`} onClick={() => { up({ mix: 'shake', mixCount: c.mix === 'shake' ? c.mixCount + 1 : 1 }); AudioEngine.sfxPlay('shake'); }}>🍸 Lắc {c.mix === 'shake' ? `×${c.mixCount}` : ''}</button>
                        <button className={`btn ${c.mix === 'none' ? '!border-neon/70 !bg-neon/10' : ''}`} onClick={() => up({ mix: 'none', mixCount: 0 })}>Để nguyên</button>
                      </div>
                      <div className="text-[11px] text-cream/50">Bấm nhiều lần (4+) để khuấy/lắc đều.</div>
                    </div>
                  )}
                  {step === 6 && (
                    <div className="flex flex-wrap gap-1.5">
                      {GARNISHES.map((g) => (
                        <button key={g.id} className={`btn !py-1 text-xs ${c.garnish === g.id ? '!border-neon/70 !bg-neon/10' : ''}`} onClick={() => up({ garnish: g.id })}>
                          {g.name}
                        </button>
                      ))}
                    </div>
                  )}
                  {step === 7 && (
                    <div className="flex flex-col items-start gap-2">
                      <div className="text-xs text-cream/70">Mang ra cho <b>{ticket.name}</b>.</div>
                      <button className="btn-neon" disabled={!!result} onClick={serve}>🍹 Phục vụ</button>
                    </div>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <button className="btn !py-1 text-[11px]" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>← Trước</button>
                  <button className="btn !py-1 text-[11px]" onClick={() => setShowRecipe((v) => !v)}>{showRecipe ? 'Ẩn' : 'Xem'} công thức</button>
                  <button className="btn !py-1 text-[11px]" disabled={step === 7} onClick={() => setStep((s) => s + 1)}>Tiếp →</button>
                </div>
                {showRecipe && (
                  <div className="mt-2 rounded-lg border border-amber/20 bg-amber/5 p-2 text-[11px] text-cream/80">
                    <b className="text-amber">{recipe.name}</b> — {GLASSES.find((g) => g.id === recipe.glass)?.name}; {recipe.ingredients.map((i) => INGREDIENTS.find((x) => x.id === i)?.name).join(' + ')}; đá {recipe.ice}; đường {recipe.sugar[0]}–{recipe.sugar[1]}%; {recipe.mix === 'shake' ? 'lắc' : recipe.mix === 'stir' ? 'khuấy' : 'không trộn'}; trang trí: {GARNISHES.find((g) => g.id === recipe.garnish)?.name}.
                    {knowsTaste && def && <div className="mt-1 text-neon">Bạn nhớ khẩu vị {def.name}: đường {def.sugarPref[0]}–{def.sugarPref[1]}%.</div>}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}
