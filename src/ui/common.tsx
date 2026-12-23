import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { setG } from '../stores/gameStore';
import { AudioEngine } from '../audio/AudioEngine';

export function Panel({ title, children, onClose, className = '', wide = false, right }: { title: string; children: ReactNode; onClose?: () => void; className?: string; wide?: boolean; right?: ReactNode }) {
  return (
    <div className={`pointer-events-auto panel grain relative fade-in flex flex-col max-h-[78vh] ${wide ? 'w-[min(1080px,96vw)]' : 'w-[min(560px,96vw)]'} ${className}`}>
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-neon shadow-neon" />
          <h2 className="font-display text-sm uppercase tracking-[0.22em] text-cream">{title}</h2>
        </div>
        <div className="flex items-center gap-2">
          {right}
          {onClose && (
            <button
              className="rounded-lg px-2 py-1 text-cream/60 hover:bg-white/10 hover:text-cream"
              onClick={() => {
                AudioEngine.sfxPlay('click');
                onClose();
              }}
              aria-label="Đóng"
            >
              ✕
            </button>
          )}
        </div>
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
    </div>
  );
}

export const closePanel = () => setG({ panel: null, focus: { kind: 'overview' } });

export function Meter({ value, color, label, sub, danger = false }: { value: number; color: string; label: string; sub?: string; danger?: boolean }) {
  const segs = 20;
  const on = Math.round((value / 100) * segs);
  return (
    <div className="min-w-0 flex-1">
      <div className="mb-1 flex items-baseline justify-between gap-2 text-[10px] uppercase tracking-wider">
        <span className="text-cream/70">{label}</span>
        <span className="font-mono text-cream/90">{Math.round(value)}</span>
      </div>
      <div className="flex gap-[2px]">
        {Array.from({ length: segs }, (_, i) => (
          <div
            key={i}
            className="h-2.5 flex-1 rounded-[2px]"
            style={{
              background: i < on ? color : 'rgba(255,255,255,.07)',
              boxShadow: i < on ? `0 0 6px ${color}` : 'none',
              opacity: i < on ? (danger && i > segs * 0.8 ? 1 : 0.55 + (i / segs) * 0.45) : 1,
            }}
          />
        ))}
      </div>
      {sub && <div className="mt-0.5 truncate text-[10px] text-cream/50">{sub}</div>}
    </div>
  );
}

/** Analog rotary knob: drag vertically (or use the wheel), double-click to reset. */
export function Knob({
  value, min = 0, max = 1, onChange, label, size = 40, color = '#A8FF60', format, def,
}: {
  value: number; min?: number; max?: number; onChange: (v: number) => void; label?: string; size?: number; color?: string;
  format?: (v: number) => string; def?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; x: number; v: number } | null>(null);
  const t = (value - min) / (max - min);
  const ang = -135 + t * 270;
  const set = useCallback((v: number) => onChange(Math.max(min, Math.min(max, v))), [onChange, min, max]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      set(value - Math.sign(e.deltaY) * (max - min) * 0.03);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [value, set, max, min]);
  const r = size / 2 - 4;
  const arc = (a0: number, a1: number) => {
    const p = (a: number) => [size / 2 + r * Math.cos(((a - 90) * Math.PI) / 180), size / 2 + r * Math.sin(((a - 90) * Math.PI) / 180)];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  };
  return (
    <div className="flex select-none flex-col items-center gap-0.5" title={label}>
      <div
        ref={ref}
        className="relative cursor-ns-resize touch-none"
        style={{ width: size, height: size }}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, x: e.clientX, v: value };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const d = (drag.current.y - e.clientY + (e.clientX - drag.current.x) * 0.5) / 150;
          set(drag.current.v + d * (max - min));
        }}
        onPointerUp={() => (drag.current = null)}
        onDoubleClick={() => def !== undefined && set(def)}
      >
        <svg width={size} height={size} className="absolute inset-0">
          <path d={arc(-135, 135)} stroke="rgba(255,255,255,.12)" strokeWidth={3} fill="none" strokeLinecap="round" />
          {t > 0.005 && <path d={arc(-135, ang)} stroke={color} strokeWidth={3} fill="none" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 3px ${color})` }} />}
        </svg>
        <div
          className="absolute rounded-full"
          style={{
            inset: 7,
            background: 'radial-gradient(circle at 35% 30%, #fff8ea, #d9ccb4 55%, #a89a82)',
            boxShadow: '0 2px 5px rgba(0,0,0,.6), inset 0 -2px 3px rgba(0,0,0,.25)',
            transform: `rotate(${ang}deg)`,
          }}
        >
          <div className="absolute left-1/2 top-[3px] h-[35%] w-[2px] -translate-x-1/2 rounded bg-ink" />
        </div>
      </div>
      {label && <div className="text-[10px] uppercase tracking-wider text-cream/55">{label}</div>}
      {format && <div className="font-mono text-[10px] text-cream/80">{format(value)}</div>}
    </div>
  );
}

/** Vertical fader with LED thumb. */
export function Fader({ value, onChange, height = 120, color = '#A8FF60' }: { value: number; onChange: (v: number) => void; height?: number; color?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const update = (clientY: number) => {
    const el = ref.current;
    if (!el) return;
    const rc = el.getBoundingClientRect();
    onChange(Math.max(0, Math.min(1, 1 - (clientY - rc.top - 8) / (rc.height - 16))));
  };
  return (
    <div
      ref={ref}
      className="relative w-9 cursor-pointer touch-none"
      style={{ height }}
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        update(e.clientY);
      }}
      onPointerMove={(e) => e.buttons && update(e.clientY)}
      onDoubleClick={() => onChange(0.7)}
    >
      <div className="absolute left-1/2 top-2 bottom-2 w-1.5 -translate-x-1/2 rounded-full bg-black/70 shadow-inner" />
      {[0, 0.25, 0.5, 0.75, 1].map((m) => (
        <div key={m} className="absolute left-0 h-px w-2 bg-white/20" style={{ top: 8 + (1 - m) * (height - 16) }} />
      ))}
      <div
        className="absolute left-1/2 h-5 w-8 -translate-x-1/2 -translate-y-1/2 rounded-md border border-black/50"
        style={{
          top: 8 + (1 - value) * (height - 16),
          background: 'linear-gradient(180deg,#3a3f46,#1c2026)',
          boxShadow: '0 3px 6px rgba(0,0,0,.6)',
        }}
      >
        <div className="absolute left-1 right-1 top-1/2 h-[2px] -translate-y-1/2 rounded" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
      </div>
    </div>
  );
}

export function Toggle({ on, onClick, label, color = 'neon' }: { on: boolean; onClick: () => void; label: string; color?: 'neon' | 'amber' | 'red' }) {
  const c = color === 'neon' ? '#A8FF60' : color === 'amber' ? '#FFC857' : '#D93434';
  return (
    <button
      onClick={onClick}
      className="rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition"
      style={{ borderColor: on ? c : 'rgba(255,255,255,.12)', color: on ? '#101418' : 'rgba(245,235,216,.6)', background: on ? c : 'rgba(255,255,255,.04)', boxShadow: on ? `0 0 8px ${c}` : 'none' }}
    >
      {label}
    </button>
  );
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: 'good' | 'bad' }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-cream/50">{label}</div>
      <div className={`font-mono text-base ${tone === 'good' ? 'text-neon' : tone === 'bad' ? 'text-speaker' : 'text-cream'}`}>{value}</div>
    </div>
  );
}
