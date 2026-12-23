import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, Color, DirectionalLight, Float32BufferAttribute, HemisphereLight, Mesh,
  MeshBasicMaterial, PMREMGenerator, PointLight, Scene, ShaderMaterial, SpotLight, type Object3D,
} from 'three';
import { G, useGame } from '../stores/gameStore';
import { LightingSystem } from '../systems/LightingSystem';
import { AudioEngine } from '../audio/AudioEngine';
import { PALETTE_HEX } from '../utils/palette';
import { sim } from '../gameplay/sim';
import { LIGHT_PRESETS } from '../data/world';

/** Small procedural environment map so glass, chrome and the wet road pick up neon colours. */
function useNeonEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new PMREMGenerator(gl);
    const env = new Scene();
    env.background = new Color('#0b0f1a');
    const add = (color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      const m = new Mesh(new BoxGeometry(sx, sy, sz), new MeshBasicMaterial({ color }));
      m.position.set(x, y, z);
      env.add(m);
    };
    add(PALETTE_HEX.neonGreen, 0, 3, -6, 6, 0.6, 0.2);
    add(PALETTE_HEX.neonPurple, -6, 2, 0, 0.2, 1, 5);
    add('#ff9a3c', 6, 5, 2, 1.2, 0.4, 1.2);
    add('#ffc46b', 0, 1.5, -5, 4, 2, 0.2);
    add('#1a2440', 0, -3, 0, 20, 0.2, 20);
    const rt = pm.fromScene(env, 0.04);
    scene.environment = rt.texture;
    (scene as Scene & { environmentIntensity?: number }).environmentIntensity = 0.45;
    return () => {
      rt.dispose();
      pm.dispose();
      scene.environment = null;
    };
  }, [gl, scene]);
}

function Sky() {
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        uniforms: { top: { value: new Color() }, horizon: { value: new Color() } },
        vertexShader: `varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 horizon; varying vec3 vP; void main(){ float h = clamp((vP.y+5.)/45., 0., 1.); gl_FragColor = vec4(mix(horizon, top, pow(h, .6)), 1.); }`,
      }),
    [],
  );
  const stars = useMemo(() => {
    const g = new BufferGeometry();
    const p: number[] = [];
    for (let i = 0; i < 260; i++) p.push((Math.random() - 0.5) * 120, 9 + Math.random() * 30, -30 - Math.random() * 20);
    g.setAttribute('position', new Float32BufferAttribute(p, 3));
    return g;
  }, []);
  useFrame(() => {
    mat.uniforms.top.value.copy(LightingSystem.state.skyTop);
    mat.uniforms.horizon.value.copy(LightingSystem.state.skyHorizon);
  });
  return (
    <group>
      <mesh material={mat} renderOrder={-10}>
        <sphereGeometry args={[90, 24, 12]} />
      </mesh>
      <points geometry={stars}>
        <pointsMaterial color="#cfd8ff" size={0.12} sizeAttenuation transparent opacity={0.7} depthWrite={false} />
      </points>
    </group>
  );
}

