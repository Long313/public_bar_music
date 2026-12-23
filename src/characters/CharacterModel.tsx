import { DRACO } from '../utils/assets';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { AnimationMixer, LoopOnce, LoopRepeat, type AnimationAction, type Group, type Object3D } from 'three';
import { getTemplate, instantiate, partNodes } from './CharacterFactory';
import { CLIP_INFO, expressionFor, FADE, propShown } from '../systems/AnimationSystem';
import { AudioEngine } from '../audio/AudioEngine';
import type { ClipName, Expression } from '../types';
import { useGame } from '../stores/gameStore';
import { DEBUG } from '../debug/flags';
import { sim } from '../gameplay/sim';

export interface CharacterDriver {
  pos: { x: number; z: number };
  y: number;
  yaw: number;
  clip: ClipName;
  mood?: Expression;
}

interface Props {
  appearanceKey: string;
  driver: CharacterDriver;
  yOffset?: number;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
  children?: React.ReactNode;
  hitHeight?: number;
  /** debug builds: key under which the playing clip / pose is published to sim.debug.anim */
  probe?: string;
}

export const CHAR_URL = '/models/characters.glb';

export function CharacterModel({ appearanceKey, driver, yOffset = 0, onClick, children, hitHeight = 1.5, probe }: Props) {
  const gltf = useGLTF(CHAR_URL, DRACO);
  const group = useRef<Group>(null);
  const { obj, mixer, actions, parts } = useMemo(() => {
    const t = getTemplate(appearanceKey, gltf.scene, gltf.animations);
    const o = instantiate(t);
    const mx = new AnimationMixer(o);
    const acts: Record<string, AnimationAction> = {};
    for (const clip of gltf.animations) {
      const a = mx.clipAction(clip);
      const info = CLIP_INFO[clip.name as ClipName];
      if (info && !info.loop) {
        a.setLoop(LoopOnce, 1);
        a.clampWhenFinished = true;
      } else a.setLoop(LoopRepeat, Infinity);
      acts[clip.name] = a;
    }
    return { obj: o as Object3D, mixer: mx, actions: acts, parts: partNodes(o) };
  }, [appearanceKey, gltf]);

  const current = useRef<string>('');
  const lastExpr = useRef('');
  const phase = useRef(Math.random() * 10);

  useEffect(() => () => {
    if (DEBUG && probe) delete sim.debug.anim[probe];
    mixer.stopAllAction();
    mixer.uncacheRoot(obj);
    // each instance owns its skeleton, and three.js gives every skeleton a bone-matrix DataTexture on the GPU:
    // without this every guest who left the shop leaked one texture (found by the QA memory test)
    const skeletons = new Set<{ dispose: () => void }>();
    obj.traverse((o) => {
      const sk = (o as { skeleton?: { dispose: () => void } }).skeleton;
      if (sk) skeletons.add(sk);
    });
    skeletons.forEach((sk) => sk.dispose());
  }, [mixer, obj, probe]);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const d = driver;
    g.position.set(d.pos.x, d.y + yOffset, d.pos.z);
    g.rotation.y = d.yaw;
    // --- animation blending
    const clip = d.clip;
    if (clip !== current.current) {
      const next = actions[clip] ?? actions.Idle;
      const prev = actions[current.current];
      next.reset();
      next.time = CLIP_INFO[clip]?.loop ? (phase.current % next.getClip().duration) : 0;
      next.enabled = true;
      next.setEffectiveWeight(1);
      next.play();
      if (prev && prev !== next) prev.crossFadeTo(next, FADE, false);
      else next.fadeIn(FADE);
      current.current = clip;
      // props follow the clip
      const prop = CLIP_INFO[clip]?.prop;
      for (const [name, node] of Object.entries(parts.props)) node.visible = propShown(name, prop);
    }
    const info = CLIP_INFO[clip];
    const act = actions[clip];
    if (act) {
      const lv = AudioEngine.getLevels();
      act.timeScale = info?.bpmSync ? Math.max(0.5, Math.min(1.25, lv.bpm / 120)) : 1;
    }
    const st = useGame.getState();
    const k = st.phase === 'playing' ? (st.paused ? 0 : st.activeDialogue ? 1 : st.speed) : 1;
    mixer.update(Math.min(dt, 0.1) * k);
    if (DEBUG && probe) {
      // pose signature: sum of a few bone rotations, so tests can verify the skeleton really moves
      let pose = 0;
      let n = 0;
      obj.traverse((b) => {
        if ((b as { isBone?: boolean }).isBone && n < 12) {
          pose += b.quaternion.x * 3 + b.quaternion.y * 5 + b.quaternion.z * 7;
          n++;
        }
      });
      sim.debug.anim[probe] = { clip: current.current, time: act?.time ?? 0, weight: act?.getEffectiveWeight() ?? 0, pose };
    }
    // --- expression
    const e = expressionFor(clip, d.mood ?? 'neutral');
    const key = e.mouth + e.brow;
    if (key !== lastExpr.current) {
      lastExpr.current = key;
      for (const [n, m] of Object.entries(parts.mouths)) m.visible = n === e.mouth;
      for (const [n, list] of Object.entries(parts.brows)) list.forEach((b) => (b.visible = n === e.brow));
    }
  });

  return (
    <group ref={group}>
      <primitive object={obj} />
      {onClick && (
        <mesh
          position={[0, hitHeight / 2, 0]}
          onClick={(e) => {
            e.stopPropagation();
            onClick(e);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <boxGeometry args={[0.55, hitHeight, 0.55]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
      {children}
    </group>
  );
}

useGLTF.preload(CHAR_URL, DRACO);
