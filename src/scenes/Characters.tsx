import { DRACO } from '../utils/assets';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import type { Group, Object3D } from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { useGame, G, setG } from '../stores/gameStore';
import { sim } from '../gameplay/sim';
import { CharacterModel } from '../characters/CharacterModel';
import { DialogueSystem } from '../systems/DialogueSystem';
import type { Customer } from '../types';
import { AudioEngine } from '../audio/AudioEngine';
import { me, setL } from '../online/loungeStore';

export const VEH_URL = '/models/vehicles.glb';

function Bubble({ c }: { c: Customer }) {
  const ref = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  useFrame(() => {
    const el = ref.current;
    if (!el) return;
    const s = G();
    const talk = !!c.dialogueId && !c.talked && c.state === 'seated';
    const waiting = c.waitingDrink && (c.state === 'seated' || c.state === 'takeaway');
    const angry = c.mood === 'angry' || c.state === 'npc';
    const show = (talk || waiting || angry) && !s.activeDialogue && !s.settings.uiHidden;
    el.style.display = show ? 'flex' : 'none';
    if (!show) return;
    const icon = talk ? '💬' : waiting ? '☕' : '💢';
    if (el.dataset.icon !== icon) {
      el.dataset.icon = icon;
      (el.firstChild as HTMLElement).textContent = icon;
    }
    el.dataset.kind = talk ? 'talk' : waiting ? 'wait' : 'angry';
    if (ring.current) {
      const p = Math.max(0, Math.min(100, c.patience));
      ring.current.style.background = waiting ? `conic-gradient(${p > 40 ? '#A8FF60' : p > 20 ? '#FFC857' : '#D93434'} ${p * 3.6}deg, rgba(255,255,255,.08) 0)` : 'transparent';
    }
  });
  return (
    <Html position={[0, c.onBike ? 2.0 : c.state === 'seated' ? 1.35 : 1.55, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div ref={ref} className="pbm-bubble" style={{ display: 'none' }}>
        <span>💬</span>
        <div ref={ring} className="pbm-bubble-ring" />
      </div>
    </Html>
  );
}

function Motorbike({ color = '#c43a3a' }: { color?: string }) {
  const gltf = useGLTF(VEH_URL, DRACO);
  const obj = useMemo(() => {
    const o = skeletonClone(gltf.scene);
    o.traverse((m) => {
      const mesh = m as unknown as { isMesh?: boolean; material?: { name: string; clone: () => unknown; color?: { set: (c: string) => void } }; castShadow: boolean };
      if (mesh.isMesh && mesh.material) {
        mesh.castShadow = true;
        if (mesh.material.name === 'VEH_Body') {
          const mm = mesh.material.clone() as { color: { set: (c: string) => void } };
          mm.color.set(color);
          (mesh as unknown as { material: unknown }).material = mm;
        }
      }
    });
    return o as Object3D;
  }, [gltf, color]);
  // the body material is cloned per bike: release it when the rider leaves
  useEffect(() => () => obj.traverse((m) => {
    const mat = (m as unknown as { material?: { name: string; dispose: () => void } }).material;
    if (mat?.name === 'VEH_Body') mat.dispose();
  }), [obj]);
  return <primitive object={obj} />;
}

function onCustomerClick(c: Customer) {
  const s = G();
  if (s.activeDialogue) return;
  AudioEngine.sfxPlay('click');
  if (c.dialogueId && !c.talked && c.state === 'seated') {
    DialogueSystem.start(c.dialogueId, c.uid);
    return;
  }
  if (c.waitingDrink) {
    setG({ panel: 'bar', focus: { kind: 'bar' } });
    return;
  }
  setG({ focus: { kind: 'customer', uid: c.uid }, panel: 'customers' });
}

const BIKE_COLORS = ['#c43a3a', '#2d5aa0', '#e8e4da', '#1d1d1d', '#3b9a57', '#e7b93b'];

function CustomerView({ c }: { c: Customer }) {
  const bike = useRef<Group>(null);
  useFrame(() => {
    if (bike.current) {
      bike.current.position.set(c.pos.x, 0, c.pos.z);
      bike.current.rotation.y = c.yaw;
    }
  });
  return (
    <>
      <CharacterModel probe={`c${c.uid}`} appearanceKey={c.appearanceKey} driver={c} yOffset={c.onBike ? 0.58 : 0} onClick={() => onCustomerClick(c)} hitHeight={c.state === 'seated' ? 1.15 : 1.35}>
        <Bubble c={c} />
      </CharacterModel>
      {c.onBike && (
        <group ref={bike}>
          <group position={[0, 0, 0.3]}>
            <Motorbike color={BIKE_COLORS[c.uid % BIKE_COLORS.length]} />
          </group>
        </group>
      )}
    </>
  );
}

export function Characters() {
  useGame((s) => s.customersVersion);
  const list = sim.customers.filter((c) => c.state !== 'gone');
  return (
    <group>
      {list.map((c) => (
        <Suspense key={c.uid} fallback={null}>
          <CustomerView c={c} />
        </Suspense>
      ))}
      <Suspense fallback={null}>
          <CharacterModel
            probe="long"
            appearanceKey="long"
            driver={sim.staff.long}
            onClick={() => {
              AudioEngine.sfxPlay('click');
              if (G().phase === 'online') {
                // online: Long spins what the room asks for — the host gets the mixer, everyone else the request list
                if (me()?.host) setG({ panel: 'mixer', focus: { kind: 'dj' } });
                else setL({ panel: 'music' });
                return;
              }
              setG({ focus: { kind: sim.staff.long.station === 'bar' ? 'bar' : 'dj' }, panel: sim.staff.long.station === 'bar' ? 'bar' : 'mixer' });
            }}
          />
      </Suspense>
      <KaiView />
    </group>
  );
}

function KaiView() {
  const ref = useRef<Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.visible = sim.staff.kai.active;
  });
  return (
    <group ref={ref}>
      <Suspense fallback={null}>
        <CharacterModel
          probe="kai"
          appearanceKey="kai"
          driver={sim.staff.kai}
          onClick={() => {
            const id = DialogueSystem.findFor('kai');
            if (id && sim.staff.kai.station === 'dj') DialogueSystem.start(id, null);
            else setG({ focus: { kind: 'dj' }, panel: 'mixer' });
          }}
        />
      </Suspense>
    </group>
  );
}

useGLTF.preload(VEH_URL, DRACO);