export function Lighting() {
  useNeonEnvironment();
  const graphics = useGame((s) => s.settings.graphics);
  const hemi = useRef<HemisphereLight>(null);
  const moon = useRef<DirectionalLight>(null);
  const interior = useRef<PointLight[]>([]);
  const neon = useRef<PointLight>(null);
  const street = useRef<SpotLight>(null);
  const purple = useRef<PointLight>(null);
  const strings = useRef<PointLight>(null);
  const disco = useRef<PointLight>(null);
  const patrolR = useRef<PointLight>(null);
  const patrolB = useRef<PointLight>(null);
  const cone = useRef<Mesh>(null);
  const upstairs = useRef<PointLight>(null);
  const { gl, scene } = useThree();
  const shadowSize = graphics === 'high' ? 2048 : 1024;

  useEffect(() => {
    if (street.current) {
      street.current.target.position.set(7.6, 0, 5.4);
      scene.add(street.current.target as Object3D);
    }
    if (moon.current) {
      moon.current.target.position.set(0, 0, 0);
      scene.add(moon.current.target as Object3D);
    }
  }, [scene]);

  useFrame((state) => {
    const s = G();
    const t = state.clock.elapsedTime;
    const L = LightingSystem.compute(s.minute, { neonOn: s.setup.neon, outage: s.outage, rain: s.weather.rain, override: sim.debug.lightPreset !== null ? LIGHT_PRESETS[sim.debug.lightPreset] : undefined });
    const lv = AudioEngine.getLevels();
    if (hemi.current) {
      hemi.current.intensity = L.ambient * 1.6;
      hemi.current.color.copy(L.skyTop).lerp(new Color('#6f7fb8'), 0.5);
    }
    if (moon.current) {
      moon.current.intensity = L.moon * 1.6;
      moon.current.color.copy(L.moonColor);
    }
    const warm = s.outage ? 0 : L.interior;
    interior.current.forEach((p, i) => p && (p.intensity = warm * (i === 0 ? 26 : 18) * (1 + (s.setup.speakers ? lv.beat * 0.08 : 0))));
    if (neon.current) neon.current.intensity = L.neon * 9 * (0.95 + Math.sin(t * 40) * 0.02);
    if (street.current) street.current.intensity = L.street * 95;
    if (purple.current) purple.current.intensity = L.purpleFill * 14;
    if (upstairs.current) upstairs.current.intensity = s.outage ? 0 : 6;
    if (strings.current) strings.current.intensity = s.setup.neon && !s.outage ? 5 : 0;
    if (disco.current) {
      disco.current.intensity = s.setup.disco && !s.outage ? 4 + lv.beat * 10 : 0;
      disco.current.color.setHSL((t * 0.08) % 1, 0.8, 0.6);
    }
    const patrol = s.patrol;
    const flash = Math.sin(t * 14) > 0;
    const px = 14 - (1 - (s.activeEvent?.countdown ?? 0) / 5) * 8;
    if (patrolR.current && patrolB.current) {
      patrolR.current.intensity = patrol ? (flash ? 40 : 0) : 0;
      patrolB.current.intensity = patrol ? (flash ? 0 : 40) : 0;
      patrolR.current.position.x = px;
      patrolB.current.position.x = px + 0.5;
    }
    if (cone.current) (cone.current.material as MeshBasicMaterial).opacity = 0.022 * L.street * (1 + s.weather.rain * 1.5);
    gl.toneMappingExposure = L.exposure;
  });

  return (
    <>
      <Sky />
      <hemisphereLight ref={hemi} args={['#3a4a7a', '#120d0a', 0.6]} />
      <directionalLight
        ref={moon}
        position={[-9, 15, 11]}
        intensity={0.8}
        castShadow={graphics !== 'low'}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={12}
        shadow-camera-bottom={-6}
        shadow-camera-near={1}
        shadow-camera-far={50}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      />
      {/* warm interior */}
      {[[-0.6, 3.2, -2.3], [1.5, 3.2, -2.3], [3.0, 3.2, -2.6]].map((p, i) => (
        <pointLight key={i} ref={(el) => el && (interior.current[i] = el)} position={p as [number, number, number]} color="#ffbe6b" distance={9} decay={2} />
      ))}
      {/* neon sign spill */}
      <pointLight ref={neon} position={[0.9, 3.3, 2.5]} color={PALETTE_HEX.neonGreen} distance={7.5} decay={2} />
      {graphics !== 'low' && (
        <>
          {/* owner's flat upstairs, repair shop tube, grocery bulb: small local pools that give the street depth */}
          <pointLight ref={upstairs} position={[-1.9, 6.4, 0.4]} color="#ffb860" distance={4} decay={2} />
          <pointLight position={[-6.2, 2.5, -0.6]} color="#d8f6ff" intensity={7} distance={5.5} decay={2} />
          <pointLight position={[6.3, 2.4, -0.6]} color="#ffbf5a" intensity={7} distance={5.5} decay={2} />
        </>
      )}
      {/* orange street lamp */}
      <spotLight ref={street} position={[7.6, 6.2, 5.5]} color="#ff9a3c" angle={0.85} penumbra={0.7} distance={16} decay={2} castShadow={graphics === 'high'} shadow-mapSize={[512, 512]} />
      <mesh ref={cone} position={[7.6, 3.2, 5.5]}>
        <coneGeometry args={[2.6, 6, 20, 1, true]} />
        <meshBasicMaterial color="#ff9a3c" transparent opacity={0.05} depthWrite={false} blending={AdditiveBlending} side={BackSide} />
      </mesh>
      {/* blue-purple street fill */}
      <pointLight ref={purple} position={[-7, 4.5, 7]} color="#6a52ff" distance={22} decay={1.6} />
      <pointLight position={[9, 3, 8]} color="#3a6bff" intensity={6} distance={18} decay={1.6} />
      {/* string lights over the seating */}
      <pointLight ref={strings} position={[0, 2.6, 2.2]} color="#ffc857" distance={6} decay={2} />
      <pointLight ref={disco} position={[-0.6, 3.4, -2.2]} distance={6} decay={2} />
      {/* patrol */}
      <pointLight ref={patrolR} position={[12, 1.6, 7]} color="#ff2a2a" distance={14} decay={1.5} />
      <pointLight ref={patrolB} position={[12.5, 1.6, 7]} color="#2a5bff" distance={14} decay={1.5} />
    </>
  );
}
