import { useEffect, useRef, useState } from 'react';
import { useGame, setG, G } from '../stores/gameStore';
import { DialogueSystem } from '../systems/DialogueSystem';
import { CHARACTER_MAP } from '../data/characters';
import { EventSystem } from '../events/EventSystem';
import { sim } from '../gameplay/sim';
import { EXPRESSION_NODES } from '../systems/AnimationSystem';

const EXPR_EMOJI: Record<string, string> = { happy: '😊', neutral: '😐', sad: '😔', angry: '😠' };

export function DialogueBox() {
  const active = useGame((s) => s.activeDialogue);
  const [typed, setTyped] = useState('');
  const cur = active ? DialogueSystem.current() : null;
  const text = cur?.node.text ?? '';
  const timer = useRef<number | null>(null);
  useEffect(() => {
    setTyped('');
    if (!text) return;
    let i = 0;
    timer.current = window.setInterval(() => {
      i += 2;
      setTyped(text.slice(0, i));
      if (i >= text.length && timer.current) clearInterval(timer.current);
    }, 16);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [text, active?.nodeId]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!G().activeDialogue) return;
      const c = DialogueSystem.current();
      if (!c) return;
      if (c.node.choices && /^[1-4]$/.test(e.key)) DialogueSystem.choose(Number(e.key) - 1);
      else if (!c.node.choices && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        DialogueSystem.advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (!active || !cur) return null;
  const { def, node } = cur;
  const speaker = node.speaker === 'long' ? CHARACTER_MAP.long : node.speaker === 'narrator' ? null : CHARACTER_MAP[node.speaker];
  const isWalkin = def.character === 'walkin';
  const c = active.customerUid !== null ? sim.customers.find((x) => x.uid === active.customerUid) : null;
  const name = node.speaker === 'narrator' ? '' : isWalkin && node.speaker === 'walkin' ? c?.name ?? 'Khách' : speaker?.name ?? '';
  const expr = node.expression ?? c?.mood ?? 'neutral';
  if (c && node.expression) c.mood = node.expression;
  void EXPRESSION_NODES;
  const done = typed.length >= text.length;
  const rel = G().relationships[def.character];
  return (
    <div className="pointer-events-auto absolute inset-x-0 bottom-0 flex justify-center p-2 sm:p-4" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 12px)' }}>
      <div data-testid="dialogue-box" className="panel grain relative w-[min(860px,98vw)] fade-in p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {name && (
              <>
                <span className="grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-white/5 text-lg">{node.speaker === 'long' ? '🎧' : EXPR_EMOJI[expr]}</span>
                <div>
                  <div className="font-display text-sm uppercase tracking-widest text-amber">{name}</div>
                  <div className="text-[10px] text-cream/50">{node.speaker === 'long' ? 'Bạn' : speaker?.job ?? ''}{rel && node.speaker !== 'long' && !isWalkin ? ` · ♥ ${rel.affinity}` : ''}</div>
                </div>
              </>
            )}
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-widest text-cream/40">{def.secret ? '🔒 Bí mật' : def.arc ? `Tuyến ${CHARACTER_MAP[def.character]?.name ?? ''}` : 'Trò chuyện'}</div>
            <div className="text-[11px] text-cream/70">{def.title.replace('🔒 ', '')}</div>
          </div>
        </div>
        <p className={`min-h-[3.2em] text-[15px] leading-relaxed ${node.speaker === 'narrator' ? 'italic text-cream/70' : 'text-cream'}`} onClick={() => !done && setTyped(text)}>
          {node.speaker !== 'narrator' && '“'}{typed}{node.speaker !== 'narrator' && done && '”'}
        </p>
        {node.choices && done ? (
          <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {node.choices.map((ch, i) => (
              <button key={i} className="btn justify-start !py-2 text-left text-[13px]" onClick={() => DialogueSystem.choose(i)}>
                <span className="font-mono text-neon">{i + 1}</span> {ch.text}
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-2 flex justify-end">
            <button className="btn-neon !py-1.5 text-xs" onClick={() => (done ? DialogueSystem.advance() : setTyped(text))}>
              {done ? (node.next ? 'Tiếp ▸' : 'Kết thúc') : '▸▸'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function EventBanner() {
  const ev = useGame((s) => s.activeEvent);
  if (!ev) return null;
  const patrol = ev.countdown !== undefined;
  return (
    <div data-testid="event-banner" className="pointer-events-auto absolute left-1/2 top-[86px] z-20 w-[min(520px,94vw)] -translate-x-1/2 fade-in">
      <div className={`panel grain relative p-3 ${patrol ? '!border-speaker/70' : '!border-amber/40'}`} style={patrol ? { boxShadow: '0 0 30px rgba(217,52,52,.45)' } : undefined}>
        <div className="flex items-center justify-between">
          <div className="font-display text-sm uppercase tracking-widest text-amber">{patrol ? '🚨 ' : '⚡ '}{ev.title}</div>
          {patrol && <div className="lcd text-2xl !text-speaker" style={{ textShadow: '0 0 10px #D93434' }}>{Math.ceil(ev.countdown ?? 0)}</div>}
        </div>
        <p className="mt-1 text-[13px] text-cream/85">{ev.desc}</p>
        {!!ev.choices?.length && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {ev.choices.map((c) => (
              <button key={c.id} className="btn !py-1.5 text-xs" onClick={() => EventSystem.choose(c.id)}>
                {c.label}
                {c.hint && <span className="text-[10px] text-cream/45">{c.hint}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function Toasts() {
  const toasts = useGame((s) => s.toasts);
  return (
    <div className="pointer-events-none absolute right-2 top-[78px] z-30 flex w-[min(340px,80vw)] flex-col items-end gap-1.5 sm:right-3">
      {toasts.map((t) => (
        <div key={t.id} className={`panel fade-in !rounded-xl px-3 py-2 text-xs ${t.tone === 'good' ? '!border-neon/40 text-neon' : t.tone === 'bad' ? '!border-speaker/50 text-[#ff8c8c]' : 'text-cream/85'}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function FpsMeter() {
  const show = useGame((s) => s.settings.showFps);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!show) return;
    const id = setInterval(() => {
      if (ref.current) ref.current.textContent = `${sim.frameStats.fps} FPS · ${sim.frameStats.drawCalls} draw · ${(sim.frameStats.triangles / 1000).toFixed(0)}k tris`;
    }, 500);
    return () => clearInterval(id);
  }, [show]);
  if (!show) return null;
  return <div ref={ref} className="pointer-events-none absolute bottom-1 right-2 z-50 font-mono text-[10px] text-neon/80" />;
}

export function HiddenUIHint() {
  const hidden = useGame((s) => s.settings.uiHidden);
  if (!hidden) return null;
  return (
    <button className="pointer-events-auto absolute bottom-3 right-3 z-40 chip !px-3 !py-1.5 opacity-60 hover:opacity-100" onClick={() => setG((s) => ({ settings: { ...s.settings, uiHidden: false } }))}>
      👁 Hiện UI (H)
    </button>
  );
}
