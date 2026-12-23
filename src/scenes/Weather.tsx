import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, ShaderMaterial, type Points } from 'three';
import { G, useGame } from '../stores/gameStore';
import { BIKES } from './Traffic';

/** GPU rain: every streak animates in the vertex shader (no per-frame CPU work). */
export function Rain() {
  const graphics = useGame((s) => s.settings.graphics);
  const n = graphics === 'high' ? 2600 : graphics === 'medium' ? 1500 : 700;
  const { geo, mat } = useMemo(() => {
    const g = new BufferGeometry();
    const pos: number[] = [];
    const seed: number[] = [];
    for (let i = 0; i < n; i++) {
      const x = (Math.random() - 0.5) * 30;
      const z = -1 + Math.random() * 13;
      const off = Math.random() * 10;
      pos.push(x, 0, z, x, 0, z);
      seed.push(off, 0, off, 1);
    }
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('seed', new Float32BufferAttribute(seed, 2));
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uAmount: { value: 0 } },
      vertexShader: `
        attribute vec2 seed; uniform float uTime; uniform float uAmount; varying float vA;
        void main(){
          vec3 p = position;
          float h = 10.0;
          float y = mod(seed.x * 1.7 - uTime * 11.0, h);
          p.y = y + seed.y * 0.32;
          p.x += seed.y * 0.05 - y * 0.03;
          vA = step(fract(seed.x * 13.7), uAmount) * (0.25 + 0.75 * seed.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(0.62, 0.72, 0.95, vA * 0.38); }`,
    });
    return { geo: g, mat: m };
  }, [n]);
  useFrame((state) => {
    const r = G().weather.rain;
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uAmount.value = r;
  });
  return <lineSegments geometry={geo} material={mat} frustumCulled={false} />;
}

/** Ripples on the ground + water sprayed by passing motorbikes. */
export function Splashes() {
  const N = 160;
  const pts = useRef<Points>(null);
  const data = useMemo(() => {
    const pos = new Float32Array(N * 3);
    const vel = new Float32Array(N * 3);
    const life = new Float32Array(N);
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    return { g, pos, vel, life };
  }, []);
  const cursor = useRef(0);
  useFrame((_, dt) => {
    const s = G();
    const rain = s.weather.rain;
    const { pos, vel, life, g } = data;
    const spawn = (x: number, y: number, z: number, vx: number, vy: number, vz: number) => {
      const i = cursor.current++ % N;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
      life[i] = 0.5 + Math.random() * 0.3;
    };
    if (rain > 0.05) {
      const k = Math.floor(rain * 6);
      for (let j = 0; j < k; j++) {
        const z = -0.3 + Math.random() * 12;
        spawn((Math.random() - 0.5) * 26, z < 4.1 && z > 0 ? 0.17 : 0.02, z, 0, 0.9, 0);
      }
      for (const b of BIKES) {
        if (!b.active || Math.random() > rain) continue;
        for (let j = 0; j < 2; j++) spawn(b.x - b.dir * 0.7, 0.1, b.z + (Math.random() - 0.5) * 0.3, -b.dir * (1 + Math.random() * 2), 1.4 + Math.random(), (Math.random() - 0.5) * 2);
      }
    }
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) {
        pos[i * 3 + 1] = -100;
        continue;
      }
      life[i] -= dt;
      vel[i * 3 + 1] -= 9.8 * dt;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] = Math.max(0.01, pos[i * 3 + 1] + vel[i * 3 + 1] * dt);
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
    }
    g.attributes.position.needsUpdate = true;
    if (pts.current) pts.current.visible = rain > 0.03;
  });
  return (
    <points ref={pts} geometry={data.g} frustumCulled={false}>
      <pointsMaterial color="#cfe0ff" size={0.05} transparent opacity={0.7} depthWrite={false} />
    </points>
  );
}
