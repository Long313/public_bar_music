import { Suspense, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { Group } from 'three';
import { CharacterModel } from '../characters/CharacterModel';
import { useGame } from '../stores/gameStore';
import { ensureAvatar, lounge, LoungeSystem } from '../online/LoungeSystem';
import { L, setL, useLounge } from '../online/loungeStore';
import { WALK_AREAS } from '../online/protocol';
import { AudioEngine } from '../audio/AudioEngine';

/** Name tag + chat bubble that follow an avatar. */
function Tag({ id }: { id: string }) {
  const g = useRef<Group>(null);
  const key = useLounge((s) => {
    const q = s.snapshot?.players.find((x) => x.id === id);
    return q ? JSON.stringify([q.name, q.host, q.chat?.text ?? '']) : '';
  });
  const you = useLounge((s) => s.you === id);
  const p = key ? (() => { const [name, host, chat] = JSON.parse(key) as [string, boolean, string]; return { name, host, chat: chat ? { text: chat } : null }; })() : null;
  useFrame(() => {
    const a = lounge.avatars.get(id);
    if (a && g.current) g.current.position.set(a.pos.x, a.y + 1.42, a.pos.z);
  });
  if (!p) return null;
  return (
    <group ref={g}>
      <Html center zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
        <div className="flex flex-col items-center gap-1" data-testid={`tag-${p.name}`}>
          {p.chat && <div className="pbm-chat max-w-[180px] rounded-xl bg-cream px-2 py-1 text-center text-[11px] leading-tight text-ink shadow-lg">{p.chat.text}</div>}
          <div className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ${you ? 'bg-neon text-ink' : 'bg-black/70 text-cream'}`}>
            {p.host ? '🎧 ' : ''}{p.name}{you ? ' (bạn)' : ''}
          </div>
        </div>
      </Html>
    </group>
  );
}

function AvatarView({ id }: { id: string }) {
  // primitive selector: re-render only when the look changes, not on every 10 Hz snapshot
  const look = useLounge((s) => s.snapshot?.players.find((x) => x.id === id)?.look);
  const p = L().snapshot?.players.find((x) => x.id === id);
  if (!look || !p) return null;
  const a = ensureAvatar(p);
  return (
    <Suspense fallback={null}>
      <CharacterModel appearanceKey={look} driver={a} probe={`p_${id}`} hitHeight={1.3} />
    </Suspense>
  );
}

/** Invisible floor patches: click / tap to walk there. */
function WalkFloor() {
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    AudioEngine.sfxPlay('click');
    LoungeSystem.walkTo(e.point.x, e.point.z);
  };
  return (
    <group>
      {WALK_AREAS.map((a, i) => {
        const y = a.z1 < -0.3 ? 0.31 : 0.16;
        return (
          <mesh key={i} position={[(a.x0 + a.x1) / 2, y, (a.z0 + a.z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} onClick={onClick} name={`LoungeFloor_${i}`}>
            <planeGeometry args={[a.x1 - a.x0, a.z1 - a.z0]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        );
      })}
    </group>
  );
}

function Bartender() {
  return (
    <Suspense fallback={null}>
      <CharacterModel
        appearanceKey="staff_vy"
        driver={lounge.bartender}
        probe="vy"
        onClick={() => {
          AudioEngine.sfxPlay('click');
          setL({ panel: 'drinks' });
        }}
      />
      <StaffTag driver={lounge.bartender} label="Vy · pha chế" />
    </Suspense>
  );
}

/** Tú, the waiter: brings every drink from the counter to the guest who ordered it. */
function Waiter() {
  return (
    <Suspense fallback={null}>
      <CharacterModel appearanceKey="staff_tu" driver={lounge.waiter} probe="tu" onClick={() => {
        AudioEngine.sfxPlay('click');
        setL({ panel: 'drinks' });
      }} />
      <StaffTag driver={lounge.waiter} label="Tú · phục vụ" />
    </Suspense>
  );
}

/** The DJ's friends dancing inside the shop, next to the booth. */
function Friends() {
  return (
    <Suspense fallback={null}>
      {lounge.friends.map((f, i) => (
        <CharacterModel key={i} appearanceKey={`friend_${i}`} driver={f} probe={`friend_${i}`} />
      ))}
    </Suspense>
  );
}

function StaffTag({ driver, label }: { driver: { pos: { x: number; z: number }; y: number }; label: string }) {
  const g = useRef<Group>(null);
  useFrame(() => g.current?.position.set(driver.pos.x, driver.y + 1.42, driver.pos.z));
  return (
    <group ref={g}>
      <Html center zIndexRange={[14, 0]} style={{ pointerEvents: 'none' }}>
        <div className="whitespace-nowrap rounded-full bg-amber/85 px-2 py-0.5 text-[10px] font-semibold text-ink" data-testid={`staff-${label.split(' ')[0]}`}>{label}</div>
      </Html>
    </group>
  );
}

export function LoungeScene() {
  const phase = useGame((s) => s.phase);
  const ids = useLounge((s) => (s.snapshot?.players ?? []).map((p) => p.id).join(','));
  if (phase !== 'online') return null;
  const list = ids ? ids.split(',') : [];
  return (
    <group>
      <WalkFloor />
      <Bartender />
      <Waiter />
      <Friends />
      {list.map((id) => (
        <group key={id}>
          <AvatarView id={id} />
          <Tag id={id} />
        </group>
      ))}
    </group>
  );
}
