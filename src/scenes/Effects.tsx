import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending, CircleGeometry, Color, DoubleSide, InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry,
  ShaderMaterial, Vector3,
} from 'three';
import { G } from '../stores/gameStore';
import { AudioEngine } from '../audio/AudioEngine';
import { LightingSystem } from '../systems/LightingSystem';

const dummy = new Object3D();

/** Light points thrown by the disco ball onto the back wall and floor. */
function DiscoSpots() {
  const N = 22;
  const mesh = useMemo(() => {
    const m = new InstancedMesh(new CircleGeometry(0.07, 10), new MeshBasicMaterial({ transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), N);
    const c = new Color();
    for (let i = 0; i < N; i++) m.setColorAt(i, c.setHSL(i / N, 0.7, 0.65));
    m.frustumCulled = false;
    return m;
  }, []);
  const seeds = useMemo(() => Array.from({ length: N }, () => ({ a: Math.random() * Math.PI * 2, r: 0.5 + Math.random() * 2.6, h: 1.1 + Math.random() * 2.9, floor: Math.random() < 0.35 })), []);
  useFrame((state) => {
    const s = G();
    const on = s.setup.disco && !s.outage;
    mesh.visible = on;
    if (!on) return;
    const lv = AudioEngine.getLevels();
    const t = state.clock.elapsedTime * (0.35 + lv.beat * 0.2);
    seeds.forEach((sd, i) => {
      const a = sd.a + t;
      if (sd.floor) {
        dummy.position.set(-0.6 + Math.cos(a) * sd.r, 0.315, -2.8 + Math.sin(a) * 1.4);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
      } else {
        dummy.position.set(-0.6 + Math.cos(a) * 3.2, sd.h, -4.94);
        dummy.rotation.set(0, 0, 0);
      }
      dummy.scale.setScalar(0.8 + lv.beat * 0.6);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <primitive object={mesh} />;
}

/** Soft steam rising from the espresso machine and the phin filters. */
function Steam() {
  const N = 14;
  const sources = [new Vector3(3.25, 1.85, -2.85), new Vector3(1.92, 1.55, -2.85)];
  const mesh = useMemo(() => {
    const m = new InstancedMesh(new PlaneGeometry(0.12, 0.12), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, depthWrite: false, side: DoubleSide }), N);
    m.frustumCulled = false;
    return m;
  }, []);
  const life = useMemo(() => Array.from({ length: N }, (_, i) => ({ t: (i / N) * 2.5, src: i % 2 })), []);
  useFrame((_, dt) => {
    const s = G();
    mesh.visible = !s.outage;
    life.forEach((l, i) => {
      l.t = (l.t + dt) % 2.5;
      const p = sources[l.src];
      dummy.position.set(p.x + Math.sin(l.t * 3 + i) * 0.04, p.y + l.t * 0.25, p.z);
      dummy.scale.setScalar(0.6 + l.t * 0.8);
      dummy.rotation.set(0, 0, l.t);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <primitive object={mesh} />;
}

/**
 * Wet-road reflections. In an orthographic view with a 10° pitch a true planar mirror would only show the
 * bottom metre of the facade, so (like a 2D illustrator) every light source gets a vertical streak stretched
 * towards the viewer, broken up by moving rain ripples. Strength follows wetness, the light state and the bass.
 */
interface Streak { x: number; z0: number; len: number; w: number; color: string; key: 'neon' | 'purple' | 'street' | 'warm' | 'cart' | 'cool' | 'shop' | 'red'; k: number; walk?: boolean }
const STREAKS: Streak[] = [
  { x: 0.9, z0: 4.2, len: 6.5, w: 4.6, color: '#A8FF60', key: 'neon', k: 1 },
  { x: -1.55, z0: 4.2, len: 5.5, w: 1.1, color: '#ffc857', key: 'neon', k: 0.7 },
  { x: -1.6, z0: 4.2, len: 5, w: 1.4, color: '#915BFF', key: 'purple', k: 0.6 },
  { x: 7.6, z0: 4.3, len: 7, w: 1.6, color: '#ff9a3c', key: 'street', k: 1.3 },
  { x: 0, z0: 4.2, len: 5.5, w: 6.4, color: '#ffc46b', key: 'warm', k: 0.6 },
  { x: -10.9, z0: 4.2, len: 5, w: 1.6, color: '#ffe0a0', key: 'cart', k: 0.8 },
  { x: -6.2, z0: 4.2, len: 5, w: 3, color: '#cfefff', key: 'cool', k: 0.55 },
  { x: 6.3, z0: 4.2, len: 5, w: 3, color: '#ffbf5a', key: 'shop', k: 0.6 },
  { x: -9.5, z0: 4.2, len: 3, w: 0.6, color: '#ff3020', key: 'red', k: 0.6 },
  // on the wet tiles in front of the shop
  { x: 0.4, z0: 0.6, len: 3.4, w: 6.8, color: '#A8FF60', key: 'neon', k: 0.35, walk: true },
  { x: 0, z0: 0.5, len: 2.4, w: 5.5, color: '#ffc46b', key: 'warm', k: 0.35, walk: true },
];

function makeStreakMat(color: string) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    uniforms: { uColor: { value: new Color(color) }, uK: { value: 0 }, uTime: { value: 0 }, uSeed: { value: Math.random() * 10 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uK; uniform float uTime; uniform float uSeed; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main(){
        float along = vUv.y;                       // 1 at the curb, 0 towards the camera
        float fall = pow(along, 1.8);
        float across = exp(-pow((vUv.x - 0.5) * 3.2, 2.0));
        // horizontal ripple bands drifting towards the viewer + per-band jitter
        float band = floor(along * 34.0 + uTime * 1.6 + uSeed);
        float jitter = (h(vec2(band, uSeed)) - 0.5) * 0.18;
        float across2 = exp(-pow((vUv.x - 0.5 - jitter) * 3.6, 2.0));
        float ripple = 0.55 + 0.45 * sin(along * 90.0 + uTime * 3.0 + h(vec2(band, 3.0)) * 6.0);
        float breakup = 0.6 + 0.4 * h(vec2(band, floor(vUv.x * 9.0)));
        float a = mix(across, across2, 0.7) * fall * ripple * breakup;
        gl_FragColor = vec4(uColor * a * uK, 1.0);
      }`,
  });
}

function RoadReflections() {
  const mats = useMemo(() => STREAKS.map((s) => makeStreakMat(s.color)), []);
  useFrame((state) => {
    const s = G();
    const wet = Math.min(1, s.weather.rain * 1.5);
    const L = LightingSystem.state;
    const lv = AudioEngine.getLevels();
    const neonOn = s.setup.neon && !s.outage;
    const bass = s.setup.speakers && !s.outage ? lv.bass * 0.25 + lv.beat * 0.15 : 0;
    const k = 0.06 + wet * 0.55;
    const lights: Record<Streak['key'], number> = {
      neon: neonOn ? L.neon * (1 + bass) : 0,
      purple: neonOn ? L.neon * 0.8 : 0,
      street: L.street,
      warm: s.outage ? 0 : L.interior * (0.45 + s.setup.doorOpen * 0.55),
      cart: 1,
      cool: 1,
      shop: 1,
      red: s.outage ? 0 : 1,
    };
    STREAKS.forEach((st, i) => {
      mats[i].uniforms.uK.value = k * st.k * lights[st.key] * (st.walk ? 0.4 + wet : 1);
      mats[i].uniforms.uTime.value = state.clock.elapsedTime;
    });
  });
  return (
    <group>
      {STREAKS.map((st, i) => (
        <mesh key={i} position={[st.x, st.walk ? 0.175 : 0.014, st.z0 + st.len / 2]} rotation={[-Math.PI / 2, 0, 0]} material={mats[i]} renderOrder={3}>
          <planeGeometry args={[st.w, st.len]} />
        </mesh>
      ))}
    </group>
  );
}

/** A few leaves drifting down from the street trees. */
function FallingLeaves() {
  const N = 12;
  const mesh = useMemo(() => {
    const m = new InstancedMesh(new PlaneGeometry(0.1, 0.06), new MeshBasicMaterial({ color: '#8a6a2f', side: DoubleSide }), N);
    m.frustumCulled = false;
    return m;
  }, []);
  const leaves = useMemo(() => Array.from({ length: N }, (_, i) => ({ x: i % 2 ? -9.5 : 11.5, y: 2 + Math.random() * 4, z: 3.5, p: Math.random() * 6, v: 0.25 + Math.random() * 0.3 })), []);
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const wind = 0.3 + G().weather.rain;
    leaves.forEach((l, i) => {
      l.y -= l.v * dt;
      l.x += Math.sin(t + l.p) * dt * 0.4 * wind;
      l.z += dt * 0.15 * wind;
      if (l.y < 0.2) {
        l.y = 4.5 + Math.random() * 1.5;
        l.x = (i % 2 ? -9.5 : 11.5) + (Math.random() - 0.5) * 2.5;
        l.z = 3 + Math.random();
      }
      dummy.position.set(l.x, l.y, l.z);
      dummy.rotation.set(t * 2 + l.p, t + l.p, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <primitive object={mesh} />;
}

export function Effects() {
  return (
    <group>
      <DiscoSpots />
      <Steam />
      <RoadReflections />
      <FallingLeaves />
    </group>
  );
}

