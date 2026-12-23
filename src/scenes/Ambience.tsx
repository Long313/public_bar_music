import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending, BoxGeometry, Color, InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry, SphereGeometry,
} from 'three';
import { G } from '../stores/gameStore';
import { sim } from '../gameplay/sim';
import { AudioEngine } from '../audio/AudioEngine';
import { LightingSystem } from '../systems/LightingSystem';
import { radialTexture } from '../utils/textures';

const dummy = new Object3D();

/** Ground height under a point (three.js coords: interior z < 0, sidewalk 0 < z < 4.1, road beyond). */
export function groundAt(x: number, z: number): number {
  if (z < 0) return x > -1.6 && x < 0.4 && z > -2.85 && z < -2.0 ? 0.52 : 0.3;
  if (z < 4.1) return 0.16;
  return 0;
}

/** Soft contact shadow under every character (one instanced draw call). */
function CharacterShadows() {
  const N = 40;
  const mesh = useMemo(() => {
    const m = new InstancedMesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({ color: '#000000', alphaMap: radialTexture(), transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
      N,
    );
    m.frustumCulled = false;
    m.renderOrder = 1;
    return m;
  }, []);
  useFrame(() => {
    let i = 0;
    const put = (x: number, z: number, sx: number, sz: number, k = 1) => {
      if (i >= N) return;
      dummy.position.set(x, groundAt(x, z) + 0.008, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(sx * k, sz * k, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i++, dummy.matrix);
    };
    for (const c of sim.customers) {
      if (c.state === 'gone') continue;
      if (c.onBike) put(c.pos.x, c.pos.z, 2.1, 0.9);
      else put(c.pos.x, c.pos.z, 0.72, 0.6, c.state === 'seated' ? 1.15 : 1);
    }
    const st = sim.staff;
    if (st.long.active) put(st.long.pos.x, st.long.pos.z, 0.7, 0.58);
    if (st.kai.active) put(st.kai.pos.x, st.kai.pos.z, 0.7, 0.58);
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <primitive object={mesh} />;
}

/** LED spectrum on the DJ booth front: 16 columns x 8 segments driven by the real analyser. */
function SpectrumBar() {
  const COLS = 16;
  const ROWS = 8;
  const mesh = useMemo(() => {
    const m = new InstancedMesh(
      new BoxGeometry(0.068, 0.03, 0.01),
      new MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.95 }),
      COLS * ROWS,
    );
    const c = new Color();
    for (let x = 0; x < COLS; x++)
      for (let y = 0; y < ROWS; y++) {
        const i = x * ROWS + y;
        dummy.position.set(-1.3 + x * 0.093, 0.63 + y * 0.042, -1.372);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        m.setColorAt(i, c.set(y < 4 ? '#a8ff60' : y < 6 ? '#ffc857' : '#ff4a4a'));
      }
    m.frustumCulled = false;
    return m;
  }, []);
  const level = useMemo(() => new Float32Array(COLS), []);
  const dim = useMemo(() => new Color('#0d1a10'), []);
  const tmp = useMemo(() => new Color(), []);
  useFrame((_, dt) => {
    const s = G();
    const on = s.setup.speakers && !s.outage;
    const f = AudioEngine.getFrequencyData();
    for (let x = 0; x < COLS; x++) {
      let v = 0;
      if (on && f) {
        // log-spaced bins over ~40 Hz .. 12 kHz
        const a = Math.floor(2 * Math.pow(1.38, x));
        const b = Math.max(a + 1, Math.floor(2 * Math.pow(1.38, x + 1)));
        for (let k = a; k < b && k < f.length; k++) v = Math.max(v, f[k] / 255);
      }
      level[x] = Math.max(v, level[x] - dt * 1.6);
      for (let y = 0; y < ROWS; y++) {
        const i = x * ROWS + y;
        const lit = level[x] * ROWS > y + 0.3;
        tmp.set(y < 4 ? '#a8ff60' : y < 6 ? '#ffc857' : '#ff4a4a').multiplyScalar(2.2);
        mesh.setColorAt(i, lit ? tmp : dim);
      }
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return <primitive object={mesh} />;
}

/** Moths circling the sodium street lamp; they get jumpy on the beat. */
function Moths() {
  const N = 9;
  const mesh = useMemo(() => {
    const m = new InstancedMesh(new SphereGeometry(0.025, 4, 3), new MeshBasicMaterial({ color: '#ffe2b0', toneMapped: false }), N);
    m.frustumCulled = false;
    return m;
  }, []);
  const seeds = useMemo(() => Array.from({ length: N }, () => ({ r: 0.25 + Math.random() * 0.5, s: 1.5 + Math.random() * 2.5, p: Math.random() * 6, h: Math.random() * 0.6 })), []);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const lv = AudioEngine.getLevels();
    mesh.visible = LightingSystem.state.street > 0.2 && G().weather.rain < 0.5;
    seeds.forEach((sd, i) => {
      const a = t * sd.s + sd.p;
      const j = 1 + lv.beat * 0.6;
      dummy.position.set(7.6 + Math.cos(a) * sd.r * j, 6.05 + sd.h * 0.5 + Math.sin(a * 1.7) * 0.15, 5.5 + Math.sin(a) * sd.r * j);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <primitive object={mesh} />;
}

/** Drips falling from the awning edge when it rains. */
function Drips() {
  const N = 48;
  const mesh = useMemo(() => {
    const m = new InstancedMesh(
      new BoxGeometry(0.012, 0.12, 0.012),
      new MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false }),
      N,
    );
    m.frustumCulled = false;
    return m;
  }, []);
  const drops = useMemo(
    () => Array.from({ length: N }, () => ({ x: -4.2 + Math.random() * 8.4, top: 2.72, z: 1.42, y: Math.random() * 3, v: 0 })),
    [],
  );
  useFrame((_, dt) => {
    const rain = G().weather.rain;
    mesh.visible = rain > 0.08;
    if (!mesh.visible) return;
    const floor = 0.16;
    drops.forEach((d, i) => {
      d.v += 9.8 * dt;
      d.y -= d.v * dt;
      if (d.y < floor) {
        d.y = d.top + Math.random() * (1.2 / Math.max(rain, 0.2));
        d.v = 0;
      }
      dummy.position.set(d.x, Math.min(d.y, d.top), d.z);
      dummy.scale.set(1, d.y > d.top ? 0 : 1 + d.v * 0.15, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <primitive object={mesh} />;
}

export function Ambience() {
  return (
    <group>
      <CharacterShadows />
      <SpectrumBar />
      <Moths />
      <Drips />
    </group>
  );
}
