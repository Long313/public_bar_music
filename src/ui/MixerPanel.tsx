import { useEffect, useRef } from 'react';
import { useGame, G } from '../stores/gameStore';
import { CHANNELS, PRESETS, type ChannelId, type Styles } from '../audio/presets';
import { MixerController } from '../audio/MixerController';
import { AudioEngine } from '../audio/AudioEngine';
import { Panel, Knob, Fader, Toggle, closePanel } from './common';
import { sim } from '../gameplay/sim';
import { GENRE_VN } from '../audio/mixMath';
import type { Genre } from '../types';

function useMeters(refs: React.MutableRefObject<Record<string, HTMLDivElement | null>>, canvas: React.RefObject<HTMLCanvasElement>, analysis: React.RefObject<HTMLDivElement>) {
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      for (const ch of CHANNELS) {
        const el = refs.current[ch.id];
        if (el) {
          const v = AudioEngine.getChannelLevel(ch.id);
          el.style.height = `${Math.min(100, v * 100)}%`;
          el.style.background = v > 0.85 ? '#D93434' : v > 0.6 ? '#FFC857' : '#A8FF60';
        }
      }
      const lv = AudioEngine.getLevels();
      const vl = refs.current.masterL;
      const vr = refs.current.masterR;
      if (vl) vl.style.width = `${Math.min(100, lv.rms * 100)}%`;
      if (vr) vr.style.width = `${Math.min(100, (lv.rms * 0.92 + lv.high * 0.1) * 100)}%`;
      const cv = canvas.current;
      const f = AudioEngine.getFrequencyData();
      if (cv && f) {
        const ctx = cv.getContext('2d')!;
        const w = cv.width;
        const h = cv.height;
        ctx.clearRect(0, 0, w, h);
        const bars = 48;
        for (let i = 0; i < bars; i++) {
          const idx = Math.floor(Math.pow(i / bars, 1.8) * (f.length * 0.7));
          const v = f[idx] / 255;
          const bh = v * h * 0.9;
          const hue = 90 + (i / bars) * 170;
          ctx.fillStyle = `hsla(${hue}, 90%, 62%, .9)`;
          ctx.fillRect(i * (w / bars) + 1, h - bh, w / bars - 2, bh);
        }
        const wave = AudioEngine.getWaveform();
        if (wave) {
          ctx.strokeStyle = 'rgba(245,235,216,.6)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (let i = 0; i < wave.length; i += 4) {
            const x = (i / wave.length) * w;
            const y = h / 2 + ((wave[i] - 128) / 128) * h * 0.4;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        // beat LED
        ctx.fillStyle = `rgba(217,52,52,${lv.beat})`;
        ctx.beginPath();
        ctx.arc(w - 8, 8, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      const a = analysis.current;
      if (a) {
        const an = sim.analysis;
        a.dataset.l = String(Math.round(an.loudness * 100));
        const set = (k: string, v: number) => {
          const el = a.querySelector(`[data-k="${k}"]`) as HTMLDivElement | null;
          if (el) el.style.width = `${Math.round(v * 100)}%`;
        };
        set('loud', an.loudness);
        set('bass', an.bass);
        set('energy', an.energy);
        set('identity', an.identity);
        const dom = a.querySelector('[data-k="dom"]');
        if (dom) dom.textContent = an.silent ? 'Im lặng' : GENRE_VN[an.dominant as Genre];
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [refs, canvas, analysis]);
}

const STYLE_OPTIONS: { key: keyof Styles; label: string; opts: { v: string; l: string }[] }[] = [
  { key: 'drums', label: 'Trống', opts: [{ v: 'lofi', l: 'Lo-fi' }, { v: 'house', l: '4/4' }, { v: 'broken', l: 'Gãy' }, { v: 'brush', l: 'Chổi' }, { v: 'off', l: 'Tắt' }] },
  { key: 'bass', label: 'Bass', opts: [{ v: 'mellow', l: 'Ấm' }, { v: 'sub', l: 'Sub' }, { v: 'walk', l: 'Walk' }, { v: 'off', l: 'Tắt' }] },
  { key: 'guitar', label: 'Guitar', opts: [{ v: 'arp', l: 'Rải' }, { v: 'strum', l: 'Quạt' }, { v: 'sparse', l: 'Thưa' }, { v: 'off', l: 'Tắt' }] },
  { key: 'synth', label: 'Synth', opts: [{ v: 'pad', l: 'Pad' }, { v: 'drone', l: 'Drone' }, { v: 'off', l: 'Tắt' }] },
  { key: 'progression', label: 'Hợp âm', opts: [{ v: 'coffee', l: 'Cà phê' }, { v: 'midnight', l: 'Nửa đêm' }, { v: 'dark', l: 'Tối' }, { v: 'zero', l: 'Zero' }, { v: 'rain', l: 'Mưa' }] },
];

export function MixerPanel() {
  const mix = useGame((s) => s.mix);
  const record = useGame((s) => s.setup.record);
  const speakers = useGame((s) => s.setup.speakers);
  const phase = useGame((s) => s.phase);
  const refs = useRef<Record<string, HTMLDivElement | null>>({});
  const canvas = useRef<HTMLCanvasElement>(null);
  const analysis = useRef<HTMLDivElement>(null);
  useMeters(refs, canvas, analysis);
  const m = mix.master;
  const setCh = (id: ChannelId, p: Parameters<typeof MixerController.setChannel>[1]) => MixerController.setChannel(id, p);

  return (
    <Panel
      title="Mixer · 8 kênh"
      wide
      onClose={phase === 'freemix' ? undefined : closePanel}
      right={!speakers && <span className="chip border-speaker/60 text-speaker">Loa đang tắt</span>}
    >
      {/* presets */}
      <div className="scroll-thin mb-3 flex gap-2 overflow-x-auto pb-1">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => MixerController.applyPreset(p.id)}
            className={`group flex shrink-0 items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition ${record === p.id ? 'border-neon/70 bg-neon/10' : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'}`}
            title={p.desc}
          >
            <span className={`relative h-8 w-8 rounded-full ${record === p.id && speakers ? 'vinyl-spin' : ''}`} style={{ background: `radial-gradient(circle, ${p.cover[1]} 0 22%, #0c0c0e 23% 100%)`, boxShadow: `0 0 0 2px ${p.cover[0]}` }} />
            <span>
              <span className="block text-[11px] font-semibold leading-tight">{p.name}</span>
              <span className="block font-mono text-[10px] text-cream/50">{p.master.bpm} BPM</span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-3 lg:flex-row">
        {/* channel strips */}
        <div className="scroll-thin flex gap-1.5 overflow-x-auto pb-1">
          {CHANNELS.map((ch) => {
            const c = mix.channels[ch.id];
            return (
              <div key={ch.id} className="flex w-[74px] shrink-0 flex-col items-center gap-1.5 rounded-xl border border-white/10 bg-black/30 px-1 py-2">
                <div className="w-full truncate text-center font-display text-[10px] uppercase tracking-wider" style={{ color: ch.color }} title={ch.name}>
                  {ch.short}
                </div>
                <Knob size={30} value={c.hpf} onChange={(v) => setCh(ch.id, { hpf: v })} label="HPF" def={0} color="#5FD3C6" />
                <Knob size={30} value={c.lpf} onChange={(v) => setCh(ch.id, { lpf: v })} label="LPF" def={1} color="#FFC857" />
                <Knob size={30} value={c.pan} min={-1} max={1} onChange={(v) => setCh(ch.id, { pan: v })} label="PAN" def={0} color="#F5EBD8" />
                <Knob size={30} value={c.reverb} onChange={(v) => setCh(ch.id, { reverb: v })} label="REV" def={0.15} color="#915BFF" />
                <div className="flex gap-1">
                  <Toggle on={c.mute} label="M" color="red" onClick={() => setCh(ch.id, { mute: !c.mute })} />
                  <Toggle on={c.solo} label="S" color="amber" onClick={() => setCh(ch.id, { solo: !c.solo })} />
                </div>
                <div className="flex items-end gap-1">
                  <Fader value={c.volume} onChange={(v) => setCh(ch.id, { volume: v })} height={118} color={ch.color} />
                  <div className="relative h-[110px] w-1.5 overflow-hidden rounded bg-black/60">
                    <div ref={(el) => (refs.current[ch.id] = el)} className="absolute bottom-0 w-full rounded" />
                  </div>
                </div>
                <div className="font-mono text-[10px] text-cream/70">{Math.round(c.volume * 100)}</div>
              </div>
            );
          })}
        </div>
        {/* master */}
        <div className="flex min-w-0 flex-1 flex-col gap-2 rounded-xl border border-white/10 bg-black/30 p-2.5">
          <div className="flex items-center justify-between">
            <span className="panel-title">Master</span>
            <div className="flex items-center gap-2">
              <button className="btn !px-2 !py-0.5 font-mono text-xs" onClick={() => MixerController.setMaster({ bpm: Math.max(60, m.bpm - 2) })}>−</button>
              <span className="lcd text-xl">{Math.round(m.bpm)}</span>
              <span className="text-[10px] text-cream/50">BPM</span>
              <button className="btn !px-2 !py-0.5 font-mono text-xs" onClick={() => MixerController.setMaster({ bpm: Math.min(140, m.bpm + 2) })}>+</button>
            </div>
          </div>
          <canvas ref={canvas} width={420} height={86} className="h-[86px] w-full rounded-lg border border-white/5 bg-black/60" />
          <div className="flex flex-col gap-1">
            {(['masterL', 'masterR'] as const).map((k) => (
              <div key={k} className="flex items-center gap-2">
                <span className="w-3 font-mono text-[10px] text-cream/50">{k === 'masterL' ? 'L' : 'R'}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded bg-black/60" style={{ background: 'linear-gradient(90deg, rgba(168,255,96,.12) 0 65%, rgba(255,200,87,.12) 65% 85%, rgba(217,52,52,.15) 85%)' }}>
                  <div ref={(el) => (refs.current[k] = el)} className="h-full rounded" style={{ background: 'linear-gradient(90deg,#A8FF60 0 65%,#FFC857 65% 85%,#D93434 85%)', backgroundSize: '100% 100%' }} />
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="grid grid-cols-3 gap-x-2 gap-y-1 sm:grid-cols-6">
              <Knob value={m.bass} min={-12} max={12} onChange={(v) => MixerController.setMaster({ bass: v })} label="Bass" def={0} color="#D93434" format={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`} />
              <Knob value={m.mid} min={-12} max={12} onChange={(v) => MixerController.setMaster({ mid: v })} label="Mid" def={0} color="#FFC857" format={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`} />
              <Knob value={m.treble} min={-12} max={12} onChange={(v) => MixerController.setMaster({ treble: v })} label="Treble" def={0} color="#5FD3C6" format={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`} />
              <Knob value={m.reverb} onChange={(v) => MixerController.setMaster({ reverb: v })} label="Reverb" def={0.3} color="#915BFF" format={(v) => `${Math.round(v * 100)}`} />
              <Knob value={m.delay} onChange={(v) => MixerController.setMaster({ delay: v })} label="Delay" def={0.1} color="#6FA8FF" format={(v) => `${Math.round(v * 100)}`} />
              <Knob value={m.distortion} onChange={(v) => MixerController.setMaster({ distortion: v })} label="Dist" def={0} color="#FF8A3D" format={(v) => `${Math.round(v * 100)}`} />
            </div>
            <div className="flex items-end gap-2">
              <div className="flex flex-col items-center">
                <Fader value={m.volume} onChange={(v) => MixerController.setMaster({ volume: v })} height={110} color="#F5EBD8" />
                <div className="font-mono text-[10px]">{Math.round(m.volume * 100)}</div>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            {STYLE_OPTIONS.map((o) => (
              <div key={o.key} className="flex flex-wrap items-center gap-1">
                <span className="w-14 text-[10px] uppercase tracking-wider text-cream/50">{o.label}</span>
                {o.opts.map((op) => (
                  <button
                    key={op.v}
                    onClick={() => MixerController.setStyles({ [o.key]: op.v } as Partial<Styles>)}
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] ${String(mix.styles[o.key]) === op.v ? 'border-neon/60 bg-neon/15 text-neon' : 'border-white/10 text-cream/60 hover:text-cream'}`}
                  >
                    {op.l}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div ref={analysis} className="grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg border border-white/5 bg-black/30 p-2 text-[10px] sm:grid-cols-4">
            {[
              ['loud', 'Độ ồn ra phố', '#FFC857'],
              ['bass', 'Áp lực bass', '#D93434'],
              ['energy', 'Năng lượng', '#915BFF'],
              ['identity', 'Bản sắc quán', '#A8FF60'],
            ].map(([k, l, c]) => (
              <div key={k}>
                <div className="text-cream/50">{l}</div>
                <div className="h-1.5 overflow-hidden rounded bg-white/10">
                  <div data-k={k} className="h-full rounded" style={{ background: c, width: '0%' }} />
                </div>
              </div>
            ))}
            <div className="col-span-2 text-cream/60 sm:col-span-4">
              Thể loại nổi bật: <span data-k="dom" className="text-neon" /> · Kéo knob lên/xuống, nhấp đúp để reset.
            </div>
          </div>
        </div>
      </div>
      {G().phase === 'freemix' && <div className="mt-2 text-center text-[11px] text-cream/50">Free Mix — không tính thời gian, không có hàng xóm. Chỉ có bạn và con phố.</div>}
    </Panel>
  );
}
