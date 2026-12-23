import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useGame, setG, G } from '../stores/gameStore';
import { Actions } from '../gameplay/actions';
import { sim, tablesPos } from '../gameplay/sim';
import { AudioEngine } from '../audio/AudioEngine';
import type { Group } from 'three';

interface Hotspot {
  id: string;
  label: () => string;
  pos: [number, number, number];
  size: [number, number, number];
  run: () => void;
}

const HOTSPOTS: Hotspot[] = [
  { id: 'dj', label: () => 'Bàn DJ — mở mixer', pos: [-0.6, 1.1, -1.75], size: [2.2, 1.6, 0.9], run: () => setG({ panel: 'mixer', focus: { kind: 'dj' } }) },
  { id: 'bar', label: () => 'Quầy pha chế', pos: [2.6, 1.05, -2.95], size: [2.5, 1.6, 0.9], run: () => setG({ panel: 'bar', focus: { kind: 'bar' } }) },
  { id: 'crate', label: () => 'Thùng đĩa — chọn đĩa nhạc', pos: [-2.3, 0.6, -2.1], size: [0.6, 0.6, 0.6], run: () => setG({ panel: 'records' }) },
  { id: 'door', label: () => (G().setup.doorOpen > 0.5 ? 'Kéo cửa kính lại' : 'Mở cửa kính'), pos: [0, 0.62, 0.1], size: [3.3, 0.62, 0.3], run: () => Actions.toggleDoor() },
  { id: 'neon', label: () => (G().setup.neon ? 'Tắt neon' : 'Bật biển neon'), pos: [0.5, 3.9, 0.1], size: [5.4, 1.1, 0.35], run: () => Actions.toggleNeon() },
  { id: 'spkL', label: () => (G().setup.speakers ? 'Tắt loa' : 'Bật loa'), pos: [-3.3, 0.85, 0.7], size: [0.7, 1.3, 0.6], run: () => Actions.toggleSpeakers() },
  { id: 'spkR', label: () => (G().setup.speakers ? 'Tắt loa' : 'Bật loa'), pos: [3.3, 0.85, 0.7], size: [0.7, 1.3, 0.6], run: () => Actions.toggleSpeakers() },
  { id: 'fanL', label: () => (G().setup.fans ? 'Tắt quạt' : 'Bật quạt'), pos: [-4.55, 0.85, 2.2], size: [0.7, 1.5, 0.7], run: () => Actions.toggleFans() },
  { id: 'fanR', label: () => (G().setup.fans ? 'Tắt quạt' : 'Bật quạt'), pos: [4.55, 0.85, 2.2], size: [0.7, 1.5, 0.7], run: () => Actions.toggleFans() },
  { id: 'disco', label: () => (G().setup.disco ? 'Tắt quả cầu disco' : 'Bật quả cầu disco'), pos: [-0.6, 3.9, -2.0], size: [0.7, 0.7, 0.7], run: () => Actions.toggleDisco() },
];

function DirtyMarkers() {
  const dirty = useGame((s) => s.dirtyTables);
  const tables = Array.from(new Set(dirty.map((seat) => sim.seats[seat]?.table))).filter((t) => t !== undefined) as number[];
  return (
    <>
      {tables.map((t) => {
        const p = tablesPos[t];
        const seats = dirty.filter((d) => sim.seats[d]?.table === t);
        return (
          <group key={t} position={[p.x, 0.62, p.z]}>
            <mesh
              position={[0, 0.06, 0]}
              onClick={(e) => {
                e.stopPropagation();
                seats.forEach((sIdx) => Actions.cleanTable(sIdx));
              }}
            >
              <cylinderGeometry args={[0.35, 0.35, 0.25, 12]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            {/* empty cups left behind */}
            {seats.map((sIdx, i) => (
              <mesh key={sIdx} position={[Math.cos(i * 2.1) * 0.14, 0.04, Math.sin(i * 2.1) * 0.14]} castShadow>
                <cylinderGeometry args={[0.035, 0.03, 0.1, 8]} />
                <meshStandardMaterial color="#dfe9ea" transparent opacity={0.6} />
              </mesh>
            ))}
            <Html position={[0, 0.45, 0]} center zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
              <div className="pbm-bubble" data-kind="clean"><span>🧽</span></div>
            </Html>
          </group>
        );
      })}
    </>
  );
}

export function Interactables() {
  const [hover, setHover] = useState<Hotspot | null>(null);
  const tip = useRef<Group>(null);
  const phase = useGame((s) => s.phase);
  useFrame(() => {
    if (tip.current && hover) tip.current.position.set(hover.pos[0], hover.pos[1] + hover.size[1] / 2 + 0.25, hover.pos[2] + 0.4);
  });
  if (phase !== 'playing' && phase !== 'freemix') return null;
  return (
    <group>
      {HOTSPOTS.map((h) => (
        <mesh
          key={h.id}
          position={h.pos}
          onClick={(e) => {
            e.stopPropagation();
            if (G().activeDialogue) return;
            AudioEngine.sfxPlay('click');
            h.run();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHover(h);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHover((cur) => (cur?.id === h.id ? null : cur));
            document.body.style.cursor = '';
          }}
        >
          <boxGeometry args={h.size} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
      <DirtyMarkers />
      <group ref={tip}>
        {hover && (
          <Html center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
            <div className="pbm-tip">{hover.label()}</div>
          </Html>
        )}
      </group>
    </group>
  );
}
