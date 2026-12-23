import { DRACO } from '../utils/assets';
import { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { AdditiveBlending, ShaderMaterial, type Group, type Mesh, type Object3D, type MeshStandardMaterial } from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CharacterModel, type CharacterDriver } from '../characters/CharacterModel';
import { G, useGame } from '../stores/gameStore';
import { AudioEngine } from '../audio/AudioEngine';
import { weekdayOf } from '../data/world';
import { VEH_URL } from './Characters';
import { sim } from '../gameplay/sim';

export interface Bike {
  active: boolean;
  x: number;
  z: number;
  dir: 1 | -1;
  speed: number;
  driver: CharacterDriver;
  patrol: boolean;
}

/** Shared so Weather can spawn splashes behind wheels. */
export const BIKES: Bike[] = [];
const glowMat = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  uniforms: {},
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec2 vUv; void main(){ vec2 p = vUv - vec2(0.5, 0.0); float d = length(vec2(p.x * 2.2, p.y)); float a = smoothstep(1.0, 0.0, d) * smoothstep(0.0, 0.15, vUv.y); gl_FragColor = vec4(vec3(1.0, 0.92, 0.7) * a * 0.22, 1.0); }`,
});
const COLORS = ['#c43a3a', '#2d5aa0', '#e8e4da', '#1d1d1d', '#3b9a57', '#e7b93b', '#7a3ab0'];

function BikeView({ bike, index }: { bike: Bike; index: number }) {
  const gltf = useGLTF(VEH_URL, DRACO);
  // riders pull on a poncho (áo mưa) when it rains
  const raining = useGame((s) => s.weather.rain > 0.22);
  const g = useRef<Group>(null);
  const glow = useRef<Mesh>(null);
  const wheels = useRef<Object3D[]>([]);
  const obj = useMemo(() => {
    const o = skeletonClone(gltf.scene);
    o.traverse((m) => {
      const mesh = m as Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        const mat = mesh.material as MeshStandardMaterial;
        if (mat.name === 'VEH_Body') {
          const mm = mat.clone();
          mm.color.set(bike.patrol ? '#e8e8e8' : COLORS[index % COLORS.length]);
          mesh.material = mm;
        }
      }
      if (m.name.startsWith('Wheel_')) wheels.current.push(m);
    });
    return o;
  }, [gltf, index, bike.patrol]);
  useFrame((_, dt) => {
    if (!g.current) return;
    if (bike.active) sim.debug.riders[index] = `rider_${index}${raining && !bike.patrol ? '~coat' : ''}`;
    g.current.visible = bike.active;
    g.current.position.set(bike.x, 0, bike.z);
    g.current.rotation.y = bike.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const w of wheels.current) w.rotation.x += bike.speed * dt * 3.2;
    if (glow.current) glow.current.visible = bike.active;
  });
  return (
    <group ref={g} visible={false}>
      <primitive object={obj} />
      <mesh ref={glow} position={[0, 0.02, 2.3]} rotation={[-Math.PI / 2, 0, Math.PI]} material={glowMat}>
        <planeGeometry args={[2.0, 3.4]} />
      </mesh>
      <Suspense fallback={null}>
        <group position={[0, 0.58, -0.3]}>
          <CharacterModel appearanceKey={`rider_${index}${raining && !bike.patrol ? '~coat' : ''}`} driver={bike.driver} />
        </group>
      </Suspense>
    </group>
  );
}

export function Traffic() {
  const graphics = useGame((s) => s.settings.graphics);
  const count = graphics === 'low' ? 3 : 5;
  if (BIKES.length < count) {
    for (let i = BIKES.length; i < count; i++)
      BIKES.push({ active: false, x: 0, z: 6, dir: 1, speed: 6, patrol: false, driver: { pos: { x: 0, z: 0 }, y: 0, yaw: 0, clip: 'Ride', mood: 'neutral' } });
  }
  const timer = useRef(2);
  useFrame((_, dt) => {
    const s = G();
    const k = s.phase === 'playing' ? (s.paused ? 0 : s.speed) : 1;
    timer.current -= dt * Math.max(k, 0.0001);
    if (timer.current <= 0 && k > 0) {
      const wd = weekdayOf(s.day);
      const busy = wd >= 4 ? 0.6 : 1;
      timer.current = (3 + Math.random() * 7) * busy * (s.weather.rain > 0.5 ? 1.6 : 1) * (s.minute > 280 ? 1.8 : 1);
      const free = BIKES.slice(0, count).find((b) => !b.active);
      if (free) {
        free.active = true;
        free.dir = Math.random() < 0.5 ? 1 : -1;
        free.z = free.dir > 0 ? 6.3 + Math.random() * 0.5 : 8.9 + Math.random() * 0.6;
        free.x = -free.dir * 24;
        free.speed = 6 + Math.random() * 4;
        AudioEngine.motorbike(free.dir, (48 / free.speed) * 0.35);
      }
    }
    for (const b of BIKES) {
      if (!b.active) continue;
      b.x += b.dir * b.speed * dt * k;
      if (Math.abs(b.x) > 25) b.active = false;
    }
  });
  return (
    <group>
      {BIKES.slice(0, count).map((b, i) => (
        <Suspense key={i} fallback={null}>
          <BikeView bike={b} index={i} />
        </Suspense>
      ))}
    </group>
  );
}
