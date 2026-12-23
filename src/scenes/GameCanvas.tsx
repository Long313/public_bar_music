import { Pedestrians } from './Pedestrians';
import { WarmUp } from './WarmUp';
import { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AdaptiveDpr } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette, ToneMapping, Noise, N8AO, SMAA } from '@react-three/postprocessing';
import { ToneMappingMode, BlendFunction } from 'postprocessing';
import { ACESFilmicToneMapping, NoToneMapping, PCFSoftShadowMap, SRGBColorSpace } from 'three';
import { useGame } from '../stores/gameStore';
import { EnvironmentModel } from './EnvironmentModel';
import { Lighting } from './Lighting';
import { CameraRig } from './CameraRig';
import { Characters } from './Characters';
import { LoungeScene } from './LoungeScene';
import { WallTV } from './WallTV';
import { Traffic } from './Traffic';
import { Rain, Splashes } from './Weather';
import { Effects } from './Effects';
import { Ambience } from './Ambience';
import { Interactables } from './Interactables';
import { GameStateManager } from '../systems/GameStateManager';
import { sim } from '../gameplay/sim';
import { DEBUG } from '../debug/flags';

let registerThree: ((s: import('@react-three/fiber').RootState) => void) | null = null;
if (DEBUG) import('../debug/DebugTools').then((m) => (registerThree = m.registerThree));

function GameLoop() {
  const frames = useRef(0);
  const acc = useRef(0);
  const { gl } = useThree();
  useFrame((state, dt) => {
    if (DEBUG) registerThree?.(state);
    // gl.info accumulates over all passes of the previous frame (composer included)
    sim.frameStats.drawCalls = gl.info.render.calls;
    sim.frameStats.triangles = gl.info.render.triangles;
    gl.info.reset();
    GameStateManager.tick(dt);
    frames.current++;
    acc.current += dt;
    if (acc.current >= 0.5) {
      sim.frameStats.fps = Math.round(frames.current / acc.current);
      frames.current = 0;
      acc.current = 0;
    }
  });
  return null;
}

function RendererSetup({ post }: { post: boolean }) {
  const { gl } = useThree();
  useEffect(() => {
    gl.toneMapping = post ? NoToneMapping : ACESFilmicToneMapping;
    gl.outputColorSpace = SRGBColorSpace;
    gl.shadowMap.type = PCFSoftShadowMap;
    gl.info.autoReset = false;
  }, [gl, post]);
  return null;
}

function PostFX() {
  const graphics = useGame((s) => s.settings.graphics);
  if (graphics === 'low') return null;
  if (graphics === 'high')
    return (
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <N8AO aoRadius={0.5} intensity={1.4} distanceFalloff={0.5} halfRes quality="performance" />
        <Bloom mipmapBlur luminanceThreshold={0.82} luminanceSmoothing={0.2} intensity={0.95} radius={0.7} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.28} darkness={0.62} />
        <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.22} />
        <SMAA />
      </EffectComposer>
    );
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom mipmapBlur luminanceThreshold={0.82} luminanceSmoothing={0.2} intensity={0.8} radius={0.65} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.28} darkness={0.6} />
    </EffectComposer>
  );
}

export function GameCanvas() {
  const graphics = useGame((s) => s.settings.graphics);
  const dpr: [number, number] = graphics === 'high' ? [1, 2] : graphics === 'medium' ? [1, 1.5] : [0.75, 1];
  return (
    <Canvas
      orthographic
      shadows={graphics !== 'low'}
      dpr={dpr}
      camera={{ position: [0, 12, 40], zoom: 60, near: 0.1, far: 140 }}
      gl={{ antialias: graphics !== 'high', powerPreference: 'high-performance', stencil: false }}
      style={{ position: 'absolute', inset: 0, touchAction: 'none' }}
      onCreated={({ gl }) => gl.setClearColor('#0b0f1a')}
    >
      <RendererSetup post={graphics !== 'low'} />
      <GameLoop />
      <CameraRig />
      <Suspense fallback={null}>
        <Lighting />
        <EnvironmentModel />
        <WallTV />
        <Characters />
        <LoungeScene />
        <Traffic />
        <Pedestrians />
        <Effects />
        <Ambience />
        <Rain />
        <Splashes />
        <Interactables />
        <WarmUp />
      </Suspense>
      <PostFX />
      <AdaptiveDpr pixelated={false} />
    </Canvas>
  );
}
