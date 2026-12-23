import { lazy, Suspense, useEffect } from 'react';
import { DEBUG } from './debug/flags';
import { GameCanvas } from './scenes/GameCanvas';
import { useGame, setG, G, initialSetup } from './stores/gameStore';
import { HUD } from './ui/HUD';
import { MixerPanel } from './ui/MixerPanel';
import { BarPanel } from './ui/BarPanel';
import { CustomersPanel, JournalPanel, RecordsPanel, StockPanel, UpgradesPanel } from './ui/Panels';
import { DialogueBox, EventBanner, FpsMeter, HiddenUIHint, Toasts } from './ui/Overlays';
import { Credits, DayReport, EndingScreen, LoadingScreen, MainMenu, PauseMenu } from './ui/Menus';
import { SaveSystem } from './systems/SaveSystem';
import { GameStateManager } from './systems/GameStateManager';
import { sim } from './gameplay/sim';
import type { PanelId } from './types';
import { AudioEngine } from './audio/AudioEngine';
import { LoungeHUD, useLoungeKeys } from './ui/LoungeUI';

const DebugPanel = DEBUG ? lazy(() => import('./debug/DebugPanel')) : null;

function ActivePanel() {
  const panel = useGame((s) => s.panel);
  const phase = useGame((s) => s.phase);
  if (!panel) return null;
  const node = (() => {
    switch (panel) {
      case 'mixer': return <MixerPanel />;
      case 'bar': return <BarPanel />;
      case 'customers': return <CustomersPanel />;
      case 'journal': return <JournalPanel />;
      case 'upgrades': return <UpgradesPanel />;
      case 'stock': return <StockPanel />;
      case 'records': return <RecordsPanel />;
      case 'pause': return <PauseMenu />;
      default: return null;
    }
  })();
  return (
    <div className={`pointer-events-none absolute inset-x-0 z-20 flex justify-center px-2 ${phase === 'freemix' ? 'bottom-3' : phase === 'online' ? 'bottom-[160px] sm:bottom-[64px] [&>div]:max-h-[calc(100dvh-230px)] sm:[&>div]:max-h-[calc(100dvh-140px)]' : 'bottom-[150px] sm:bottom-[86px]'}`}>
      {node}
    </div>
  );
}

function menuBackdrop() {
  sim.customers = [];
  setG({ minute: 150, setup: { ...initialSetup(), doorOpen: 1, neon: true, fans: true, speakers: true, disco: true, record: 'vietnamese_coffee' } });
  sim.doorTarget = 1;
  const seats: [string, number][] = [['linh', 0], ['nam', 6], ['minh', 3], ['an', 4], ['walkin', 1], ['huy', 5], ['thao', 7]];
  seats.forEach(([id, i]) => GameStateManager.seatInstantly(id, i));
}

const KEYMAP: Record<string, PanelId> = { m: 'mixer', b: 'bar', c: 'customers', j: 'journal', u: 'upgrades' };

export default function App() {
  const phase = useGame((s) => s.phase);
  const uiHidden = useGame((s) => s.settings.uiHidden);
  const dialogue = useGame((s) => !!s.activeDialogue);

  useEffect(() => {
    setG({ settings: SaveSystem.loadSettings() });
    AudioEngine.setUserVolume(G().settings.masterVolume);
    menuBackdrop();
  }, []);

  useEffect(() => {
    if (phase === 'menu') menuBackdrop();
  }, [phase]);
  useLoungeKeys();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = G();
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      if (s.phase === 'online' && k === 'h') setG({ settings: { ...s.settings, uiHidden: !s.settings.uiHidden } });
      if (s.phase !== 'playing' && s.phase !== 'freemix') return;
      if (k === 'h') setG({ settings: { ...s.settings, uiHidden: !s.settings.uiHidden } });
      if (s.activeDialogue) return;
      if (k === 'escape') setG({ panel: null, focus: { kind: 'overview' } });
      if (s.phase !== 'playing') return;
      if (k === ' ') {
        e.preventDefault();
        setG({ paused: !s.paused });
      }
      if (k === '1' || k === '2' || k === '4') setG({ speed: Number(k) as 1 | 2 | 4, paused: false });
      if (KEYMAP[k]) {
        const p = KEYMAP[k];
        setG({ panel: s.panel === p ? null : p, focus: p === 'mixer' ? { kind: 'dj' } : p === 'bar' ? { kind: 'bar' } : { kind: 'overview' } });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <GameCanvas />
      <div className="pointer-events-none absolute inset-0 z-40">
        {phase === 'menu' && <MainMenu />}
        {phase === 'playing' && !uiHidden && !dialogue && <HUD />}
        {(phase === 'playing' || phase === 'freemix') && !uiHidden && !dialogue && <ActivePanel />}
        {phase === 'freemix' && !uiHidden && (
          <div className="pointer-events-auto absolute left-3 top-3 flex gap-2">
            <button className="btn text-xs" onClick={() => GameStateManager.backToMenu()}>← Menu</button>
            <button className="btn text-xs" onClick={() => setG((s) => ({ panel: s.panel === 'mixer' ? null : 'mixer' }))}>🎚️ Mixer</button>
            <button className="btn text-xs" onClick={() => setG((s) => ({ settings: { ...s.settings, uiHidden: true } }))}>👁 Ẩn UI</button>
          </div>
        )}
        {phase === 'online' && !uiHidden && <LoungeHUD />}
        {phase === 'online' && !uiHidden && <ActivePanel />}
        {phase === 'playing' && !uiHidden && <EventBanner />}
        {(phase === 'playing' || phase === 'freemix') && <DialogueBox />}
        {phase === 'report' && <DayReport />}
        {phase === 'report' && <ActivePanel />}
        {phase === 'ending' && <EndingScreen />}
        {phase === 'credits' && <Credits />}
        <Toasts />
        <HiddenUIHint />
        <FpsMeter />
        <LoadingScreen />
        {DebugPanel && <Suspense fallback={null}><DebugPanel /></Suspense>}
      </div>
    </div>
  );
}
